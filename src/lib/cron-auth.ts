import { timingSafeEqual } from 'node:crypto';

/** Validate a bearer token for scheduled server-to-server routes. */
export function isAuthorizedCronRequest(authorization: string | null, secret = process.env.CRON_SECRET || ''): boolean {
  const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);
  const supplied = match?.[1] || '';
  if (secret.length < 32 || supplied.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(supplied), Buffer.from(secret));
}
