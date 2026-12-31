import { sha256Hex } from './pinGuard.ts';
import type { SecurityEvent } from '../types/network.ts';

export const GENESIS_HASH = '0'.repeat(64);

export async function computeLogEntryHash(
  entry: SecurityEvent,
  prevHash: string
): Promise<string> {
  const canonical = `${prevHash}|${entry.id}|${entry.timestamp}|${entry.severity}|${entry.category}|${entry.title}|${entry.details}`;
  return sha256Hex(canonical);
}

/**
 * Seals logs stored newest-first (logs[0] newest, logs[n-1] oldest) into a
 * tamper-evident SHA-256 hash chain anchored at GENESIS_HASH.
 */
export async function sealSecurityLogs(
  logs: SecurityEvent[]
): Promise<SecurityEvent[]> {
  if (logs.length === 0) return [];
  const sealed = new Array<SecurityEvent>(logs.length);
  let prevHash = GENESIS_HASH;

  for (let i = logs.length - 1; i >= 0; i -= 1) {
    const entry = logs[i];
    const entryHash = await computeLogEntryHash(entry, prevHash);
    sealed[i] = {
      ...entry,
      prevHash,
      entryHash,
    };
    prevHash = entryHash;
  }

  return sealed;
}

export interface SiemVerificationResult {
  valid: boolean;
  checkedCount: number;
  tamperedIndex: number | null;
  tamperedId: string | null;
  headHash: string;
}

/**
 * Verifies the integrity of a newest-first SIEM security log hash chain.
 * Returns the exact index and ID of the first altered or unsealed record.
 */
export async function verifyLogChain(
  logs: SecurityEvent[]
): Promise<SiemVerificationResult> {
  if (logs.length === 0) {
    return {
      valid: true,
      checkedCount: 0,
      tamperedIndex: null,
      tamperedId: null,
      headHash: GENESIS_HASH,
    };
  }

  let expectedPrevHash = GENESIS_HASH;
  let checkedCount = 0;

  for (let i = logs.length - 1; i >= 0; i -= 1) {
    const entry = logs[i];
    checkedCount += 1;

    if (!entry.prevHash || !entry.entryHash) {
      return {
        valid: false,
        checkedCount,
        tamperedIndex: i,
        tamperedId: entry.id,
        headHash: logs[0].entryHash ?? GENESIS_HASH,
      };
    }

    if (entry.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        checkedCount,
        tamperedIndex: i,
        tamperedId: entry.id,
        headHash: logs[0].entryHash ?? GENESIS_HASH,
      };
    }

    const recomputed = await computeLogEntryHash(entry, expectedPrevHash);
    if (recomputed !== entry.entryHash) {
      return {
        valid: false,
        checkedCount,
        tamperedIndex: i,
        tamperedId: entry.id,
        headHash: logs[0].entryHash ?? GENESIS_HASH,
      };
    }

    expectedPrevHash = entry.entryHash;
  }

  return {
    valid: true,
    checkedCount,
    tamperedIndex: null,
    tamperedId: null,
    headHash: expectedPrevHash,
  };
}
