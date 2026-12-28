export interface SessionPolicy {
  readonly idleTimeoutMs?: number;
  readonly absoluteLifetimeMs?: number;
}

export interface FailedLoginPolicy {
  readonly threshold?: number;
  readonly lockoutDurationMs?: number;
}
