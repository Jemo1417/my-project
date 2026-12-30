import type { NetworkDevice, SleepRule } from '../types/network.ts';

export function parseTimeToMinutes(hhmm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return 0;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return 0;
  return hours * 60 + minutes;
}

export function isTimeInWindow(
  currentMinutes: number,
  startMinutes: number,
  endMinutes: number
): boolean {
  if (startMinutes === endMinutes) return false;
  if (startMinutes < endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  }
  // Overnight window (e.g. 23:00 -> 06:30)
  return currentMinutes >= startMinutes || currentMinutes < endMinutes;
}

export function isDayMatched(days: number[], date: Date, startMinutes: number, endMinutes: number): boolean {
  const day = date.getDay();
  const currentMinutes = date.getHours() * 60 + date.getMinutes();

  if (startMinutes > endMinutes && currentMinutes < endMinutes) {
    // Past midnight part of an overnight rule belongs to previous day's schedule
    const prevDay = (day + 6) % 7;
    return days.includes(prevDay);
  }
  return days.includes(day);
}

export function isRuleActiveAt(rule: SleepRule, date: Date): boolean {
  if (!rule.enabled || rule.days.length === 0) return false;
  const start = parseTimeToMinutes(rule.startTime);
  const end = parseTimeToMinutes(rule.endTime);
  const current = date.getHours() * 60 + date.getMinutes();
  if (!isTimeInWindow(current, start, end)) return false;
  return isDayMatched(rule.days, date, start, end);
}

export function isDeviceInPersonalSleep(device: NetworkDevice, date: Date): boolean {
  if (!device.personalSleep.enabled || device.personalSleep.days.length === 0) {
    return false;
  }
  const start = parseTimeToMinutes(device.personalSleep.startTime);
  const end = parseTimeToMinutes(device.personalSleep.endTime);
  const current = date.getHours() * 60 + date.getMinutes();
  if (!isTimeInWindow(current, start, end)) return false;
  return isDayMatched(device.personalSleep.days, date, start, end);
}

export function evaluateSleepStatus(
  rules: SleepRule[],
  devices: NetworkDevice[],
  overrideUntilMs: number | null,
  now: Date = new Date()
): {
  isGlobalSleepActive: boolean;
  overrideActive: boolean;
  activeRules: SleepRule[];
  sleepingDeviceIds: string[];
  exemptedDeviceIds: string[];
} {
  const overrideActive = overrideUntilMs !== null && overrideUntilMs > now.getTime();
  const activeRules = rules.filter((r) => isRuleActiveAt(r, now));
  const isGlobalSleepActive = !overrideActive && activeRules.length > 0;

  const sleepingSet = new Set<string>();
  const exemptedSet = new Set<string>();

  for (const device of devices) {
    if (device.blocked) continue;

    // Personal sleep applies unless override active or device is exempted?
    // Personal sleep is explicit per-device, so enforce it when not overridden.
    if (!overrideActive && isDeviceInPersonalSleep(device, now)) {
      sleepingSet.add(device.id);
      continue;
    }

    if (isGlobalSleepActive) {
      const matchedRule = activeRules.find(
        (rule) => rule.target === 'all' || rule.target === device.networkType
      );
      if (matchedRule) {
        if (matchedRule.exemptTrusted && (device.trusted || device.category === 'camera_iot')) {
          exemptedSet.add(device.id);
        } else {
          sleepingSet.add(device.id);
        }
      }
    }
  }

  return {
    isGlobalSleepActive,
    overrideActive,
    activeRules,
    sleepingDeviceIds: Array.from(sleepingSet),
    exemptedDeviceIds: Array.from(exemptedSet),
  };
}
