import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const clerk = vi.hoisted(() => ({
  userId: null as string | null,
  user: null as null | {
    id: string;
    firstName: string | null;
    lastName: string | null;
    primaryEmailAddress: { emailAddress: string } | null;
  },
}));

vi.mock('server-only', () => ({}));
vi.mock('@clerk/nextjs/server', () => ({
  auth: async () => ({ userId: clerk.userId }),
  currentUser: async () => clerk.user,
}));

import * as route from '../route';
import { POST } from '../route';

const BASE = 'https://portal.fiziyo.pl/api/exercise-reports';
const WEBHOOK = 'https://discord.test/webhook';

function signIn(id: string, email = `${id}@test.fiziyo.pl`) {
  clerk.userId = id;
  clerk.user = { id, firstName: 'Ola', lastName: 'Test', primaryEmailAddress: { emailAddress: email } };
}

function mockFetch() {
  const fetchMock = vi.fn(async (_url: string | URL, _init?: RequestInit) => new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function discordPayload(fetchMock: ReturnType<typeof mockFetch>) {
  const call = fetchMock.mock.calls.find(([url]) => String(url) === WEBHOOK);
  return call ? JSON.parse(String(call[1]?.body)) : null;
}

function request(method: string, body?: unknown, url = BASE) {
  return new NextRequest(url, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer backend-jwt' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const reportInput = {
  type: 'EXERCISE_REPORT',
  exerciseId: 'ex-1',
  exerciseName: 'Mostek',
  reasonCategory: 'WRONG_MEDIA',
  description: 'Zdjęcie pokazuje inne ćwiczenie',
  organizationId: 'org-a',
};

beforeEach(() => {
  clerk.userId = null;
  clerk.user = null;
  vi.stubEnv('DISCORD_EXERCISE_REPORTS_WEBHOOK_URL', WEBHOOK);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('exercise reports route', () => {
  it('only notifies: the report list and closing live in the backend (A1)', () => {
    expect(Object.keys(route)).toEqual(['POST']);
  });

  it('rejects a notification without a Clerk session', async () => {
    const fetchMock = mockFetch();
    expect((await POST(request('POST', reportInput))).status).toBe(401);
    expect(discordPayload(fetchMock)).toBeNull();
  });

  it('takes the reporter from the session, not from the body', async () => {
    const fetchMock = mockFetch();
    signIn('user_therapist');
    const response = await POST(
      request('POST', { ...reportInput, reportedBy: { userId: 'user_victim', email: 'victim@test.fiziyo.pl' } })
    );

    expect(response.status).toBe(200);
    const text = JSON.stringify(discordPayload(fetchMock));
    // Discord dostaje e-mail z ucieczką znaków (discordText), więc porównujemy po nazwie konta.
    expect(text).toContain('user\\\\_therapist');
    expect(text).not.toContain('victim');
  });

  it('rejects a report without the exercise fields before notifying', async () => {
    const fetchMock = mockFetch();
    signIn('user_therapist');
    const response = await POST(request('POST', { type: 'EXERCISE_REPORT', description: 'x' }));

    expect(response.status).toBe(400);
    expect(discordPayload(fetchMock)).toBeNull();
  });

  it('accepts optional exercise fields sent as null by GraphQL data', async () => {
    mockFetch();
    signIn('user_therapist');
    const response = await POST(
      request('POST', { ...reportInput, exerciseScope: null, exerciseStatus: null, organizationId: null, attachments: null })
    );

    expect(response.status).toBe(200);
  });

  it('sends Discord notifications without pinging anyone', async () => {
    const fetchMock = mockFetch();
    signIn('user_therapist');
    await POST(request('POST', { ...reportInput, exerciseName: '[Kliknij](https://evil.test) @everyone' }));

    const payload = discordPayload(fetchMock);
    expect(payload.allowed_mentions).toEqual({ parse: [] });
    expect(JSON.stringify(payload)).not.toContain('](https://evil.test)');
  });

  it('accepts a set report with a patient whose name is missing', async () => {
    mockFetch();
    signIn('user_therapist');
    const response = await POST(
      request('POST', {
        message: 'Zestaw ma złą kolejność',
        exerciseSet: { id: 'set-1', name: 'Kolano', exercises: [{ id: 'm-1', name: '' }] },
        patients: [{ id: 'p-1', name: '' }],
        organizationId: 'org-a',
      })
    );

    expect(response.status).toBe(200);
  });
});
