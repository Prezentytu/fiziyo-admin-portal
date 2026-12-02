import 'server-only';

import { auth, currentUser } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

import type { ExerciseReportAuthor } from '@/types/exercise-report.types';

/**
 * Identity in route handlers comes from the Clerk session, never from the body.
 */

type Denied = { ok: false; response: NextResponse };

const unauthorized = (): Denied => ({
  ok: false,
  response: NextResponse.json({ success: false, error: 'Wymagane logowanie' }, { status: 401 }),
});

export async function requireSessionAuthor(): Promise<{ ok: true; author: ExerciseReportAuthor } | Denied> {
  const { userId } = await auth();
  if (!userId) return unauthorized();

  const user = await currentUser();
  const email = user?.primaryEmailAddress?.emailAddress;
  if (!user || !email) return unauthorized();

  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return { ok: true, author: { userId: user.id, email, ...(name ? { name } : {}) } };
}
