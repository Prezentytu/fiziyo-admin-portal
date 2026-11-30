import { z } from 'zod';

import { getBackendToken } from '@/lib/tokenCache';
import { triggerCreditsRefresh } from '@/lib/aiCreditsRefresh';
import { ChatDispatchError, type DispatchResult, type DispatchStepEvent } from './utils/resolveReply';
import { parseDispatchReply } from './utils/viewSpec';

const DISPATCH_RESPONSE_SCHEMA = z.object({
  sessionId: z.string(),
  spec: z.unknown(),
  reply: z.string().nullish(),
  creditsUsed: z.number().nullish(),
  steps: z.array(z.string()).nullish(),
});

const STEP_EVENT_SCHEMA = z.object({
  label: z.string().trim().min(1),
  elapsedMs: z.number().optional().default(0),
});

const ERROR_EVENT_SCHEMA = z.object({
  status: z.number().optional(),
  detail: z.unknown().optional(),
});

export interface DispatchRequestOptions {
  /** SPEC-068 (W5): klucz idempotencji żądania po stronie backendu (bufor 60 s). */
  clientMessageId?: string;
  /** SPEC-068 (K2): ID pacjenta wybranego kliknięciem chipa imiennika. */
  patientId?: string;
  /** SPEC-076 (pkt 3): live kroki pracy z SSE `/api/chat/dispatch/stream`. */
  onStep?: (step: DispatchStepEvent) => void;
}

function generateClientMessageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function throwForFailureStatus(status: number, body: unknown): never {
  if (status === 401 || status === 403) {
    throw new ChatDispatchError('unauthorized', 'Sesja wygasła.');
  }
  const isCredits =
    typeof body === 'object' && body !== null && (body as { error?: unknown }).error === 'insufficient_credits';
  throw new ChatDispatchError(isCredits ? 'insufficient_credits' : 'unavailable', 'Asystent AI nie odpowiedział.');
}

function toDispatchResult(data: z.infer<typeof DISPATCH_RESPONSE_SCHEMA>): DispatchResult {
  const creditsUsed = data.creditsUsed ?? 0;
  if (creditsUsed > 0) triggerCreditsRefresh();
  const reply = parseDispatchReply(data.spec, data.reply);
  const steps = data.steps?.map((step) => step.trim()).filter(Boolean);
  return {
    sessionId: data.sessionId,
    text: reply.text,
    spec: reply.spec,
    creditsUsed,
    ...(reply.notice ? { notice: reply.notice } : {}),
    ...(reply.missingCapability ? { missingCapability: reply.missingCapability } : {}),
    ...(reply.actions ? { actions: reply.actions } : {}),
    ...(steps && steps.length > 0 ? { steps } : {}),
  };
}

function parseSseFrame(frame: string): { event: string; data: string } | null {
  const lines = frame.replace(/\r\n/g, '\n').split('\n');
  let event = 'message';
  const dataParts: string[] = [];
  for (const line of lines) {
    if (line.startsWith('event:')) {
      event = line.slice('event:'.length).trim();
    } else if (line.startsWith('data:')) {
      dataParts.push(line.slice('data:'.length).trimStart());
    }
  }
  if (dataParts.length === 0) return null;
  return { event, data: dataParts.join('\n') };
}

async function consumeDispatchStream(
  response: Response,
  onStep?: (step: DispatchStepEvent) => void
): Promise<DispatchResult> {
  const reader = response.body?.getReader();
  if (!reader) {
    throw new ChatDispatchError('unavailable', 'Nieczytelna odpowiedź asystenta.');
  }
  const decoder = new TextDecoder();
  let buffer = '';
  let terminal: DispatchResult | undefined;

  const processFrame = (rawFrame: string) => {
    const frame = parseSseFrame(rawFrame);
    if (!frame) return;
    let parsedJson: unknown = null;
    try {
      parsedJson = JSON.parse(frame.data);
    } catch {
      return;
    }
    if (frame.event === 'step') {
      const step = STEP_EVENT_SCHEMA.safeParse(parsedJson);
      if (step.success) onStep?.({ label: step.data.label, elapsedMs: step.data.elapsedMs });
      return;
    }
    if (frame.event === 'done') {
      const parsed = DISPATCH_RESPONSE_SCHEMA.safeParse(parsedJson);
      if (!parsed.success) throw new ChatDispatchError('unavailable', 'Nieczytelna odpowiedź asystenta.');
      terminal = toDispatchResult(parsed.data);
      return;
    }
    if (frame.event === 'error') {
      const err = ERROR_EVENT_SCHEMA.safeParse(parsedJson);
      throwForFailureStatus(err.success ? (err.data.status ?? 502) : 502, err.success ? err.data.detail : null);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (value) buffer += decoder.decode(value, { stream: !done });
    let separatorIndex = buffer.search(/\r?\n\r?\n/);
    while (separatorIndex !== -1) {
      const rawFrame = buffer.slice(0, separatorIndex);
      const match = buffer.slice(separatorIndex).match(/^\r?\n\r?\n/);
      buffer = buffer.slice(separatorIndex + (match ? match[0].length : 2));
      processFrame(rawFrame);
      separatorIndex = buffer.search(/\r?\n\r?\n/);
    }
    if (done) break;
  }

  if (buffer.trim()) processFrame(buffer);
  if (!terminal) throw new ChatDispatchError('unavailable', 'Nieczytelna odpowiedź asystenta.');
  return terminal;
}

/** REST `POST /api/chat/dispatch` + opcjonalne SSE `/api/chat/dispatch/stream` (SPEC-076). */
export async function dispatchChatMessage(
  message: string,
  sessionId?: string,
  signal?: AbortSignal,
  options?: DispatchRequestOptions
): Promise<DispatchResult> {
  const token = getBackendToken();
  if (!token) throw new ChatDispatchError('unauthorized', 'Brak tokenu autoryzacji.');

  const baseUrl = process.env.NEXT_PUBLIC_API_URL || '';
  const clientMessageId = options?.clientMessageId ?? generateClientMessageId();
  const payload = JSON.stringify({
    message,
    sessionId,
    clientMessageId,
    ...(options?.patientId ? { patientId: options.patientId } : {}),
  });

  if (options?.onStep) {
    let streamResponse: Response;
    try {
      streamResponse = await fetch(`${baseUrl}/api/chat/dispatch/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          Authorization: `Bearer ${token}`,
        },
        body: payload,
        signal,
      });
    } catch {
      throw new ChatDispatchError('unavailable', 'Asystent AI jest niedostępny.');
    }

    if (streamResponse.status !== 404 && streamResponse.status !== 405) {
      if (!streamResponse.ok) {
        const body: unknown = await streamResponse.json().catch(() => null);
        throwForFailureStatus(streamResponse.status, body);
      }
      if (streamResponse.headers.get('content-type')?.includes('text/event-stream') && streamResponse.body) {
        return consumeDispatchStream(streamResponse, options.onStep);
      }
      const parsed = DISPATCH_RESPONSE_SCHEMA.safeParse(await streamResponse.json().catch(() => null));
      if (!parsed.success) throw new ChatDispatchError('unavailable', 'Nieczytelna odpowiedź asystenta.');
      return toDispatchResult(parsed.data);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/chat/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: payload,
      signal,
    });
  } catch {
    throw new ChatDispatchError('unavailable', 'Asystent AI jest niedostępny.');
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throwForFailureStatus(response.status, body);
  }

  const parsed = DISPATCH_RESPONSE_SCHEMA.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new ChatDispatchError('unavailable', 'Nieczytelna odpowiedź asystenta.');

  return toDispatchResult(parsed.data);
}
