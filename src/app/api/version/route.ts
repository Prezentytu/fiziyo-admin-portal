import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Deployment that serves the portal right now; an open tab compares it with its own `data-dpl-id`. */
export function GET() {
  return NextResponse.json(
    { deploymentId: process.env.VERCEL_DEPLOYMENT_ID ?? null },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
