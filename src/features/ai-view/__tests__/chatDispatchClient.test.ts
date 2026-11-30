import { beforeEach, describe, expect, it, vi } from 'vitest';

import { dispatchChatMessage } from '../chatDispatchClient';

const fetchMock = vi.hoisted(() => vi.fn());

vi.mock('@/lib/tokenCache', () => ({ getBackendToken: () => 'jwt-token' }));
vi.mock('@/lib/aiCreditsRefresh', () => ({ triggerCreditsRefresh: vi.fn() }));

function sseStream(frames: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const frame of frames) {
        controller.enqueue(encoder.encode(frame));
      }
      controller.close();
    },
  });
}

describe('SPEC-076 (pkt 3): chatDispatchClient SSE + fallback', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('odbiera zdarzenia step oraz końcowe done ze strumienia /api/chat/dispatch/stream', async () => {
    const steps: string[] = [];
    fetchMock.mockResolvedValueOnce(
      new Response(
        sseStream([
          'event: step\ndata: {"label":"Analizuję prośbę","elapsedMs":12}\n\n',
          'event: step\ndata: {"label":"Szukam ćwiczeń w katalogu","elapsedMs":420}\n\n',
          `event: done\ndata: ${JSON.stringify({
            sessionId: 'sess-1',
            reply: 'Wybierz opcję:',
            creditsUsed: 1,
            steps: ['Analizuję prośbę', 'Szukam ćwiczeń w katalogu'],
            spec: {
              component: 'Message',
              actions: [{ label: 'Ułóż zestaw', prompt: 'Ułóż zestaw na kolano' }],
            },
          })}\n\n`,
        ]),
        { status: 200, headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } }
      )
    );

    const result = await dispatchChatMessage('coś na kolano', undefined, undefined, {
      onStep: (step) => steps.push(step.label),
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/chat/dispatch/stream',
      expect.objectContaining({ method: 'POST' })
    );
    expect(steps).toEqual(['Analizuję prośbę', 'Szukam ćwiczeń w katalogu']);
    expect(result.steps).toEqual(['Analizuję prośbę', 'Szukam ćwiczeń w katalogu']);
    expect(result.actions).toEqual([{ label: 'Ułóż zestaw', prompt: 'Ułóż zestaw na kolano' }]);
  });

  it('automatycznie przechodzi na POST /api/chat/dispatch, gdy starszy backend zwróci 404 na /stream', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sessionId: 'sess-2',
            reply: 'Gotowe.',
            creditsUsed: 1,
            spec: { component: 'Message' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const result = await dispatchChatMessage('pomoc', undefined, undefined, {
      onStep: vi.fn(),
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/chat/dispatch/stream');
    expect(fetchMock.mock.calls[1][0]).toBe('/api/chat/dispatch');
    expect(result.text).toBe('Gotowe.');
  });
});
