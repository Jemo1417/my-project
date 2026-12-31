import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildCyberFortressState,
  buildWifiQrPayload,
  calculateSecurityReadiness,
  evaluatePasswordStrength,
  generateStrongPassword,
  isValidIpv4,
  renumberDeviceIps,
} from '../src/lib/security.ts';
import { runAttackSimulation } from '../src/lib/attackSimulator.ts';
import {
  evaluateSleepStatus,
  isDeviceInPersonalSleep,
  isRuleActiveAt,
  isTimeInWindow,
} from '../src/lib/sleepEngine.ts';
import {
  LOCKOUT_DURATION_MS,
  MAX_PIN_ATTEMPTS,
  getLockoutDurationMs,
  getRemainingLockoutSeconds,
  hashPinWithSalt,
  isLockedOut,
  normalizeDigits,
  timingSafeEqualHex,
  validatePinFormat,
  verifyPinAttempt,
  verifyPinAttemptAsync,
} from '../src/lib/pinGuard.ts';
import { sealSecurityLogs, verifyLogChain } from '../src/lib/siemChain.ts';
import {
  analyzePasswordSecurity,
  analyzeUrlThreat,
  parseHibpRangeResponse,
} from '../src/lib/cyberLab.ts';
import {
  UTF8_BOM,
  escapeCsvCell,
  generateAuditCsv,
  generateAuditText,
} from '../src/lib/reportGenerator.ts';
import { smartSearch } from '../src/lib/search.ts';
import {
  OPPO_CPE_T2_PROFILE,
  buildOppoSettingsSummary,
  normalizeRouterUrl,
} from '../src/lib/routerControl.ts';
import {
  OPPO_LOCKDOWN_PROTOCOL,
  auditStickerExposure,
  buildCompleteLockdownState,
  buildLockdownPacketText,
  generateRotationKit,
} from '../src/lib/lockdown.ts';
import type {
  MadarState,
  NetworkDevice,
  PinGuardState,
  SecurityConfig,
  SleepRule,
  WifiConfig,
} from '../src/types/network.ts';

const baseWifi: WifiConfig = {
  ssid: 'HomeNet',
  password: 'weak',
  gatewayIp: '192.168.1.1',
  hiddenSsid: false,
  encryption: 'WPA2-PSK',
  band24Enabled: true,
  band24Channel: 'auto',
  band5Enabled: true,
  band5Channel: 'auto',
  guestEnabled: false,
  guestSsid: 'HomeNet_Guest',
  guestPassword: 'GuestPassword1!',
  guestSpeedLimitMbps: 25,
  guestHidden: false,
  broadcastPaused: false,
};

const baseSecurity: SecurityConfig = {
  wpsDisabled: false,
  remoteAdminDisabled: false,
  macWhitelistEnabled: false,
  pmfEnabled: false,
  clientIsolationAndArp: false,
  encryptedDnsEnabled: false,
  upnpDisabled: false,
  newDevicePolicy: 'allow',
  soundEnabled: true,
  adminPasswordChanged: false,
  wifiControlLocked: false,
};

const sampleDevices: NetworkDevice[] = [
  {
    id: 'd1',
    name: 'آيفون أحمد',
    manufacturer: 'Apple',
    category: 'phone',
    ip: '192.168.1.10',
    mac: 'AA:BB:CC:DD:EE:01',
    band: '5GHz',
    signalDbm: -45,
    downloadMbps: 42.5,
    uploadMbps: 8.1,
    dailyUsageGb: 2.3,
    weeklyUsageGb: 18.4,
    weeklySeriesGb: [2, 3, 2.5, 2.8, 3.1, 2.7, 2.3],
    dailySeriesGb: [0.1, 0.1, 0.2, 0.3, 0.4, 0.4, 0.5, 0.3],
    connected: true,
    blocked: false,
    speedLimitMbps: null,
    qosPriority: true,
    trusted: true,
    networkType: 'main',
    personalSleep: { enabled: false, startTime: '23:00', endTime: '06:00', days: [0, 1, 2, 3, 4] },
    lastSeen: new Date().toISOString(),
  },
  {
    id: 'd2',
    name: 'كاميرا المدخل',
    manufacturer: 'Hikvision',
    category: 'camera_iot',
    ip: '192.168.1.1', // collision test with gateway octet
    mac: 'AA:BB:CC:DD:EE:02',
    band: '2.4GHz',
    signalDbm: -58,
    downloadMbps: 1.2,
    uploadMbps: 6.4,
    dailyUsageGb: 5.1,
    weeklyUsageGb: 35.7,
    weeklySeriesGb: [5, 5, 5.2, 5.1, 5.1, 5.2, 5.1],
    dailySeriesGb: [0.6, 0.6, 0.7, 0.6, 0.6, 0.7, 0.7, 0.6],
    connected: true,
    blocked: false,
    speedLimitMbps: 20,
    qosPriority: false,
    trusted: false,
    networkType: 'main',
    personalSleep: { enabled: false, startTime: '00:00', endTime: '06:00', days: [] },
    lastSeen: new Date().toISOString(),
  },
  {
    id: 'd3',
    name: 'بلايستيشن 5',
    manufacturer: 'Sony',
    category: 'gaming',
    ip: '192.168.1.25',
    mac: 'AA:BB:CC:DD:EE:03',
    band: '5GHz',
    signalDbm: -49,
    downloadMbps: 0,
    uploadMbps: 0,
    dailyUsageGb: 1.0,
    weeklyUsageGb: 48.2,
    weeklySeriesGb: [8, 6, 4, 5, 11, 13.2, 1],
    dailySeriesGb: [0, 0, 0, 0, 0.2, 0.3, 0.5, 0],
    connected: true,
    blocked: false,
    speedLimitMbps: null,
    qosPriority: false,
    trusted: false,
    networkType: 'main',
    personalSleep: { enabled: true, startTime: '22:00', endTime: '07:00', days: [0, 1, 2, 3, 4, 5, 6] },
    lastSeen: new Date().toISOString(),
  },
];

test('security readiness calculates 0/10 when everything disabled', () => {
  const res = calculateSecurityReadiness(baseWifi, baseSecurity, false);
  assert.equal(res.score, 0);
  assert.equal(res.maxScore, 10);
  assert.equal(res.percentage, 0);
  assert.equal(res.level, 'low');
});

test('Cyber Fortress enables all 10 controls and migrates gateway to 192.168.88.1', () => {
  const fortress = buildCyberFortressState(baseWifi, baseSecurity, sampleDevices);
  assert.equal(fortress.gatewayChanged, true);
  assert.equal(fortress.oldGateway, '192.168.1.1');
  assert.equal(fortress.newGateway, '192.168.88.1');
  assert.equal(fortress.devices[0].ip, '192.168.88.10');
  assert.notEqual(fortress.devices[1].ip, '192.168.88.1');
  assert.ok(fortress.devices[1].ip.startsWith('192.168.88.'));

  const readiness = calculateSecurityReadiness(fortress.wifi, fortress.security, true);
  assert.equal(readiness.score, 10);
  assert.equal(readiness.percentage, 100);
  assert.equal(readiness.level, 'maximum');
});

test('IPv4 validation and device renumbering work accurately', () => {
  assert.equal(isValidIpv4('192.168.88.1'), true);
  assert.equal(isValidIpv4('192.168.01.1'), false);
  assert.equal(isValidIpv4('999.168.1.1'), false);
  assert.equal(isValidIpv4('192.168.1'), false);

  const renumbered = renumberDeviceIps(sampleDevices, '10.10.20.1');
  assert.equal(renumbered[0].ip, '10.10.20.10');
  assert.equal(renumbered[2].ip, '10.10.20.25');
});

test('password strength & strong generator & Wi-Fi QR payload', () => {
  assert.equal(evaluatePasswordStrength('').score, 0);
  assert.equal(evaluatePasswordStrength('12345').score, 1);
  const generated = generateStrongPassword(20);
  assert.equal(generated.length, 20);
  assert.equal(evaluatePasswordStrength(generated).score, 4);

  const qr = buildWifiQrPayload({
    ssid: 'Madar;Home:Net',
    password: 'P@ss,word\\1',
    hidden: true,
    encryption: 'WPA3-Personal',
  });
  assert.equal(qr, 'WIFI:T:WPA;S:Madar\\;Home\\:Net;P:P@ss\\,word\\\\1;H:true;;');
});

test('attack simulator scores 0/6 unprotected and 6/6 with Cyber Fortress', () => {
  const vulnerable = runAttackSimulation(baseWifi, baseSecurity, false);
  assert.equal(vulnerable.blockedCount, 0);
  assert.equal(vulnerable.totalCount, 6);
  assert.equal(vulnerable.immunityPercent, 0);

  const fortress = buildCyberFortressState(baseWifi, baseSecurity, sampleDevices);
  const protectedRes = runAttackSimulation(fortress.wifi, fortress.security, true);
  assert.equal(protectedRes.blockedCount, 6);
  assert.equal(protectedRes.immunityPercent, 100);
});

test('sleep engine handles overnight window, smart exemptions, personal sleep & override', () => {
  assert.equal(isTimeInWindow(23 * 60 + 30, 23 * 60, 6 * 60), true);
  assert.equal(isTimeInWindow(2 * 60, 23 * 60, 6 * 60), true);
  assert.equal(isTimeInWindow(12 * 60, 23 * 60, 6 * 60), false);

  const rule: SleepRule = {
    id: 'r1',
    name: 'ساعات النوم الليلية',
    enabled: true,
    startTime: '23:00',
    endTime: '06:00',
    days: [0, 1, 2, 3, 4, 5, 6],
    target: 'main',
    exemptTrusted: true,
  };

  // Monday 02:30 AM
  const nightDate = new Date(2026, 11, 28, 2, 30, 0);
  assert.equal(isRuleActiveAt(rule, nightDate), true);
  assert.equal(isDeviceInPersonalSleep(sampleDevices[2], nightDate), true);

  const status = evaluateSleepStatus([rule], sampleDevices, null, nightDate);
  assert.equal(status.isGlobalSleepActive, true);
  assert.equal(status.overrideActive, false);
  // Trusted phone & camera_iot should be exempted
  assert.ok(status.exemptedDeviceIds.includes('d1'));
  assert.ok(status.exemptedDeviceIds.includes('d2'));
  // Gaming console has personal sleep active
  assert.ok(status.sleepingDeviceIds.includes('d3'));

  // With override active
  const overridden = evaluateSleepStatus(
    [rule],
    sampleDevices,
    nightDate.getTime() + 600_000,
    nightDate
  );
  assert.equal(overridden.overrideActive, true);
  assert.equal(overridden.isGlobalSleepActive, false);
  assert.equal(overridden.sleepingDeviceIds.length, 0);
});

test('PIN guard locks out after 3 failed attempts and resets after expiry or success', () => {
  assert.equal(normalizeDigits('١٢٣٤'), '1234');
  assert.equal(normalizeDigits('۱۲۳۴'), '1234');
  assert.equal(validatePinFormat('١٢٣٤'), true);
  assert.equal(validatePinFormat('123'), false);
  assert.equal(validatePinFormat('1234'), true);
  assert.equal(validatePinFormat('123456'), true);
  assert.equal(validatePinFormat('1234567'), false);
  assert.equal(validatePinFormat('12ab'), false);

  let state: PinGuardState = {
    pin: '4829',
    enabled: true,
    failedAttempts: 0,
    lockedUntilMs: null,
  };
  const t0 = 1_000_000;

  const r1 = verifyPinAttempt(state, '0000', t0);
  assert.equal(r1.success, false);
  assert.equal(r1.remainingAttempts, MAX_PIN_ATTEMPTS - 1);
  state = r1.nextState;

  const r2 = verifyPinAttempt(state, '1111', t0 + 1000);
  assert.equal(r2.success, false);
  assert.equal(r2.remainingAttempts, 1);
  state = r2.nextState;

  const r3 = verifyPinAttempt(state, '2222', t0 + 2000);
  assert.equal(r3.success, false);
  assert.equal(r3.lockedOut, true);
  assert.equal(r3.lockoutJustTriggered, true);
  state = r3.nextState;

  assert.equal(isLockedOut(state, t0 + 5000), true);
  assert.ok(getRemainingLockoutSeconds(state, t0 + 5000) > 50);

  // Even correct PIN fails during lockout
  const blocked = verifyPinAttempt(state, '4829', t0 + 10_000);
  assert.equal(blocked.success, false);
  assert.equal(blocked.lockedOut, true);

  // After lockout expires, correct PIN succeeds (including Arabic-Indic digits)
  const afterExpiry = verifyPinAttempt(state, '4829', t0 + 2000 + LOCKOUT_DURATION_MS + 1);
  assert.equal(afterExpiry.success, true);
  assert.equal(afterExpiry.nextState.failedAttempts, 0);
  assert.equal(afterExpiry.nextState.lockedUntilMs, null);

  const arabicPinResult = verifyPinAttempt(
    { pin: '4829', enabled: true, failedAttempts: 0, lockedUntilMs: null },
    '٤٨٢٩',
    t0
  );
  assert.equal(arabicPinResult.success, true);
});

test('report generator produces UTF-8 BOM CSV and Arabic executive TXT report', () => {
  assert.equal(escapeCsvCell('جهاز "خاص"'), '"جهاز ""خاص"""');

  const state: MadarState = {
    routerProfile: OPPO_CPE_T2_PROFILE,
    wifi: baseWifi,
    security: baseSecurity,
    pinGuard: { pin: '1234', enabled: true, failedAttempts: 0, lockedUntilMs: null },
    devices: sampleDevices,
    sleepRules: [],
    sleepOverrideUntilMs: null,
    securityLogs: [
      {
        id: 'l1',
        timestamp: new Date().toISOString(),
        severity: 'warning',
        category: 'device',
        title: 'محاولة اتصال جديدة',
        details: 'تم رصد جهاز غير معروف',
      },
    ],
    speedHistory: [],
    pendingAttempt: null,
    uptimeSeconds: 86400,
    lastFortressActivatedAt: null,
    completedHardeningSteps: [],
  };

  const csv = generateAuditCsv(state);
  assert.ok(csv.startsWith(UTF8_BOM));
  assert.ok(csv.includes('آيفون أحمد'));
  assert.ok(csv.includes('AA:BB:CC:DD:EE:01'));

  const txt = generateAuditText(state);
  assert.ok(txt.includes('تقرير مدار'));
  assert.ok(txt.includes('كاميرا المدخل'));
  assert.ok(txt.includes('محاولة اتصال جديدة'));
});

test('smartSearch finds devices by IP, MAC, and name plus security controls', () => {
  const state: MadarState = {
    routerProfile: OPPO_CPE_T2_PROFILE,
    wifi: baseWifi,
    security: baseSecurity,
    pinGuard: { pin: '1234', enabled: true, failedAttempts: 0, lockedUntilMs: null },
    devices: sampleDevices,
    sleepRules: [
      {
        id: 'sr1',
        name: 'نوم الأطفال',
        enabled: true,
        startTime: '22:00',
        endTime: '06:30',
        days: [0, 1, 2, 3, 4],
        target: 'main',
        exemptTrusted: true,
      },
    ],
    sleepOverrideUntilMs: null,
    securityLogs: [
      {
        id: 'l1',
        timestamp: new Date().toISOString(),
        severity: 'critical',
        category: 'auth',
        title: 'قفل أمني',
        details: 'ثلاث محاولات PIN خاطئة',
      },
    ],
    speedHistory: [],
    pendingAttempt: null,
    uptimeSeconds: 100,
    lastFortressActivatedAt: null,
    completedHardeningSteps: [],
  };

  const controls = calculateSecurityReadiness(baseWifi, baseSecurity, true).controls;
  assert.ok(smartSearch('192.168.1.25', state, controls).some((r) => r.title === 'بلايستيشن 5'));
  assert.ok(smartSearch('EE:01', state, controls).some((r) => r.title === 'آيفون أحمد'));
  assert.ok(smartSearch('WPA3', state, controls).some((r) => r.type === 'control'));
  assert.ok(smartSearch('الأطفال', state, controls).some((r) => r.type === 'sleep'));
  assert.ok(smartSearch('PIN', state, controls).some((r) => r.type === 'log'));
});

test('routerControl normalizes OPPO CPE T2 URLs, strips session hashes, and rejects unsafe schemes', () => {
  const withHash = normalizeRouterUrl('192.168.0.1/#/15b984991dfa780777ee7337a72d6b6a');
  assert.equal(withHash.valid, true);
  assert.equal(withHash.baseUrl, 'http://192.168.0.1');
  assert.equal(withHash.host, '192.168.0.1');
  assert.equal(withHash.hadSessionHash, true);

  const domain = normalizeRouterUrl('oppowifi.com');
  assert.equal(domain.valid, true);
  assert.equal(domain.baseUrl, 'http://oppowifi.com');
  assert.equal(domain.hadSessionHash, false);

  const xss = normalizeRouterUrl('javascript:alert(1)');
  assert.equal(xss.valid, false);
  assert.equal(xss.baseUrl, 'http://192.168.0.1');

  const summary = buildOppoSettingsSummary(baseWifi, OPPO_CPE_T2_PROFILE);
  assert.ok(summary.includes('OPPO 5G CPE T2'));
  assert.ok(summary.includes('http://192.168.0.1'));
  assert.ok(summary.includes('HomeNet'));
});

test('salted SHA-256 PIN hashing, constant-time compare, and exponential lockout backoff', async () => {
  const { hash, salt } = await hashPinWithSalt('4829');
  assert.equal(hash.length, 64);
  assert.equal(salt.length, 32);
  assert.equal(timingSafeEqualHex(hash, hash), true);
  assert.equal(timingSafeEqualHex(hash, '0'.repeat(64)), false);

  assert.equal(getLockoutDurationMs(0), 60_000);
  assert.equal(getLockoutDurationMs(1), 120_000);
  assert.equal(getLockoutDurationMs(2), 240_000);
  assert.equal(getLockoutDurationMs(10), 480_000);

  let pinState: PinGuardState = {
    pinHash: hash,
    pinSalt: salt,
    isDefaultPin: false,
    enabled: true,
    failedAttempts: 0,
    lockedUntilMs: null,
    lockoutCount: 0,
  };

  // Correct PIN with Arabic-Indic digits
  const ok = await verifyPinAttemptAsync(pinState, '٤٨٢٩', 1000);
  assert.equal(ok.success, true);

  // Trigger first lockout (60s)
  const w1 = await verifyPinAttemptAsync(pinState, '0000', 1000);
  const w2 = await verifyPinAttemptAsync(w1.nextState, '1111', 2000);
  const w3 = await verifyPinAttemptAsync(w2.nextState, '2222', 3000);
  assert.equal(w3.lockedOut, true);
  assert.equal(w3.lockoutDurationSec, 60);

  // After first lockout expires, trigger second lockout (120s backoff)
  const t2 = 3000 + 60_001;
  const x1 = await verifyPinAttemptAsync(w3.nextState, '0000', t2);
  const x2 = await verifyPinAttemptAsync(x1.nextState, '1111', t2 + 100);
  const x3 = await verifyPinAttemptAsync(x2.nextState, '2222', t2 + 200);
  assert.equal(x3.lockedOut, true);
  assert.equal(x3.lockoutDurationSec, 120);
  pinState = x3.nextState;
  assert.equal(pinState.lockoutCount, 2);
});

test('escapeCsvCell neutralizes OWASP CSV formula injection while preserving normal Arabic quoting', () => {
  assert.equal(escapeCsvCell('جهاز "خاص"'), '"جهاز ""خاص"""');
  assert.equal(escapeCsvCell('=CMD|\' /C calc\'!A0'), '"\'=CMD|\' /C calc\'!A0"');
  assert.equal(escapeCsvCell('+2+2'), '"\'+2+2"');
  assert.equal(escapeCsvCell('-1+1'), '"\'-1+1"');
  assert.equal(escapeCsvCell('@SUM(A1:A2)'), '"\'@SUM(A1:A2)"');
});

test('SIEM SHA-256 hash chain seals logs and pinpoints single-character tampering', async () => {
  const rawLogs = [
    {
      id: 'log-3',
      timestamp: '2026-12-31T12:03:00.000Z',
      severity: 'critical' as const,
      category: 'auth' as const,
      title: 'قفل أمني',
      details: 'محاولات متكررة',
    },
    {
      id: 'log-2',
      timestamp: '2026-12-31T12:02:00.000Z',
      severity: 'warning' as const,
      category: 'firewall' as const,
      title: 'رصد فحص منافذ',
      details: 'تم صدّ مسح على المنفذ 8080',
    },
    {
      id: 'log-1',
      timestamp: '2026-12-31T12:01:00.000Z',
      severity: 'info' as const,
      category: 'system' as const,
      title: 'بدء التشغيل',
      details: 'تهيئة النظام',
    },
  ];

  const sealed = await sealSecurityLogs(rawLogs);
  const validRes = await verifyLogChain(sealed);
  assert.equal(validRes.valid, true);
  assert.equal(validRes.checkedCount, 3);
  assert.equal(validRes.tamperedId, null);

  // Tamper 1 single character in the middle entry
  const tampered = sealed.map((entry, i) =>
    i === 1 ? { ...entry, details: entry.details.replace('8080', '8081') } : entry
  );
  const tamperedRes = await verifyLogChain(tampered);
  assert.equal(tamperedRes.valid, false);
  assert.equal(tamperedRes.tamperedIndex, 1);
  assert.equal(tamperedRes.tamperedId, 'log-2');
});

test('analyzeUrlThreat catches phishing, Punycode homographs, @ deception, javascript:, and typosquatting', () => {
  const safe = analyzeUrlThreat('https://www.absher.sa');
  assert.equal(safe.level, 'safe');
  assert.equal(safe.score, 0);

  const punycode = analyzeUrlThreat('https://xn--80ak6aa92e.com/login');
  assert.ok(punycode.score >= 45);
  assert.equal(punycode.level, 'suspicious');

  const atTrap = analyzeUrlThreat('https://absher.sa@evil-login.xyz/auth');
  assert.equal(atTrap.level, 'dangerous');
  assert.ok(atTrap.score >= 80);

  const xss = analyzeUrlThreat('javascript:alert(1)');
  assert.equal(xss.level, 'dangerous');
  assert.equal(xss.score, 95);

  const brand = analyzeUrlThreat('http://nafath-verify-login.top/update');
  assert.equal(brand.level, 'dangerous');
  assert.ok(brand.indicators.some((i) => i.title.includes('nafath')));
});

test('password entropy analyzer and HIBP k-Anonymity range parser work accurately', () => {
  const weak = analyzePasswordSecurity('123456');
  assert.equal(weak.level, 'critical');
  assert.ok(weak.effectiveBits < 30);

  const strong = analyzePasswordSecurity('K9#vQ2!mZ8@rL5$xP7&w');
  assert.equal(strong.level, 'fortress');
  assert.ok(strong.effectiveBits >= 85);

  const sampleHibp = [
    '0018A45C4D1DEF81644B54AB7F969B88D65:1',
    '1E4C9B93F3F0682250B6CF8331B7EE68FD8:3861493',
    '003D68EB55068C33ACE09247EE4C639306B:3',
  ].join('\r\n');
  assert.equal(
    parseHibpRangeResponse(sampleHibp, '1E4C9B93F3F0682250B6CF8331B7EE68FD8'),
    3861493
  );
  assert.equal(
    parseHibpRangeResponse(sampleHibp, 'FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF'),
    0
  );
});

test('complete lockdown protocol audits sticker leaks, closes all holes, and generates rotation kit', () => {
  assert.equal(OPPO_LOCKDOWN_PROTOCOL.length, 10);

  // Vulnerable factory state (default gateway, default SSID pattern, weak password, default PIN)
  const vulnerableAudit = auditStickerExposure(
    { ...baseWifi, ssid: 'ZAIN5G_DEMO', gatewayIp: '192.168.0.1', password: 'short123' },
    baseSecurity,
    { enabled: true, isDefaultPin: true, failedAttempts: 0, lockedUntilMs: null }
  );
  assert.equal(vulnerableAudit.riskLevel, 'critical');
  assert.ok(vulnerableAudit.openHoleCount >= 8);

  // Activate complete lockdown + apply generated rotation kit + personal non-default PIN
  const locked = buildCompleteLockdownState(
    { ...baseWifi, gatewayIp: '192.168.0.1' },
    baseSecurity,
    sampleDevices,
    OPPO_CPE_T2_PROFILE
  );
  assert.equal(locked.wifi.encryption, 'WPA3-Personal');
  assert.equal(locked.wifi.hiddenSsid, true);
  assert.equal(locked.wifi.guestEnabled, false);
  assert.equal(locked.security.newDevicePolicy, 'block');
  assert.equal(locked.security.wifiControlLocked, true);
  assert.equal(locked.security.macWhitelistEnabled, true);
  assert.equal(locked.security.wpsDisabled, true);
  assert.equal(locked.security.remoteAdminDisabled, true);
  assert.equal(locked.security.upnpDisabled, true);
  assert.equal(locked.routerProfile.adminIp, '192.168.88.1');
  assert.equal(locked.wifi.gatewayIp, '192.168.88.1');

  const kit = generateRotationKit();
  assert.ok(kit.adminPassword.length >= 20);
  assert.ok(kit.wifiPassword.length >= 20);
  assert.ok(kit.ssid.startsWith('NET-SEC-'));

  const hardenedAudit = auditStickerExposure(
    { ...locked.wifi, ssid: kit.ssid, password: kit.wifiPassword },
    locked.security,
    { enabled: true, isDefaultPin: false, failedAttempts: 0, lockedUntilMs: null }
  );
  assert.equal(hardenedAudit.riskLevel, 'locked');
  assert.equal(hardenedAudit.openHoleCount, 0);
  assert.equal(hardenedAudit.scorePercent, 100);

  const packet = buildLockdownPacketText(kit, locked.routerProfile);
  assert.ok(packet.includes('OPPO 5G CPE T2'));
  assert.ok(packet.includes(kit.ssid));
  assert.ok(packet.includes('192.168.88.1'));
});
