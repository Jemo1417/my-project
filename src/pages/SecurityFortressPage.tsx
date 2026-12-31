import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Lock,
  Play,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CyberLabSuite } from '../components/CyberLabSuite.tsx';
import { ToggleSwitch } from '../components/ToggleSwitch.tsx';
import { useMadar } from '../context/MadarContext.tsx';
import { runAttackSimulation } from '../lib/attackSimulator.ts';
import { playSecuritySound } from '../lib/audio.ts';
import { normalizeDigits, validatePinFormat } from '../lib/pinGuard.ts';
import type { SiemVerificationResult } from '../lib/siemChain.ts';
import type { LogSeverity, NewDevicePolicy } from '../types/network.ts';

const ROUTER_HARDENING_STEPS = [
  {
    num: 1,
    title: 'تغيير كلمة مرور المدير (Admin Password)',
    desc: 'استبدل كلمة المرور المكتوبة على ملصق الراوتر بكلمة قوية فريدة لا تقل عن 16 حرفاً ورموزاً.',
  },
  {
    num: 2,
    title: 'تعطيل زر وبروتوكول WPS نهائياً',
    desc: 'من إعدادات Wireless Security أوقف WPS لمنع اختراق الشبكة بتخمين رمز الـ 8 أرقام.',
  },
  {
    num: 3,
    title: 'تغيير LAN IP وإغلاق WAN وUPnP',
    desc: 'غيّر بوابة الراوتر من 192.168.1.1 إلى 192.168.88.1 وعطّل الإدارة عن بُعد وUPnP لمنع فتح المنافذ خلسة.',
  },
  {
    num: 4,
    title: 'تفعيل WPA3 وإخفاء اسم الشبكة (SSID)',
    desc: 'ارفع التشفير إلى WPA3-Personal (أو Mixed) وفعّل 802.11w (PMF) وأخفِ بث SSID عن العلن.',
  },
  {
    num: 5,
    title: 'تفعيل MAC Whitelist وحماية زر Reset',
    desc: 'أضف عناوين MAC لأجهزتك فقط في القائمة البيضاء، وضع الراوتر في مكان آمن يمنع الضغط على زر Reset.',
  },
];

export const SecurityFortressPage: React.FC = () => {
  const {
    state,
    readiness,
    activateCyberFortress,
    toggleSecurityControl,
    updateWifiConfig,
    setNewDevicePolicy,
    toggleSound,
    simulateNewDeviceAttempt,
    updatePinSettings,
    verifySiemChain,
    simulateLogTamperTest,
    requestProtectedAction,
    notify,
  } = useMadar();

  const [scanning, setScanning] = useState(false);
  const [simResult, setSimResult] = useState<ReturnType<typeof runAttackSimulation> | null>(() =>
    runAttackSimulation(state.wifi, state.security, state.pinGuard.enabled)
  );
  const [logFilter, setLogFilter] = useState<'all' | LogSeverity>('all');
  const [newPin, setNewPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [siemStatus, setSiemStatus] = useState<SiemVerificationResult | null>(null);
  const [tamperDemoResult, setTamperDemoResult] = useState<SiemVerificationResult | null>(null);

  useEffect(() => {
    let active = true;
    verifySiemChain()
      .then((res) => {
        if (active) setSiemStatus(res);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [state.securityLogs.length, verifySiemChain]);

  const handleVerifySiem = async () => {
    setTamperDemoResult(null);
    const res = await verifySiemChain();
    setSiemStatus(res);
    notify(
      res.valid
        ? `سلسلة SIEM سليمة ✓ (${res.checkedCount} سجل متحقق بـ SHA-256)`
        : `تحذير! تم كشف تلاعب في السجل ${res.tamperedId}`,
      res.valid ? 'success' : 'critical'
    );
  };

  const handleTamperDemo = async () => {
    const res = await simulateLogTamperTest();
    setTamperDemoResult(res);
    playSecuritySound(res.valid ? 'info' : 'critical', state.security.soundEnabled);
    notify(
      res.valid
        ? 'لم يتم العثور على سجلات للاختبار'
        : `نجح كشف التلاعب! رُصد تعديل حرف واحد في السجل ${res.tamperedId}`,
      res.valid ? 'info' : 'warning'
    );
  };

  const filteredLogs = useMemo(() => {
    if (logFilter === 'all') return state.securityLogs;
    return state.securityLogs.filter((l) => l.severity === logFilter);
  }, [state.securityLogs, logFilter]);

  const handleToggleControl = (
    key: (typeof readiness.controls)[number]['key'],
    title: string
  ) => {
    requestProtectedAction(`تعديل الضابط الأمني: ${title}`, () => {
      if (key === 'encryption') {
        const nextEnc =
          state.wifi.encryption === 'WPA2-PSK' ? 'WPA3-Personal' : 'WPA2-PSK';
        updateWifiConfig({ encryption: nextEnc });
      } else if (key === 'hiddenSsid') {
        updateWifiConfig({ hiddenSsid: !state.wifi.hiddenSsid });
      } else if (key === 'pinEnabled') {
        updatePinSettings(!state.pinGuard.enabled);
      } else {
        toggleSecurityControl(key);
      }
    });
  };

  const handleRunAttackTest = () => {
    if (scanning) return;
    setScanning(true);
    playSecuritySound('info', state.security.soundEnabled);
    window.setTimeout(() => {
      const res = runAttackSimulation(
        state.wifi,
        state.security,
        state.pinGuard.enabled
      );
      setSimResult(res);
      setScanning(false);
      if (res.blockedCount === res.totalCount) {
        notify('مناعة مثالية! تم صد 6/6 من الهجمات السيبرانية (100%)', 'success');
      } else {
        playSecuritySound('warning', state.security.soundEnabled);
        notify(
          `رُصدت ${res.totalCount - res.blockedCount} ثغرات محتملة — فعّل الحصن الأقصى لإغلاقها`,
          'warning'
        );
      }
    }, 950);
  };

  const handleUpdatePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatePinFormat(newPin)) {
      setPinError('يجب أن يتكون الرمز من 4 إلى 6 أرقام فقط.');
      return;
    }
    setPinError(null);
    requestProtectedAction('تغيير رمز PIN الأمني', () => {
      updatePinSettings(true, newPin);
      setNewPin('');
    });
  };

  const liveSim = simResult ?? runAttackSimulation(state.wifi, state.security, state.pinGuard.enabled);
  const currentSim = useMemo(
    () => runAttackSimulation(state.wifi, state.security, state.pinGuard.enabled),
    [state.wifi, state.security, state.pinGuard.enabled]
  );
  const displaySim = scanning ? liveSim : currentSim;

  const isMax = readiness.score === 10;

  return (
    <div className="space-y-5 animate-enter">
      {/* Cyber Fortress Hero */}
      <section className="surface-card bg-radar-grid relative overflow-hidden p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
              {isMax && (
                <span className="animate-pulse-ring absolute inset-0 rounded-2xl bg-emerald-500/30" />
              )}
              <div
                className={`relative flex h-16 w-16 items-center justify-center rounded-2xl shadow-lg ${
                  isMax
                    ? 'bg-gradient-to-br from-emerald-500 to-sky-500 text-white'
                    : 'bg-gradient-to-br from-amber-500 to-sky-500 text-white'
                }`}
              >
                <ShieldCheck className="h-8 w-8" />
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-num rounded-full bg-slate-900 px-3 py-0.5 text-xs font-bold text-white dark:bg-emerald-500/20 dark:text-emerald-300">
                  {readiness.score} / {readiness.maxScore} — {readiness.percentage}%
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    isMax
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {isMax ? 'الحماية القصوى مفعّلة' : 'توجد ضوابط أمنية متاحة للتفعيل'}
                </span>
              </div>
              <h1 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
                الأمان والحصن السيبراني — مستوى حماية 10/10
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                دفاع شامل متعدد الطبقات يغطي التشفير الحديث، إخفاء الشبكة، عزل الأجهزة، DNS المشفر، مكافحة العبث برمز PIN، وصد هجمات Deauth وARP وWPS.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                requestProtectedAction(
                  'تفعيل الحصن السيبراني الأقصى بنقرة واحدة',
                  activateCyberFortress
                )
              }
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-l from-emerald-600 to-sky-600 px-5 py-3 text-xs font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:brightness-110"
            >
              <Sparkles className="h-4 w-4" />
              {isMax ? 'إعادة التحقق من الحصن (10/10)' : 'تفعيل الحصن السيبراني الأقصى'}
            </button>

            <button
              type="button"
              onClick={simulateNewDeviceAttempt}
              className="inline-flex items-center gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs font-bold text-amber-700 transition hover:bg-amber-500/20 dark:text-amber-300"
            >
              <UserPlus className="h-4 w-4" />
              محاكاة محاولة اتصال جهاز جديد
            </button>
          </div>
        </div>
      </section>

      {/* Live Browser Cybersecurity Lab Suite */}
      <CyberLabSuite />

      {/* Policy + Audio + PIN Lock Row */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* New Device Policy */}
        <div className="surface-card space-y-3 p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <UserPlus className="h-4 w-4 text-sky-500" />
            سياسة قبول الأجهزة الجديدة
          </h2>
          <div className="space-y-2">
            {(
              [
                {
                  id: 'ask',
                  title: 'طلب موافقة فورية',
                  desc: 'يظهر شريط تنبيه بأزرار موافقة/حظر قبل السماح.',
                },
                {
                  id: 'block',
                  title: 'حظر صارم تلقائي',
                  desc: 'رفض أي جهاز غير مدرج وإضافته لقائمة الحظر فوراً.',
                },
                {
                  id: 'allow',
                  title: 'سماح مع إشعار',
                  desc: 'قبول الجهاز مع تسجيل الحدث وإطلاق إشعار.',
                },
              ] as { id: NewDevicePolicy; title: string; desc: string }[]
            ).map((opt) => {
              const selected = state.security.newDevicePolicy === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    requestProtectedAction('تغيير سياسة قبول الأجهزة الجديدة', () =>
                      setNewDevicePolicy(opt.id)
                    )
                  }
                  className={`w-full rounded-2xl border p-3 text-right transition ${
                    selected
                      ? 'border-sky-500 bg-sky-500/10'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
                    <span>{opt.title}</span>
                    {selected && <CheckCircle2 className="h-4 w-4 text-sky-500" />}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Web Audio Effects */}
        <div className="surface-card flex flex-col justify-between gap-4 p-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                {state.security.soundEnabled ? (
                  <Volume2 className="h-4 w-4 text-emerald-500" />
                ) : (
                  <VolumeX className="h-4 w-4 text-slate-400" />
                )}
                المؤثرات الصوتية (Web Audio)
              </h2>
              <ToggleSwitch
                checked={state.security.soundEnabled}
                onChange={toggleSound}
                label="تفعيل المؤثرات الصوتية"
              />
            </div>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              نغمات تنبيه فورية مولّدة محلياً عبر <span className="font-mono-num">Web Audio API</span> دون أي مكتبات خارجية عند رصد جهاز جديد أو تفعيل قفل PIN.
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-slate-500">اختبار نغمات التنبيه:</div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => playSecuritySound('info', true)}
                className="rounded-xl bg-sky-500/10 px-2 py-2 text-xs font-semibold text-sky-600 hover:bg-sky-500/20 dark:text-sky-400"
              >
                معلومة
              </button>
              <button
                type="button"
                onClick={() => playSecuritySound('warning', true)}
                className="rounded-xl bg-amber-500/10 px-2 py-2 text-xs font-semibold text-amber-600 hover:bg-amber-500/20 dark:text-amber-400"
              >
                تحذير
              </button>
              <button
                type="button"
                onClick={() => playSecuritySound('critical', true)}
                className="rounded-xl bg-rose-500/10 px-2 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
              >
                حرج
              </button>
            </div>
          </div>
        </div>

        {/* PIN Anti-Tamper Management */}
        <div className="surface-card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Lock className="h-4 w-4 text-emerald-500" />
              قفل مكافحة العبث (PIN)
            </h2>
            <ToggleSwitch
              checked={state.pinGuard.enabled}
              onChange={() =>
                requestProtectedAction('تغيير حالة قفل PIN', () =>
                  updatePinSettings(!state.pinGuard.enabled)
                )
              }
            />
          </div>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            يحمي التعديلات الحساسة ويُغلق الواجهة بحظر تصاعدي (60ث ← 120ث ← 240ث) بعد <strong>3 محاولات خاطئة</strong> مع تسجيل الحادثة وإطلاق إنذار حرج.
          </p>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-3 w-3" />
            <span>تشفير SHA-256 + Salt | حظر تصاعدي</span>
          </div>

          <form onSubmit={handleUpdatePin} className="space-y-2.5 pt-1">
            <div className="relative">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={newPin}
                onChange={(e) => {
                  setNewPin(normalizeDigits(e.target.value).replace(/\D/g, ''));
                  setPinError(null);
                }}
                placeholder="رمز PIN جديد (4-6 أرقام)"
                className="font-mono-num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 pl-9 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            </div>
            {pinError && <p className="text-[11px] text-rose-500">{pinError}</p>}
            <button
              type="submit"
              disabled={!newPin}
              className="w-full rounded-xl bg-slate-900 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-sky-500 dark:hover:bg-sky-600"
            >
              تحديث رمز PIN
            </button>
          </form>
        </div>
      </section>

      {/* 10 Advanced Security Controls */}
      <section className="surface-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              الضوابط الأمنية المتقدمة الـ 10 ({readiness.score}/{readiness.maxScore})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              كل ضابط مفعّل يرفع مؤشر الجاهزية الأمنية بنسبة 10%
            </p>
          </div>
          <div className="h-2.5 w-40 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isMax ? 'bg-emerald-500' : 'bg-sky-500'
              }`}
              style={{ width: `${readiness.percentage}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {readiness.controls.map((ctrl) => (
            <div
              key={ctrl.id}
              className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 transition ${
                ctrl.enabled
                  ? 'border-emerald-500/25 bg-emerald-500/[0.04]'
                  : 'border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/40'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                    ctrl.enabled
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {ctrl.number}
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    {ctrl.title}
                  </h3>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    {ctrl.description}
                  </p>
                </div>
              </div>
              <ToggleSwitch
                size="sm"
                checked={ctrl.enabled}
                onChange={() => handleToggleControl(ctrl.key, ctrl.title)}
                label={ctrl.title}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Attack Defense Simulator (6 Live Vectors) */}
      <section className="surface-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-500">
              <Radar className={`h-5 w-5 ${scanning ? 'animate-spin' : ''}`} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                محاكي اختبار صد الهجمات السيبرانية (6 متجهات حية)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                نسبة المناعة الحالية:{' '}
                <strong
                  className={`font-mono-num ${
                    displaySim.blockedCount === 6
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {displaySim.blockedCount}/{displaySim.totalCount} — {displaySim.immunityPercent}%
                </strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRunAttackTest}
            disabled={scanning}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-sky-500 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-sky-600 disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" />
            {scanning ? 'جاري محاكاة الهجمات...' : 'إعادة تشغيل اختبار الصد'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {displaySim.results.map((vec) => (
            <div
              key={vec.id}
              className={`rounded-2xl border p-4 transition ${
                vec.blocked
                  ? 'border-emerald-500/30 bg-emerald-500/[0.04]'
                  : 'border-rose-500/35 bg-rose-500/[0.05]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  {vec.category}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    vec.blocked
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {vec.blocked ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" /> تم الصد
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-3 w-3" /> ثغرة مكشوفة
                    </>
                  )}
                </span>
              </div>
              <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                {vec.title}
              </h3>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {vec.description}
              </p>
              <div className="mt-2.5 border-t border-slate-200/70 pt-2 text-[11px] font-medium text-slate-700 dark:border-slate-800 dark:text-slate-200">
                {vec.mitigation}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Split: Security Log + 5-Step Router Sticker Hardening Guide */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Security Log */}
        <div className="surface-card overflow-hidden xl:col-span-2">
          <div className="space-y-3 border-b border-slate-200 p-5 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Activity className="h-5 w-5 text-sky-500" />
                سجل الأحداث الأمنية ({filteredLogs.length})
              </h2>
              <div className="flex gap-1 text-[11px] font-semibold">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'critical', label: 'حرج' },
                    { id: 'warning', label: 'تحذير' },
                    { id: 'info', label: 'معلومة' },
                  ] as { id: 'all' | LogSeverity; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLogFilter(f.id)}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      logFilter === f.id
                        ? 'bg-slate-900 text-white dark:bg-sky-500'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* SIEM SHA-256 Hash Chain Integrity Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/90 px-3.5 py-2.5 text-[11px] dark:border-slate-800 dark:bg-slate-900/60">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  سلامة سجل SIEM (سلسلة SHA-256):
                </span>
                {siemStatus && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${
                      siemStatus.valid
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {siemStatus.valid ? 'سلسلة سليمة ✓' : 'تم كشف تلاعب!'}
                  </span>
                )}
                {siemStatus && (
                  <span className="font-mono-num text-[10px] text-slate-500" dir="ltr">
                    Head: {siemStatus.headHash.slice(0, 12)}...
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleVerifySiem}
                  className="rounded-lg bg-sky-500/15 px-2.5 py-1 font-bold text-sky-700 hover:bg-sky-500/25 dark:text-sky-300"
                >
                  تحقق SHA-256
                </button>
                <button
                  type="button"
                  onClick={handleTamperDemo}
                  className="rounded-lg bg-amber-500/15 px-2.5 py-1 font-bold text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
                >
                  اختبار كشف التلاعب
                </button>
              </div>
            </div>

            {tamperDemoResult && !tamperDemoResult.valid && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] font-medium text-amber-800 dark:text-amber-200">
                نتيجة اختبار الكشف (على نسخة مؤقتة بالذاكرة دون تعديل السجل الفعلي): بمجرد تعديل حرف واحد، انكسرت سلسلة SHA-256 ورُصد السجل المتلاعب بدقة:{' '}
                <strong className="font-mono-num">{tamperDemoResult.tamperedId}</strong> (الفهرس #{tamperDemoResult.tamperedIndex}).
              </div>
            )}
          </div>

          <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {filteredLogs.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                لا توجد أحداث ضمن هذا التصنيف.
              </div>
            ) : (
              filteredLogs.map((log) => (
                <div key={log.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                  <div className="flex min-w-0 items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        log.severity === 'critical'
                          ? 'bg-rose-500/15 text-rose-500'
                          : log.severity === 'warning'
                          ? 'bg-amber-500/15 text-amber-500'
                          : 'bg-sky-500/15 text-sky-500'
                      }`}
                    >
                      {log.severity === 'critical' ? (
                        <ShieldAlert className="h-4 w-4" />
                      ) : log.severity === 'warning' ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : (
                        <Activity className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {log.title}
                      </div>
                      <div className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        {log.details}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-left">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        log.severity === 'critical'
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          : log.severity === 'warning'
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {log.severity === 'critical'
                        ? 'حرج'
                        : log.severity === 'warning'
                        ? 'تحذير'
                        : 'معلومة'}
                    </span>
                    <div className="font-mono-num mt-1 text-[10px] text-slate-400">
                      {new Date(log.timestamp).toLocaleTimeString('ar-SA', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 5-Step Router Sticker Hardening Guide */}
        <div className="surface-card space-y-3 p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <ShieldCheck className="h-5 w-5 text-emerald-500" />
            خطة إبطال بيانات ملصق الراوتر الحقيقي (5 خطوات)
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            نفّذ هذه الخطوات بالترتيب داخل صفحة الراوتر لإلغاء فعالية أي بيانات افتراضية مطبوعة خلف الجهاز:
          </p>
          <div className="space-y-2.5">
            {ROUTER_HARDENING_STEPS.map((step) => (
              <div
                key={step.num}
                className="flex items-start gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50"
              >
                <div className="font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  {step.num}
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {step.title}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
