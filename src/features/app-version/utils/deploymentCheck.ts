import { z } from 'zod';

const deploymentResponseSchema = z.object({ deploymentId: z.string().trim().min(1).max(200).nullable() });

/** Deployment id from `GET /api/version`, or `null` when the answer is not usable. */
export function parseDeploymentId(body: unknown): string | null {
  const parsed = deploymentResponseSchema.safeParse(body);
  return parsed.success ? parsed.data.deploymentId : null;
}

/** True only when both ids are known and differ: a missing id never asks for a reload. */
export function isNewDeployment(clientId: string | null | undefined, serverId: string | null | undefined): boolean {
  return Boolean(clientId && serverId && clientId !== serverId);
}

/** Deployment the open tab was built from: Next.js puts `deploymentId` on `<html data-dpl-id>`. */
export function readClientDeploymentId(root: HTMLElement | null = globalThis.document?.documentElement ?? null): string | null {
  const value = root?.dataset.dplId?.trim();
  return value ? value : null;
}
