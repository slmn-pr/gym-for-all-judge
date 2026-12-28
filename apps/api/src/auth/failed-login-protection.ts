interface FailureWindow {
  count: number;
  lockedUntil?: number;
}

export class FailedLoginProtection {
  private readonly attempts = new Map<string, FailureWindow>();

  constructor(
    private readonly threshold?: number,
    private readonly lockoutDurationMs?: number,
  ) {}

  isEnabled(): boolean {
    return Boolean(
      this.threshold &&
      this.threshold > 0 &&
      this.lockoutDurationMs &&
      this.lockoutDurationMs > 0,
    );
  }

  isLocked(accountId: string, now = Date.now()): boolean {
    if (!this.isEnabled()) {
      return false;
    }
    const window = this.attempts.get(accountId);
    if (!window?.lockedUntil) {
      return false;
    }
    if (window.lockedUntil <= now) {
      this.attempts.delete(accountId);
      return false;
    }
    return true;
  }

  recordFailure(accountId: string, now = Date.now()): void {
    if (!this.isEnabled()) {
      return;
    }
    const window = this.attempts.get(accountId) ?? { count: 0 };
    window.count += 1;
    if (window.count >= (this.threshold ?? 0)) {
      window.lockedUntil = now + (this.lockoutDurationMs ?? 0);
    }
    this.attempts.set(accountId, window);
  }

  clear(accountId: string): void {
    this.attempts.delete(accountId);
  }
}
