/** Bounded backoff for optimistic workspace-write conflicts. */
export function workspaceRetryDelay(attempt:number):number {
  const safeAttempt=Math.max(0,Math.min(2,Math.floor(attempt)||0));
  return [40,120,240][safeAttempt];
}
