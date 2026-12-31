import type { PinGuardState } from '../types/network.ts';

export const MAX_PIN_ATTEMPTS = 3;
export const LOCKOUT_DURATION_MS = 60_000; // 60 seconds base lockout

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

export function getLockoutDurationMs(lockoutCount = 0): number {
  const safeCount = Math.max(0, Math.floor(lockoutCount));
  return LOCKOUT_DURATION_MS * Math.min(8, 2 ** safeCount);
}

export function generateHexSalt(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i += 1) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function hashPinWithSalt(
  pin: string,
  salt?: string
): Promise<{ hash: string; salt: string }> {
  const usedSalt = salt ?? generateHexSalt(16);
  const normalized = normalizeDigits(pin).trim();
  const hash = await sha256Hex(`${usedSalt}:${normalized}`);
  return { hash, salt: usedSalt };
}

export interface PinVerifyResult {
  success: boolean;
  lockedOut: boolean;
  lockoutJustTriggered: boolean;
  remainingAttempts: number;
  lockoutDurationSec: number;
  nextState: PinGuardState;
}

function finalizeAttempt(
  state: PinGuardState,
  matched: boolean,
  currentFailed: number,
  nowMs: number
): PinVerifyResult {
  if (matched) {
    return {
      success: true,
      lockedOut: false,
      lockoutJustTriggered: false,
      remainingAttempts: MAX_PIN_ATTEMPTS,
      lockoutDurationSec: 0,
      nextState: {
        ...state,
        failedAttempts: 0,
        lockedUntilMs: null,
        lockoutCount: 0,
      },
    };
  }

  const nextFailed = currentFailed + 1;
  const lockoutJustTriggered = nextFailed >= MAX_PIN_ATTEMPTS;
  const prevLockouts = state.lockoutCount ?? 0;
  const durationMs = lockoutJustTriggered ? getLockoutDurationMs(prevLockouts) : 0;

  return {
    success: false,
    lockedOut: lockoutJustTriggered,
    lockoutJustTriggered,
    remainingAttempts: Math.max(0, MAX_PIN_ATTEMPTS - nextFailed),
    lockoutDurationSec: Math.ceil(durationMs / 1000),
    nextState: {
      ...state,
      failedAttempts: lockoutJustTriggered ? 0 : nextFailed,
      lockedUntilMs: lockoutJustTriggered ? nowMs + durationMs : null,
      lockoutCount: lockoutJustTriggered ? prevLockouts + 1 : prevLockouts,
    },
  };
}

export function verifyPinAttempt(
  state: PinGuardState,
  inputPin: string,
  nowMs: number = Date.now()
): PinVerifyResult {
  if (isLockedOut(state, nowMs)) {
    return {
      success: false,
      lockedOut: true,
      lockoutJustTriggered: false,
      remainingAttempts: 0,
      lockoutDurationSec: getRemainingLockoutSeconds(state, nowMs),
      nextState: state,
    };
  }

  const currentFailed =
    state.lockedUntilMs !== null && state.lockedUntilMs <= nowMs
      ? 0
      : state.failedAttempts;

  const expected = normalizeDigits(state.pin ?? '').trim();
  const actual = normalizeDigits(inputPin).trim();
  const matched = expected.length > 0 && timingSafeEqualHex(actual, expected);

  return finalizeAttempt(state, matched, currentFailed, nowMs);
}

export async function verifyPinAttemptAsync(
  state: PinGuardState,
  inputPin: string,
  nowMs: number = Date.now()
): Promise<PinVerifyResult> {
  if (isLockedOut(state, nowMs)) {
    return {
      success: false,
      lockedOut: true,
      lockoutJustTriggered: false,
      remainingAttempts: 0,
      lockoutDurationSec: getRemainingLockoutSeconds(state, nowMs),
      nextState: state,
    };
  }

  const currentFailed =
    state.lockedUntilMs !== null && state.lockedUntilMs <= nowMs
      ? 0
      : state.failedAttempts;

  const normalizedInput = normalizeDigits(inputPin).trim();
  let matched = false;

  if (state.pinHash && state.pinSalt) {
    const candidateHash = await sha256Hex(`${state.pinSalt}:${normalizedInput}`);
    matched = timingSafeEqualHex(candidateHash, state.pinHash);
  } else if (state.pin) {
    matched = timingSafeEqualHex(normalizedInput, normalizeDigits(state.pin).trim());
  }

  return finalizeAttempt(state, matched, currentFailed, nowMs);
}
