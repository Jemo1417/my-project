import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { INITIAL_STATE, SIMULATED_INTRUDER_POOL } from '../data/seedData.ts';
import { playSecuritySound, playSuccessChime } from '../lib/audio.ts';
import {
  hashPinWithSalt,
  isLockedOut,
  normalizeDigits,
  verifyPinAttemptAsync,
  type PinVerifyResult,
} from '../lib/pinGuard.ts';
import {
  GENESIS_HASH,
  computeLogEntryHash,
  sealSecurityLogs,
  verifyLogChain,
  type SiemVerificationResult,
} from '../lib/siemChain.ts';
import {
  buildCompleteLockdownState,
  type CredentialRotationKit,
} from '../lib/lockdown.ts';
import { OPPO_CPE_T2_PROFILE } from '../lib/routerControl.ts';
import {
  buildCyberFortressState,
  calculateSecurityReadiness,
  getSubnetPrefix,
  renumberDeviceIps,
} from '../lib/security.ts';
import { evaluateSleepStatus } from '../lib/sleepEngine.ts';
import type {
  BroadcastStatus,
  DeviceCategory,
  LogSeverity,
  MadarState,
  NavTab,
  NetworkDevice,
  RouterProfile,
  SecurityConfig,
  SecurityEvent,
  SleepRule,
  SpeedTestResult,
  WifiConfig,
} from '../types/network.ts';

const STORAGE_KEY = 'madar_network_state_v1';
const THEME_KEY = 'madar_theme';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  severity: LogSeverity | 'success';
}

interface PendingPinRequest {
  reason: string;
  onUnlock: () => void;
}

interface MadarContextValue {
  state: MadarState;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  isOnline: boolean;
  readiness: ReturnType<typeof calculateSecurityReadiness>;
  sleepStatus: ReturnType<typeof evaluateSleepStatus>;
  broadcastStatus: BroadcastStatus;
  isRestartingNetwork: boolean;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (title: string, severity?: ToastMessage['severity'], description?: string) => void;

  // Modals
  auditOpen: boolean;
  setAuditOpen: (v: boolean) => void;
  installOpen: boolean;
  setInstallOpen: (v: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (v: boolean) => void;

  // PIN Guard
  pinRequest: PendingPinRequest | null;
  cancelPinRequest: () => void;
  submitPin: (pin: string) => Promise<PinVerifyResult>;
  requestProtectedAction: (reason: string, action: () => void) => void;
  updatePinSettings: (enabled: boolean, newPin?: string) => Promise<void>;

  // SIEM Chain
  verifySiemChain: () => Promise<SiemVerificationResult>;
  simulateLogTamperTest: () => Promise<SiemVerificationResult>;

  // Network actions
  updateRouterProfile: (patch: Partial<RouterProfile>) => void;
  applyOppoCpeT2Preset: () => void;
  addSecurityLog: (
    severity: LogSeverity,
    category: SecurityEvent['category'],
    title: string,
    details: string
  ) => void;
  toggleWifiBroadcast: () => void;
  restartNetwork: () => void;
  updateWifiConfig: (patch: Partial<WifiConfig>, renumberDevices?: boolean) => void;
  toggleSecurityControl: (key: keyof Pick<
    SecurityConfig,
    | 'wpsDisabled'
    | 'remoteAdminDisabled'
    | 'macWhitelistEnabled'
    | 'pmfEnabled'
    | 'clientIsolationAndArp'
    | 'encryptedDnsEnabled'
    | 'upnpDisabled'
    | 'adminPasswordChanged'
  >) => void;
  setNewDevicePolicy: (policy: SecurityConfig['newDevicePolicy']) => void;
  toggleSound: () => void;
  activateCyberFortress: () => void;
  activateCompleteLockdown: () => void;
  setWifiControlLocked: (locked: boolean) => void;
  toggleHardeningStep: (stepId: string) => void;
  applyRotationKitToMadar: (kit: CredentialRotationKit) => void;

  // Devices
  updateDevice: (id: string, patch: Partial<NetworkDevice>) => void;
  toggleBlockDevice: (id: string) => void;
  deleteDevice: (id: string) => void;
  addDevice: (payload: {
    name: string;
    manufacturer: string;
    category: DeviceCategory;
    mac: string;
    band: '2.4GHz' | '5GHz' | 'LAN';
    networkType: 'main' | 'guest';
    trusted: boolean;
    qosPriority: boolean;
  }) => void;

  // Intruder simulation
  simulateNewDeviceAttempt: () => void;
  approvePendingAttempt: () => void;
  blockPendingAttempt: () => void;

  // Sleep rules
  addSleepRule: (rule: Omit<SleepRule, 'id'>) => void;
  updateSleepRule: (id: string, patch: Partial<SleepRule>) => void;
  deleteSleepRule: (id: string) => void;
  triggerSleepOverride: (minutes?: number) => void;
  clearSleepOverride: () => void;

  // Speed test
  addSpeedTestResult: (result: Omit<SpeedTestResult, 'id' | 'timestamp'>) => void;
  clearSpeedHistory: () => void;

  // Reset
  resetDemoState: () => void;
}

const MadarContext = createContext<MadarContextValue | null>(null);

function loadInitialState(): MadarState {
  if (typeof window === 'undefined') return INITIAL_STATE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<MadarState>;
    return {
      ...INITIAL_STATE,
      ...parsed,
      routerProfile: {
        ...INITIAL_STATE.routerProfile,
        ...(parsed.routerProfile ?? {}),
      },
      wifi: { ...INITIAL_STATE.wifi, ...(parsed.wifi ?? {}) },
      security: { ...INITIAL_STATE.security, ...(parsed.security ?? {}) },
      pinGuard: { ...INITIAL_STATE.pinGuard, ...(parsed.pinGuard ?? {}) },
      devices: Array.isArray(parsed.devices) ? parsed.devices : INITIAL_STATE.devices,
      sleepRules: Array.isArray(parsed.sleepRules)
        ? parsed.sleepRules
        : INITIAL_STATE.sleepRules,
      securityLogs: Array.isArray(parsed.securityLogs)
        ? parsed.securityLogs
        : INITIAL_STATE.securityLogs,
      speedHistory: Array.isArray(parsed.speedHistory)
        ? parsed.speedHistory
        : INITIAL_STATE.speedHistory,
      completedHardeningSteps: Array.isArray(parsed.completedHardeningSteps)
        ? parsed.completedHardeningSteps
        : INITIAL_STATE.completedHardeningSteps,
    };
  } catch {
    return INITIAL_STATE;
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function restoreWifiDeviceSpeeds(devices: NetworkDevice[]): NetworkDevice[] {
  return devices.map((d) => {
    if (!d.connected || d.blocked || d.band === 'LAN') return d;
    if (d.downloadMbps > 0 || d.uploadMbps > 0) return d;
    const maxCap = d.speedLimitMbps ?? 250;
    const baseDl = d.category === 'camera_iot' ? 0.8 : 12.4;
    const baseUl = d.category === 'camera_iot' ? 4.5 : 3.2;
    return {
      ...d,
      downloadMbps: Number(Math.min(maxCap, baseDl).toFixed(1)),
      uploadMbps: Number(Math.min(maxCap, baseUl).toFixed(1)),
    };
  });
}

function zeroWifiDeviceSpeeds(devices: NetworkDevice[]): NetworkDevice[] {
  return devices.map((d) => {
    if (d.band === 'LAN') return d;
    return d.downloadMbps === 0 && d.uploadMbps === 0
      ? d
      : { ...d, downloadMbps: 0, uploadMbps: 0 };
  });
}

export const MadarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<MadarState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'dark';
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'dark';
    }
  });
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [auditOpen, setAuditOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [pinRequest, setPinRequest] = useState<PendingPinRequest | null>(null);
  const [clockTick, setClockTick] = useState<number>(() => Date.now());
  const [isRestartingNetwork, setIsRestartingNetwork] = useState(false);
  const intruderIndexRef = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;
  const isRestartingRef = useRef(isRestartingNetwork);
  isRestartingRef.current = isRestartingNetwork;
  const restartTimerRef = useRef<number | null>(null);
  const logChainQueueRef = useRef<Promise<void>>(Promise.resolve());

  // Migrate legacy plaintext PIN to salted SHA-256 and wipe plaintext from localStorage
  useEffect(() => {
    const { pin, pinHash, pinSalt } = stateRef.current.pinGuard;
    if (pin && (!pinHash || !pinSalt)) {
      const normalized = normalizeDigits(pin).trim();
      const isDefault = normalized === '1234';
      hashPinWithSalt(normalized)
        .then(({ hash, salt }) => {
          setState((prev) => ({
            ...prev,
            pinGuard: {
              ...prev.pinGuard,
              pin: undefined,
              pinHash: hash,
              pinSalt: salt,
              isDefaultPin: prev.pinGuard.isDefaultPin ?? isDefault,
            },
          }));
        })
        .catch(() => {
          // ignore if Web Crypto unavailable
        });
    } else if (pin && pinHash && pinSalt) {
      setState((prev) => ({
        ...prev,
        pinGuard: {
          ...prev.pinGuard,
          pin: undefined,
        },
      }));
    }
  }, []);

  // Seal any unsealed SIEM security logs on mount into a SHA-256 hash chain
  useEffect(() => {
    const hasUnsealed = stateRef.current.securityLogs.some(
      (l) => !l.prevHash || !l.entryHash
    );
    if (hasUnsealed) {
      sealSecurityLogs(stateRef.current.securityLogs)
        .then((sealed) => {
          setState((prev) => {
            if (prev.securityLogs.some((l) => !l.prevHash || !l.entryHash)) {
              return { ...prev, securityLogs: sealed };
            }
            return prev;
          });
        })
        .catch(() => {
          // ignore if Web Crypto unavailable
        });
    }
  }, []);

  useEffect(() => {
    return () => {
      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
      }
    };
  }, []);

  // Sync theme class and meta theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#070b14' : '#f3f6fb');
    }
  }, [theme]);

  // Persist state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  // Online / Offline listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Keyboard shortcut Ctrl+K / Cmd+K for Smart Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Clock + subtle live traffic simulation
  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockTick(Date.now());
      setState((prev) => {
        if (isRestartingRef.current) {
          return {
            ...prev,
            devices: zeroWifiDeviceSpeeds(prev.devices),
          };
        }
        if (prev.wifi.broadcastPaused) {
          return {
            ...prev,
            uptimeSeconds: prev.uptimeSeconds + 3,
            devices: zeroWifiDeviceSpeeds(prev.devices),
          };
        }
        return {
          ...prev,
          uptimeSeconds: prev.uptimeSeconds + 3,
          devices: prev.devices.map((d) => {
            if (!d.connected || d.blocked) {
              return d.downloadMbps === 0 && d.uploadMbps === 0
                ? d
                : { ...d, downloadMbps: 0, uploadMbps: 0 };
            }
            const dlJitter = (Math.random() - 0.5) * (d.category === 'camera_iot' ? 0.3 : 6);
            const ulJitter = (Math.random() - 0.5) * (d.category === 'camera_iot' ? 1.2 : 2.5);
            const maxCap = d.speedLimitMbps ?? 250;
            const nextDl = Math.min(maxCap, Math.max(0.2, d.downloadMbps + dlJitter));
            const nextUl = Math.min(maxCap, Math.max(0.1, d.uploadMbps + ulJitter));
            return {
              ...d,
              downloadMbps: Number(nextDl.toFixed(1)),
              uploadMbps: Number(nextUl.toFixed(1)),
            };
          }),
        };
      });
    }, 3000);
    return () => window.clearInterval(timer);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, severity: ToastMessage['severity'] = 'info', description?: string) => {
      const id = uid('toast');
      setToasts((prev) => [{ id, title, description, severity }, ...prev].slice(0, 4));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const addSecurityLog = useCallback(
    (
      severity: LogSeverity,
      category: SecurityEvent['category'],
      title: string,
      details: string
    ) => {
      const entry: SecurityEvent = {
        id: uid('log'),
        timestamp: new Date().toISOString(),
        severity,
        category,
        title,
        details,
      };
      setState((prev) => ({
        ...prev,
        securityLogs: [entry, ...prev.securityLogs].slice(0, 120),
      }));

      // Queue cryptographic SHA-256 chain sealing so concurrent logs stay ordered
      logChainQueueRef.current = logChainQueueRef.current.then(async () => {
        try {
          const snapshot = stateRef.current.securityLogs;
          const idx = snapshot.findIndex((l) => l.id === entry.id);
          if (idx === -1) return;
          const olderEntry = snapshot[idx + 1];
          const prevHash = olderEntry?.entryHash ?? GENESIS_HASH;
          const entryHash = await computeLogEntryHash(entry, prevHash);
          setState((prev) => {
            const targetIdx = prev.securityLogs.findIndex((l) => l.id === entry.id);
            if (targetIdx === -1) return prev;
            // Re-seal full chain from the oldest kept entry if any neighbor is unsealed or missing
            if (prev.securityLogs.some((l) => l.id !== entry.id && (!l.prevHash || !l.entryHash))) {
              return prev;
            }
            const nextLogs = [...prev.securityLogs];
            nextLogs[targetIdx] = {
              ...nextLogs[targetIdx],
              prevHash,
              entryHash,
            };
            return { ...prev, securityLogs: nextLogs };
          });
        } catch {
          // ignore if Web Crypto unavailable
        }
      });
    },
    []
  );

  const verifySiemChain = useCallback(async () => {
    await logChainQueueRef.current;
    const currentLogs = stateRef.current.securityLogs;
    if (currentLogs.some((l) => !l.prevHash || !l.entryHash)) {
      const sealed = await sealSecurityLogs(currentLogs);
      setState((prev) => ({ ...prev, securityLogs: sealed }));
      return verifyLogChain(sealed);
    }
    return verifyLogChain(currentLogs);
  }, []);

  const simulateLogTamperTest = useCallback(async () => {
    await logChainQueueRef.current;
    let currentLogs = stateRef.current.securityLogs;
    if (currentLogs.some((l) => !l.prevHash || !l.entryHash)) {
      currentLogs = await sealSecurityLogs(currentLogs);
    }
    if (currentLogs.length === 0) {
      return verifyLogChain([]);
    }
    // Non-destructive in-memory clone: mutate 1 character in the oldest/middle entry
    const targetIdx = Math.min(currentLogs.length - 1, Math.floor(currentLogs.length / 2));
    const tamperedClone = currentLogs.map((entry, idx) =>
      idx === targetIdx ? { ...entry, title: `${entry.title}!` } : entry
    );
    return verifyLogChain(tamperedClone);
  }, []);

  const readiness = useMemo(
    () =>
      calculateSecurityReadiness(state.wifi, state.security, state.pinGuard.enabled),
    [state.wifi, state.security, state.pinGuard.enabled]
  );

  const sleepStatus = useMemo(
    () =>
      evaluateSleepStatus(
        state.sleepRules,
        state.devices,
        state.sleepOverrideUntilMs,
        new Date(clockTick)
      ),
    [state.sleepRules, state.devices, state.sleepOverrideUntilMs, clockTick]
  );

  const broadcastStatus: BroadcastStatus = useMemo(() => {
    if (isRestartingNetwork) return 'restarting';
    if (state.wifi.broadcastPaused) return 'paused';
    if (sleepStatus.isGlobalSleepActive) return 'sleep';
    return 'active';
  }, [isRestartingNetwork, state.wifi.broadcastPaused, sleepStatus.isGlobalSleepActive]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // PIN Guard logic — always enforced when PIN Guard OR Complete Wi-Fi Control Lockdown is active
  const requestProtectedAction = useCallback(
    (reason: string, action: () => void) => {
      if (!state.pinGuard.enabled && !state.security.wifiControlLocked) {
        action();
        return;
      }
      setPinRequest({ reason, onUnlock: action });
    },
    [state.pinGuard.enabled, state.security.wifiControlLocked]
  );

  const cancelPinRequest = useCallback(() => {
    setPinRequest(null);
  }, []);

  const submitPin = useCallback(
    async (inputPin: string) => {
      const currentPinGuard = stateRef.current.pinGuard;
      const result = await verifyPinAttemptAsync(currentPinGuard, inputPin, Date.now());
      setState((prev) => ({ ...prev, pinGuard: result.nextState }));

      if (result.success) {
        const action = pinRequest?.onUnlock;
        setPinRequest(null);
        playSuccessChime(stateRef.current.security.soundEnabled);
        if (action) action();
      } else if (result.lockoutJustTriggered) {
        playSecuritySound('critical', stateRef.current.security.soundEnabled);
        addSecurityLog(
          'critical',
          'auth',
          'تفعيل قفل مكافحة العبث (3 محاولات خاطئة)',
          `تم قفل التعديلات الحساسة مؤقتاً لمدة ${result.lockoutDurationSec} ثانية (حظر تصاعدي) بعد محاولة فاشلة لـ: ${pinRequest?.reason ?? 'إعداد حساس'}.`
        );
        notify(
          'تم قفل الحماية الأمنية!',
          'critical',
          `3 محاولات PIN خاطئة — الإغلاق لمدة ${result.lockoutDurationSec} ثانية.`
        );
      } else if (!isLockedOut(currentPinGuard, Date.now())) {
        playSecuritySound('warning', stateRef.current.security.soundEnabled);
      }
      return result;
    },
    [pinRequest, addSecurityLog, notify]
  );

  const updatePinSettings = useCallback(
    async (enabled: boolean, newPin?: string) => {
      if (newPin) {
        const { hash, salt } = await hashPinWithSalt(newPin);
        setState((prev) => ({
          ...prev,
          pinGuard: {
            ...prev.pinGuard,
            enabled,
            pin: undefined,
            pinHash: hash,
            pinSalt: salt,
            isDefaultPin: normalizeDigits(newPin).trim() === '1234',
            failedAttempts: 0,
            lockedUntilMs: null,
            lockoutCount: 0,
          },
        }));
      } else {
        setState((prev) => ({
          ...prev,
          pinGuard: {
            ...prev.pinGuard,
            enabled,
            failedAttempts: 0,
            lockedUntilMs: null,
          },
        }));
      }
      addSecurityLog(
        'info',
        'auth',
        newPin ? 'تحديث رمز PIN الأمني (SHA-256 + Salt)' : enabled ? 'تفعيل قفل PIN' : 'تعطيل قفل PIN',
        newPin
          ? 'تم تعيين رمز PIN جديد مشفر بـ SHA-256 + Salt عشوائي وحذف أي نسخة نصية.'
          : enabled
          ? 'تم تفعيل قفل مكافحة العبث برمز PIN.'
          : 'تم تعطيل قفل مكافحة العبث مؤقتاً.'
      );
      notify(newPin ? 'تم تحديث رمز PIN المشفر بنجاح' : enabled ? 'تم تفعيل قفل PIN' : 'تم تعطيل قفل PIN', 'success');
    },
    [addSecurityLog, notify]
  );

  const updateRouterProfile = useCallback(
    (patch: Partial<RouterProfile>) => {
      setState((prev) => ({
        ...prev,
        routerProfile: {
          ...prev.routerProfile,
          ...patch,
        },
      }));
      notify('تم تحديث بيانات راوتر الإدارة', 'success');
    },
    [notify]
  );

  const applyOppoCpeT2Preset = useCallback(() => {
    setState((prev) => ({
      ...prev,
      routerProfile: { ...OPPO_CPE_T2_PROFILE },
      wifi: {
        ...prev.wifi,
        gatewayIp: OPPO_CPE_T2_PROFILE.adminIp,
      },
      devices: renumberDeviceIps(prev.devices, OPPO_CPE_T2_PROFILE.adminIp),
    }));
    addSecurityLog(
      'info',
      'system',
      'ضبط ملف راوتر OPPO 5G CPE T2',
      'تم ضبط بوابة الإدارة على 192.168.0.1 والنطاق الرسمي oppowifi.com مع إعادة ترقيم IP للأجهزة.'
    );
    playSuccessChime(state.security.soundEnabled);
    notify(
      'تم ضبط ملف راوتر OPPO 5G CPE T2',
      'success',
      'البوابة الآن 192.168.0.1 — اضغط «فتح لوحة OPPO» للتحكم المباشر.'
    );
  }, [state.security.soundEnabled, addSecurityLog, notify]);

  const toggleWifiBroadcast = useCallback(() => {
    if (isRestartingRef.current) return;
    const current = stateRef.current;
    const nextPaused = !current.wifi.broadcastPaused;
    const now = Date.now();
    const shouldOverrideSleep =
      !nextPaused &&
      evaluateSleepStatus(
        current.sleepRules,
        current.devices,
        current.sleepOverrideUntilMs,
        new Date(now)
      ).isGlobalSleepActive;

    setState((prev) => ({
      ...prev,
      wifi: { ...prev.wifi, broadcastPaused: nextPaused },
      sleepOverrideUntilMs: shouldOverrideSleep
        ? now + 60 * 60_000
        : prev.sleepOverrideUntilMs,
      devices: nextPaused
        ? zeroWifiDeviceSpeeds(prev.devices)
        : restoreWifiDeviceSpeeds(prev.devices),
    }));

    const logDetails = nextPaused
      ? 'تم إيقاف البث اللاسلكي للشبكة المنزلية من لوحة التحكم.'
      : shouldOverrideSleep
      ? 'تم استئناف بث الشبكة اللاسلكية مع تجاوز مؤقت لجدول النوم لمدة 60 دقيقة.'
      : 'تم استئناف بث الشبكة اللاسلكية بنجاح.';

    addSecurityLog(
      nextPaused ? 'warning' : 'info',
      'wifi',
      nextPaused ? 'إيقاف بث الواي فاي مؤقتاً' : 'إعادة تشغيل بث الواي فاي',
      logDetails
    );
    playSecuritySound(nextPaused ? 'warning' : 'info', current.security.soundEnabled);
    notify(
      nextPaused ? 'تم إيقاف بث الواي فاي في لوحة مدار' : 'تم تشغيل بث الواي فاي في لوحة مدار',
      nextPaused ? 'warning' : 'success',
      shouldOverrideSleep
        ? 'تجاوز مؤقت لساعات النوم لمدة 60 دقيقة — وللتنفيذ الفعلي على الراوتر افتح 192.168.0.1.'
        : 'ملاحظة: المتصفح يمنع التحكم المباشر بالراوتر، افتح لوحة OPPO 5G CPE T2 لتطبيق الإجراء فعلياً.'
    );
  }, [addSecurityLog, notify]);

  const restartNetwork = useCallback(() => {
    if (isRestartingRef.current) return;
    const current = stateRef.current;
    isRestartingRef.current = true;
    setIsRestartingNetwork(true);

    setState((prev) => ({
      ...prev,
      wifi: { ...prev.wifi, broadcastPaused: false },
      uptimeSeconds: 0,
      devices: zeroWifiDeviceSpeeds(prev.devices),
    }));

    addSecurityLog(
      'warning',
      'wifi',
      'إعادة تشغيل الشبكة والراوتر',
      'بدأت عملية إعادة تشغيل بث الشبكة وتصفير عداد مدة التشغيل.'
    );
    playSecuritySound('warning', current.security.soundEnabled);
    notify(
      'تمت محاكاة إعادة تشغيل الشبكة في مدار',
      'info',
      'لإعادة تشغيل راوتر OPPO 5G CPE T2 فعلياً افتح 192.168.0.1 ← النظام ← إعادة التشغيل.'
    );

    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
    }

    restartTimerRef.current = window.setTimeout(() => {
      restartTimerRef.current = null;
      const latest = stateRef.current;
      const now = Date.now();
      const shouldOverrideSleep = evaluateSleepStatus(
        latest.sleepRules,
        latest.devices,
        latest.sleepOverrideUntilMs,
        new Date(now)
      ).isGlobalSleepActive;

      isRestartingRef.current = false;
      setIsRestartingNetwork(false);
      setClockTick(now);
      setState((prev) => ({
        ...prev,
        wifi: { ...prev.wifi, broadcastPaused: false },
        sleepOverrideUntilMs: shouldOverrideSleep
          ? now + 60 * 60_000
          : prev.sleepOverrideUntilMs,
        devices: restoreWifiDeviceSpeeds(prev.devices),
      }));

      addSecurityLog(
        'info',
        'wifi',
        'تمت إعادة تشغيل الشبكة بنجاح',
        shouldOverrideSleep
          ? 'عاد بث الواي فاي للعمل مع تجاوز مؤقت لجدول النوم لمدة 60 دقيقة.'
          : 'عاد بث الواي فاي للعمل بشكل طبيعي.'
      );
      playSuccessChime(latest.security.soundEnabled);
      notify(
        'تمت إعادة تشغيل الشبكة بنجاح',
        'success',
        shouldOverrideSleep
          ? 'عاد البث مع تجاوز مؤقت لساعات النوم لمدة 60 دقيقة.'
          : 'عاد بث الواي فاي للعمل بشكل طبيعي.'
      );
    }, 3000);
  }, [addSecurityLog, notify]);

  const updateWifiConfig = useCallback(
    (patch: Partial<WifiConfig>, renumberDevices = false) => {
      setState((prev) => {
        const nextWifi = { ...prev.wifi, ...patch };
        const shouldRenumber =
          renumberDevices &&
          patch.gatewayIp !== undefined &&
          patch.gatewayIp !== prev.wifi.gatewayIp;
        const nextDevices = shouldRenumber
          ? renumberDeviceIps(prev.devices, patch.gatewayIp!)
          : prev.devices;
        return {
          ...prev,
          wifi: nextWifi,
          devices: nextDevices,
        };
      });

      const msg =
        renumberDevices && patch.gatewayIp
          ? `تم تحديث بوابة الراوتر إلى ${patch.gatewayIp} وإعادة ترقيم IP لجميع الأجهزة تلقائياً.`
          : 'تم حفظ إعدادات الواي فاي محلياً — طبّقها على صفحة الراوتر الحقيقي.';
      addSecurityLog('info', 'wifi', 'تحديث إعدادات الواي فاي', msg);
      playSuccessChime(state.security.soundEnabled);
      notify('تم حفظ إعدادات الواي فاي', 'success', msg);
    },
    [state.security.soundEnabled, addSecurityLog, notify]
  );

  const toggleSecurityControl = useCallback(
    (
      key: keyof Pick<
        SecurityConfig,
        | 'wpsDisabled'
        | 'remoteAdminDisabled'
        | 'macWhitelistEnabled'
        | 'pmfEnabled'
        | 'clientIsolationAndArp'
        | 'encryptedDnsEnabled'
        | 'upnpDisabled'
        | 'adminPasswordChanged'
      >
    ) => {
      const nextVal = !state.security[key];
      setState((prev) => ({
        ...prev,
        security: { ...prev.security, [key]: nextVal },
      }));
      const labels: Record<string, string> = {
        wpsDisabled: 'تعطيل WPS',
        remoteAdminDisabled: 'تعطيل الإدارة عن بُعد (WAN)',
        macWhitelistEnabled: 'القائمة البيضاء لعناوين MAC',
        pmfEnabled: 'حماية إطارات الإدارة 802.11w (PMF)',
        clientIsolationAndArp: 'عزل الأجهزة وحماية ARP',
        encryptedDnsEnabled: 'DNS المشفر (DoH/DoT)',
        upnpDisabled: 'تعطيل UPnP',
        adminPasswordChanged: 'تغيير كلمة سر المدير الافتراضية',
      };
      addSecurityLog(
        nextVal ? 'info' : 'warning',
        'firewall',
        `${nextVal ? 'تفعيل' : 'تعطيل'} ${labels[key]}`,
        nextVal
          ? 'تم رفع مستوى الحماية الأمنية للشبكة المنزلية.'
          : 'تنبيه: تعطيل هذا الضابط قد يخفض مؤشر الجاهزية الأمنية.'
      );
      playSecuritySound(nextVal ? 'info' : 'warning', state.security.soundEnabled);
    },
    [state.security, addSecurityLog]
  );

  const setNewDevicePolicy = useCallback(
    (policy: SecurityConfig['newDevicePolicy']) => {
      setState((prev) => ({
        ...prev,
        security: { ...prev.security, newDevicePolicy: policy },
      }));
      const map = {
        ask: 'طلب موافقة فورية',
        block: 'حظر صارم تلقائي',
        allow: 'سماح مع إشعار',
      };
      addSecurityLog('info', 'firewall', 'تغيير سياسة قبول الأجهزة الجديدة', `السياسة الحالية: ${map[policy]}`);
      notify(`تم ضبط السياسة على: ${map[policy]}`, 'info');
    },
    [addSecurityLog, notify]
  );

  const toggleSound = useCallback(() => {
    setState((prev) => {
      const next = !prev.security.soundEnabled;
      if (next) playSecuritySound('info', true);
      return {
        ...prev,
        security: { ...prev.security, soundEnabled: next },
      };
    });
  }, []);

  const activateCyberFortress = useCallback(() => {
    const res = buildCyberFortressState(state.wifi, state.security, state.devices);
    setState((prev) => ({
      ...prev,
      routerProfile: res.gatewayChanged
        ? { ...prev.routerProfile, adminIp: res.newGateway }
        : prev.routerProfile,
      wifi: res.wifi,
      security: res.security,
      devices: res.devices,
      pinGuard: { ...prev.pinGuard, enabled: true },
      lastFortressActivatedAt: new Date().toISOString(),
    }));
    const details = res.gatewayChanged
      ? `تم تفعيل جميع الضوابط الـ 10 وتغيير بوابة الراوتر من ${res.oldGateway} إلى ${res.newGateway} ومزامنة رابط الإدارة وإعادة ترقيم IP الأجهزة تلقائياً.`
      : 'تم تفعيل جميع الضوابط الأمنية الـ 10 ورفع الجاهزية إلى 10/10.';
    addSecurityLog('info', 'firewall', 'تفعيل «الحصن السيبراني الأقصى» (10/10)', details);
    playSuccessChime(state.security.soundEnabled);
    notify('الحصن السيبراني الأقصى مفعّل (10/10)', 'success', details);
  }, [state.wifi, state.security, state.devices, addSecurityLog, notify]);

  const activateCompleteLockdown = useCallback(() => {
    const current = stateRef.current;
    const res = buildCompleteLockdownState(
      current.wifi,
      current.security,
      current.devices,
      current.routerProfile
    );
    setState((prev) => ({
      ...prev,
      routerProfile: res.routerProfile,
      wifi: res.wifi,
      security: res.security,
      devices: res.devices,
      pinGuard: { ...prev.pinGuard, enabled: true },
      lastFortressActivatedAt: new Date().toISOString(),
    }));
    const details =
      'تم تفعيل الإغلاق الكامل: WPA3-Personal، إخفاء SSID، إغلاق شبكة الضيوف، حظر صارم للأجهزة الجديدة، قائمة MAC البيضاء، تعطيل WPS/WAN/UPnP، وقفل جميع أدوات التحكم في الواي فاي برمز PIN.';
    addSecurityLog('critical', 'firewall', 'تفعيل «الإغلاق الكامل للتحكم في الواي فاي»', details);
    playSuccessChime(current.security.soundEnabled);
    notify('تم تفعيل الإغلاق الكامل للتحكم والواي فاي', 'success', details);
  }, [addSecurityLog, notify]);

  const setWifiControlLocked = useCallback(
    (locked: boolean) => {
      setState((prev) => ({
        ...prev,
        security: { ...prev.security, wifiControlLocked: locked },
        pinGuard: locked ? { ...prev.pinGuard, enabled: true } : prev.pinGuard,
      }));
      addSecurityLog(
        locked ? 'info' : 'warning',
        'auth',
        locked ? 'قفل كامل للتحكم في الواي فاي' : 'فتح وضع الإغلاق الكامل للتحكم',
        locked
          ? 'تم إقفال جميع التعديلات على الواي فاي والأجهزة والجدولة خلف التحقق المشفر.'
          : 'تنبيه: تم فك قفل الإغلاق الكامل — يُوصى بإعادة تفعيله بعد إنهاء التعديلات.'
      );
      playSecuritySound(locked ? 'info' : 'warning', stateRef.current.security.soundEnabled);
      notify(
        locked ? 'تم قفل التحكم في الواي فاي بالكامل' : 'تم فتح قفل التحكم مؤقتاً',
        locked ? 'success' : 'warning'
      );
    },
    [addSecurityLog, notify]
  );

  const toggleHardeningStep = useCallback(
    (stepId: string) => {
      setState((prev) => {
        const exists = prev.completedHardeningSteps.includes(stepId);
        const nextSteps = exists
          ? prev.completedHardeningSteps.filter((id) => id !== stepId)
          : [...prev.completedHardeningSteps, stepId];
        return {
          ...prev,
          completedHardeningSteps: nextSteps,
          security:
            stepId === 'admin-pass' && !exists
              ? { ...prev.security, adminPasswordChanged: true }
              : prev.security,
        };
      });
    },
    []
  );

  const applyRotationKitToMadar = useCallback(
    (kit: CredentialRotationKit) => {
      setState((prev) => {
        const gatewayChanged = prev.wifi.gatewayIp !== kit.gatewayIp;
        return {
          ...prev,
          routerProfile: {
            ...prev.routerProfile,
            adminIp: kit.gatewayIp,
          },
          wifi: {
            ...prev.wifi,
            ssid: kit.ssid,
            password: kit.wifiPassword,
            gatewayIp: kit.gatewayIp,
            hiddenSsid: true,
            encryption: 'WPA3-Personal',
            guestEnabled: false,
          },
          devices: gatewayChanged
            ? renumberDeviceIps(prev.devices, kit.gatewayIp)
            : prev.devices,
          security: {
            ...prev.security,
            adminPasswordChanged: true,
          },
        };
      });
      addSecurityLog(
        'info',
        'wifi',
        'تطبيق حزمة تدوير بيانات الراوتر الجديدة في مدار',
        `تم تحديث SSID المخفي (${kit.ssid}) وكلمة مرور WPA3-Personal (22 حرفاً) والبوابة (${kit.gatewayIp}) — طبّق نفس القيم داخل لوحة OPPO 5G CPE T2.`
      );
      playSuccessChime(stateRef.current.security.soundEnabled);
      notify(
        'تم تطبيق حزمة التدوير في مدار',
        'success',
        'الآن انسخ القيم والصقها داخل لوحة OPPO (192.168.0.1) لإبطال بيانات الملصق فعلياً.'
      );
    },
    [addSecurityLog, notify]
  );

  // Device management
  const updateDevice = useCallback((id: string, patch: Partial<NetworkDevice>) => {
    setState((prev) => ({
      ...prev,
      devices: prev.devices.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  }, []);

  const toggleBlockDevice = useCallback(
    (id: string) => {
      const device = state.devices.find((d) => d.id === id);
      if (!device) return;
      const nextBlocked = !device.blocked;
      setState((prev) => ({
        ...prev,
        devices: prev.devices.map((d) =>
          d.id === id
            ? {
                ...d,
                blocked: nextBlocked,
                connected: nextBlocked ? false : true,
                downloadMbps: nextBlocked ? 0 : d.downloadMbps,
                uploadMbps: nextBlocked ? 0 : d.uploadMbps,
              }
            : d
        ),
      }));
      addSecurityLog(
        nextBlocked ? 'warning' : 'info',
        'device',
        nextBlocked ? `حظر الجهاز: ${device.name}` : `فك حظر الجهاز: ${device.name}`,
        `MAC: ${device.mac} | IP: ${device.ip}`
      );
      playSecuritySound(nextBlocked ? 'warning' : 'info', state.security.soundEnabled);
      notify(
        nextBlocked ? `تم حظر ${device.name}` : `تم فك حظر ${device.name}`,
        nextBlocked ? 'warning' : 'success'
      );
    },
    [state.devices, state.security.soundEnabled, addSecurityLog, notify]
  );

  const deleteDevice = useCallback(
    (id: string) => {
      const device = state.devices.find((d) => d.id === id);
      setState((prev) => ({
        ...prev,
        devices: prev.devices.filter((d) => d.id !== id),
      }));
      if (device) {
        addSecurityLog('info', 'device', `حذف جهاز من القائمة: ${device.name}`, `MAC: ${device.mac}`);
        notify(`تم حذف ${device.name}`, 'info');
      }
    },
    [state.devices, addSecurityLog, notify]
  );

  const addDevice = useCallback(
    (payload: {
      name: string;
      manufacturer: string;
      category: DeviceCategory;
      mac: string;
      band: '2.4GHz' | '5GHz' | 'LAN';
      networkType: 'main' | 'guest';
      trusted: boolean;
      qosPriority: boolean;
    }) => {
      const prefix = getSubnetPrefix(state.wifi.gatewayIp) ?? '192.168.1';
      const usedOctets = new Set(
        state.devices.map((d) => Number(d.ip.split('.')[3])).filter((n) => !Number.isNaN(n))
      );
      let host = 60;
      while (usedOctets.has(host) && host < 250) host += 1;
      const newDevice: NetworkDevice = {
        id: uid('dev'),
        name: payload.name.trim(),
        manufacturer: payload.manufacturer.trim() || 'غير معروف',
        category: payload.category,
        ip: `${prefix}.${host}`,
        mac: payload.mac.trim().toUpperCase(),
        band: payload.band,
        signalDbm: payload.band === 'LAN' ? -30 : -54,
        downloadMbps: 4.5,
        uploadMbps: 1.2,
        dailyUsageGb: 0.2,
        weeklyUsageGb: 0.2,
        weeklySeriesGb: [0, 0, 0, 0, 0, 0, 0.2],
        dailySeriesGb: [0, 0, 0, 0, 0, 0, 0.1, 0.1],
        connected: true,
        blocked: false,
        speedLimitMbps: payload.networkType === 'guest' ? state.wifi.guestSpeedLimitMbps : null,
        qosPriority: payload.qosPriority,
        trusted: payload.trusted,
        networkType: payload.networkType,
        personalSleep: {
          enabled: false,
          startTime: '23:00',
          endTime: '06:00',
          days: [0, 1, 2, 3, 4],
        },
        lastSeen: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        devices: [newDevice, ...prev.devices],
      }));
      addSecurityLog('info', 'device', `إضافة جهاز جديد: ${newDevice.name}`, `IP: ${newDevice.ip} | MAC: ${newDevice.mac}`);
      notify(`تمت إضافة ${newDevice.name}`, 'success');
    },
    [state.wifi.gatewayIp, state.wifi.guestSpeedLimitMbps, state.devices, addSecurityLog, notify]
  );

  // Intruder simulation
  const simulateNewDeviceAttempt = useCallback(() => {
    const sample = SIMULATED_INTRUDER_POOL[intruderIndexRef.current % SIMULATED_INTRUDER_POOL.length];
    intruderIndexRef.current += 1;
    const prefix = getSubnetPrefix(state.wifi.gatewayIp) ?? '192.168.1';
    const lastOctet = 140 + ((intruderIndexRef.current * 7) % 80);
    const attempt = {
      ...sample,
      id: uid('att'),
      suggestedIp: `${prefix}.${lastOctet}`,
      attemptedAt: new Date().toISOString(),
    };

    if (state.security.newDevicePolicy === 'block') {
      const blockedDevice: NetworkDevice = {
        id: uid('dev'),
        name: attempt.name,
        manufacturer: attempt.manufacturer,
        category: attempt.category,
        ip: attempt.suggestedIp,
        mac: attempt.mac,
        band: attempt.band,
        signalDbm: attempt.signalDbm,
        downloadMbps: 0,
        uploadMbps: 0,
        dailyUsageGb: 0,
        weeklyUsageGb: 0,
        weeklySeriesGb: [0, 0, 0, 0, 0, 0, 0],
        dailySeriesGb: [0, 0, 0, 0, 0, 0, 0, 0],
        connected: false,
        blocked: true,
        speedLimitMbps: 0,
        qosPriority: false,
        trusted: false,
        networkType: 'guest',
        personalSleep: { enabled: false, startTime: '00:00', endTime: '06:00', days: [] },
        lastSeen: attempt.attemptedAt,
      };
      setState((prev) => ({
        ...prev,
        devices: [blockedDevice, ...prev.devices.filter((d) => d.mac !== attempt.mac)],
      }));
      playSecuritySound('critical', state.security.soundEnabled);
      addSecurityLog(
        'critical',
        'device',
        `حظر تلقائي صارم: ${attempt.name}`,
        `تم منع اتصال الجهاز (${attempt.mac}) تلقائياً بموجب سياسة الحظر الصارم.`
      );
      notify(`تم الحظر التلقائي للجهاز ${attempt.name}`, 'critical', `MAC: ${attempt.mac}`);
      return;
    }

    if (state.security.newDevicePolicy === 'allow') {
      const allowedDevice: NetworkDevice = {
        id: uid('dev'),
        name: attempt.name,
        manufacturer: attempt.manufacturer,
        category: attempt.category,
        ip: attempt.suggestedIp,
        mac: attempt.mac,
        band: attempt.band,
        signalDbm: attempt.signalDbm,
        downloadMbps: 3.1,
        uploadMbps: 0.7,
        dailyUsageGb: 0.05,
        weeklyUsageGb: 0.05,
        weeklySeriesGb: [0, 0, 0, 0, 0, 0, 0.05],
        dailySeriesGb: [0, 0, 0, 0, 0, 0, 0, 0.05],
        connected: true,
        blocked: false,
        speedLimitMbps: null,
        qosPriority: false,
        trusted: false,
        networkType: 'guest',
        personalSleep: { enabled: false, startTime: '00:00', endTime: '06:00', days: [] },
        lastSeen: attempt.attemptedAt,
      };
      setState((prev) => ({
        ...prev,
        devices: [allowedDevice, ...prev.devices.filter((d) => d.mac !== attempt.mac)],
      }));
      playSecuritySound('info', state.security.soundEnabled);
      addSecurityLog(
        'info',
        'device',
        `انضمام جهاز جديد (سماح مع إشعار): ${attempt.name}`,
        `IP: ${attempt.suggestedIp} | MAC: ${attempt.mac}`
      );
      notify(`انضم جهاز جديد: ${attempt.name}`, 'info', `IP: ${attempt.suggestedIp}`);
      return;
    }

    // Policy: 'ask'
    setState((prev) => ({ ...prev, pendingAttempt: attempt }));
    playSecuritySound('warning', state.security.soundEnabled);
    addSecurityLog(
      'warning',
      'device',
      `طلب اتصال جهاز جديد: ${attempt.name}`,
      `ينتظر موافقتك الفورية للانضمام (MAC: ${attempt.mac}).`
    );
    notify(`جهاز جديد يحاول الاتصال: ${attempt.name}`, 'warning', 'يمكنك الموافقة أو الحظر من شريط التنبيه.');
  }, [state.wifi.gatewayIp, state.security.newDevicePolicy, state.security.soundEnabled, addSecurityLog, notify]);

  const approvePendingAttempt = useCallback(() => {
    const attempt = state.pendingAttempt;
    if (!attempt) return;
    const newDevice: NetworkDevice = {
      id: uid('dev'),
      name: attempt.name,
      manufacturer: attempt.manufacturer,
      category: attempt.category,
      ip: attempt.suggestedIp,
      mac: attempt.mac,
      band: attempt.band,
      signalDbm: attempt.signalDbm,
      downloadMbps: 5.4,
      uploadMbps: 1.1,
      dailyUsageGb: 0.05,
      weeklyUsageGb: 0.05,
      weeklySeriesGb: [0, 0, 0, 0, 0, 0, 0.05],
      dailySeriesGb: [0, 0, 0, 0, 0, 0, 0, 0.05],
      connected: true,
      blocked: false,
      speedLimitMbps: null,
      qosPriority: false,
      trusted: false,
      networkType: 'guest',
      personalSleep: { enabled: false, startTime: '00:00', endTime: '06:00', days: [] },
      lastSeen: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      pendingAttempt: null,
      devices: [newDevice, ...prev.devices.filter((d) => d.mac !== attempt.mac)],
    }));
    addSecurityLog('info', 'device', `تمت الموافقة على الجهاز: ${attempt.name}`, `MAC: ${attempt.mac} | IP: ${attempt.suggestedIp}`);
    playSuccessChime(state.security.soundEnabled);
    notify(`تم السماح للجهاز ${attempt.name}`, 'success');
  }, [state.pendingAttempt, state.security.soundEnabled, addSecurityLog, notify]);

  const blockPendingAttempt = useCallback(() => {
    const attempt = state.pendingAttempt;
    if (!attempt) return;
    const blockedDevice: NetworkDevice = {
      id: uid('dev'),
      name: attempt.name,
      manufacturer: attempt.manufacturer,
      category: attempt.category,
      ip: attempt.suggestedIp,
      mac: attempt.mac,
      band: attempt.band,
      signalDbm: attempt.signalDbm,
      downloadMbps: 0,
      uploadMbps: 0,
      dailyUsageGb: 0,
      weeklyUsageGb: 0,
      weeklySeriesGb: [0, 0, 0, 0, 0, 0, 0],
      dailySeriesGb: [0, 0, 0, 0, 0, 0, 0, 0],
      connected: false,
      blocked: true,
      speedLimitMbps: 0,
      qosPriority: false,
      trusted: false,
      networkType: 'guest',
      personalSleep: { enabled: false, startTime: '00:00', endTime: '06:00', days: [] },
      lastSeen: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      pendingAttempt: null,
      devices: [blockedDevice, ...prev.devices.filter((d) => d.mac !== attempt.mac)],
    }));
    addSecurityLog('critical', 'device', `تم حظر محاولة الاتصال: ${attempt.name}`, `MAC: ${attempt.mac} أُضيف إلى قائمة الحظر.`);
    playSecuritySound('critical', state.security.soundEnabled);
    notify(`تم حظر ${attempt.name} فوراً`, 'critical');
  }, [state.pendingAttempt, state.security.soundEnabled, addSecurityLog, notify]);

  // Sleep Rules
  const addSleepRule = useCallback(
    (rule: Omit<SleepRule, 'id'>) => {
      const nextRule: SleepRule = { ...rule, id: uid('rule') };
      setState((prev) => ({ ...prev, sleepRules: [nextRule, ...prev.sleepRules] }));
      addSecurityLog('info', 'sleep', `إضافة قاعدة نوم: ${rule.name}`, `${rule.startTime} ← ${rule.endTime}`);
      notify(`تمت إضافة قاعدة: ${rule.name}`, 'success');
    },
    [addSecurityLog, notify]
  );

  const updateSleepRule = useCallback((id: string, patch: Partial<SleepRule>) => {
    setState((prev) => ({
      ...prev,
      sleepRules: prev.sleepRules.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  }, []);

  const deleteSleepRule = useCallback(
    (id: string) => {
      const found = state.sleepRules.find((r) => r.id === id);
      setState((prev) => ({
        ...prev,
        sleepRules: prev.sleepRules.filter((r) => r.id !== id),
      }));
      if (found) {
        addSecurityLog('info', 'sleep', `حذف قاعدة نوم: ${found.name}`, 'تمت إزالة القاعدة من الجدول.');
        notify(`تم حذف القاعدة: ${found.name}`, 'info');
      }
    },
    [state.sleepRules, addSecurityLog, notify]
  );

  const triggerSleepOverride = useCallback(
    (minutes = 60) => {
      setState((prev) => ({
        ...prev,
        sleepOverrideUntilMs: Date.now() + minutes * 60_000,
      }));
      addSecurityLog(
        'warning',
        'sleep',
        'تجاوز يدوي مؤقت لساعات النوم',
        `تم إعادة بث الواي فاي مؤقتاً لمدة ${minutes} دقيقة.`
      );
      notify(`تم تفعيل التجاوز اليدوي لمدة ${minutes} دقيقة`, 'warning');
    },
    [addSecurityLog, notify]
  );

  const clearSleepOverride = useCallback(() => {
    setState((prev) => ({ ...prev, sleepOverrideUntilMs: null }));
    addSecurityLog('info', 'sleep', 'إنهاء التجاوز اليدوي', 'تمت العودة لجدول ساعات النوم التلقائي.');
    notify('تمت العودة لجدول النوم التلقائي', 'info');
  }, [addSecurityLog, notify]);

  // Speed Test
  const addSpeedTestResult = useCallback(
    (result: Omit<SpeedTestResult, 'id' | 'timestamp'>) => {
      const entry: SpeedTestResult = {
        ...result,
        id: uid('spd'),
        timestamp: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        speedHistory: [entry, ...prev.speedHistory].slice(0, 20),
      }));
    },
    []
  );

  const clearSpeedHistory = useCallback(() => {
    setState((prev) => ({ ...prev, speedHistory: [] }));
    notify('تم مسح سجل فحوصات السرعة', 'info');
  }, [notify]);

  const resetDemoState = useCallback(() => {
    setState(INITIAL_STATE);
    notify('تمت استعادة البيانات الافتراضية للتجربة', 'info');
  }, [notify]);

  const value: MadarContextValue = {
    state,
    activeTab,
    setActiveTab,
    theme,
    toggleTheme,
    isOnline,
    readiness,
    sleepStatus,
    broadcastStatus,
    isRestartingNetwork,
    toasts,
    dismissToast,
    notify,
    auditOpen,
    setAuditOpen,
    installOpen,
    setInstallOpen,
    searchOpen,
    setSearchOpen,
    pinRequest,
    cancelPinRequest,
    submitPin,
    requestProtectedAction,
    updatePinSettings,
    verifySiemChain,
    simulateLogTamperTest,
    updateRouterProfile,
    applyOppoCpeT2Preset,
    addSecurityLog,
    toggleWifiBroadcast,
    restartNetwork,
    updateWifiConfig,
    toggleSecurityControl,
    setNewDevicePolicy,
    toggleSound,
    activateCyberFortress,
    activateCompleteLockdown,
    setWifiControlLocked,
    toggleHardeningStep,
    applyRotationKitToMadar,
    updateDevice,
    toggleBlockDevice,
    deleteDevice,
    addDevice,
    simulateNewDeviceAttempt,
    approvePendingAttempt,
    blockPendingAttempt,
    addSleepRule,
    updateSleepRule,
    deleteSleepRule,
    triggerSleepOverride,
    clearSleepOverride,
    addSpeedTestResult,
    clearSpeedHistory,
    resetDemoState,
  };

  return <MadarContext.Provider value={value}>{children}</MadarContext.Provider>;
};

export function useMadar(): MadarContextValue {
  const ctx = useContext(MadarContext);
  if (!ctx) throw new Error('useMadar must be used inside MadarProvider');
  return ctx;
}
