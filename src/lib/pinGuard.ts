import type { PinGuardState } from '../types/network.ts';

export const MAX_PIN_ATTEMPTS = 3;
export const LOCKOUT_DURATION_MS = 60_000; // 60 seconds

export function normalizeDigits(input: string): string {
  return input
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function validatePinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(normalizeDigits(pin).trim());
}

export function isLockedOut(state: PinGuardState, nowMs: number = Date.now()): boolean {
  return state.lockedUntilMs !== null && state.lockedUntilMs > nowMs;
}

export function getRemainingLockoutSeconds(
  state: PinGuardState,
  nowMs: number = Date.now()
): number {
  if (!isLockedOut(state, nowMs) || state.lockedUntilMs === null) return 0;
  return Math.max(0, Math.ceil((state.lockedUntilMs - nowMs) / 1000));
}

export function verifyPinAttempt(
  state: PinGuardState,
  inputPin: string,
  nowMs: number = Date.now()
): {
  success: boolean;
  lockedOut: boolean;
  lockoutJustTriggered: boolean;
  remainingAttempts: number;
  nextState: PinGuardState;
} {
  if (isLockedOut(state, nowMs)) {
    return {
      success: false,
      lockedOut: true,
      lockoutJustTriggered: false,
      remainingAttempts: 0,
      nextState: state,
    };
  }

  // If previous lockout expired, clear it before evaluating attempt
  const currentFailed =
    state.lockedUntilMs !== null && state.lockedUntilMs <= nowMs
      ? 0
      : state.failedAttempts;

  if (normalizeDigits(inputPin).trim() === normalizeDigits(state.pin).trim()) {
    return {
      success: true,
      lockedOut: false,
      lockoutJustTriggered: false,
      remainingAttempts: MAX_PIN_ATTEMPTS,
      nextState: {
        ...state,
        failedAttempts: 0,
        lockedUntilMs: null,
      },
    };
  }

  const nextFailed = currentFailed + 1;
  const lockoutJustTriggered = nextFailed >= MAX_PIN_ATTEMPTS;

  return {
    success: false,
    lockedOut: lockoutJustTriggered,
    lockoutJustTriggered,
    remainingAttempts: Math.max(0, MAX_PIN_ATTEMPTS - nextFailed),
    nextState: {
      ...state,
      failedAttempts: lockoutJustTriggered ? 0 : nextFailed,
      lockedUntilMs: lockoutJustTriggered ? nowMs + LOCKOUT_DURATION_MS : null,
    },
  };
}
