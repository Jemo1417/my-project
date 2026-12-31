import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  RefreshCw,
  Router,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { useMadar } from '../context/MadarContext.tsx';
import {
  OPPO_LOCKDOWN_PROTOCOL,
  auditStickerExposure,
  buildLockdownPacketText,
  generateRotationKit,
  type CredentialRotationKit,
  type HardeningPriority,
} from '../lib/lockdown.ts';
import { normalizeDigits, validatePinFormat } from '../lib/pinGuard.ts';
import {
  OPPO_CONNECT_IOS_URL,
  OPPO_CPE_T2_PROFILE,
  normalizeRouterUrl,
} from '../lib/routerControl.ts';

export const LockdownPage: React.FC = () => {
  const {
    state,
    readiness,
    activateCompleteLockdown,
    setWifiControlLocked,
    toggleHardeningStep,
    applyRotationKitToMadar,
    updatePinSettings,
    requestProtectedAction,
    notify,
  } = useMadar();

  const [kit, setKit] = useState<CredentialRotationKit>(() => generateRotationKit());
  const [revealSecrets, setRevealSecrets] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<'all' | HardeningPriority>('all');
  const [pinInput, setPinInput] = useState('');
  const [pinErr, setPinErr] = useState<string | null>(null);

  const exposure = useMemo(
    () => auditStickerExposure(state.wifi, state.security, state.pinGuard),
    [state.wifi, state.security, state.pinGuard]
  );

  const activeRouterUrl = useMemo(
    () => normalizeRouterUrl(state.routerProfile.adminIp),
    [state.routerProfile.adminIp]
  );

  const completedSet = useMemo(
    () => new Set(state.completedHardeningSteps ?? []),
    [state.completedHardeningSteps]
  );

  const completedCount = OPPO_LOCKDOWN_PROTOCOL.filter((s) =>
    completedSet.has(s.id)
  ).length;
  const completedPct = Math.round(
    (completedCount / OPPO_LOCKDOWN_PROTOCOL.length) * 100
  );

  const filteredSteps = useMemo(() => {
    if (priorityFilter === 'all') return OPPO_LOCKDOWN_PROTOCOL;
    return OPPO_LOCKDOWN_PROTOCOL.filter((s) => s.priority === priorityFilter);
  }, [priorityFilter]);

  const copyValue = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      notify(`تم نسخ ${label}`, 'success');
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      notify('تعذّر النسخ إلى الحافظة', 'warning');
    }
  };

  const handleRegenerateKit = () => {
    setKit(generateRotationKit());
    notify('تم توليد حزمة بيانات عشوائية جديدة محلياً على جهازك', 'info');
  };

  const handleSaveNewPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatePinFormat(pinInput) || normalizeDigits(pinInput).trim() === '1234') {
      setPinErr('أدخل رمزاً شخصياً من 4 إلى 6 أرقام يختلف عن الافتراضي (1234).');
      return;
    }
    setPinErr(null);
    requestProtectedAction('تغيير رمز PIN الافتراضي لإحكام الإغلاق', () => {
      updatePinSettings(true, pinInput);
      setPinInput('');
    });
  };

  const isLocked = state.security.wifiControlLocked;
  const isDefaultPin = Boolean(state.pinGuard.isDefaultPin);

  return (
    <div className="space-y-5 animate-enter">
      {/* Hero Lockdown Banner */}
      <section
        className={`surface-card bg-radar-grid relative overflow-hidden p-5 sm:p-6 ${
          isLocked && exposure.openHoleCount === 0
            ? 'border-emerald-500/40'
            : 'border-rose-500/35'
        }`}
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg ${
                isLocked
                  ? 'bg-gradient-to-br from-emerald-600 to-sky-600'
                  : 'bg-gradient-to-br from-rose-600 to-amber-600'
              }`}
            >
              {isLocked ? (
                <ShieldCheck className="h-7 w-7" />
              ) : (
                <ShieldBan className="h-7 w-7" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-0.5 text-[11px] font-bold ${
                    isLocked
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {isLocked
                    ? 'الإغلاق الكامل للتحكم مفعّل ✓'
                    : 'التحكم بالواي فاي غير مقفل بالكامل'}
                </span>
                <span className="font-mono-num rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-white dark:bg-sky-500/20 dark:text-sky-300">
                  {state.routerProfile.model}
                </span>
                <span className="font-mono-num rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                  إغلاق الثغرات: {exposure.passedCount}/{exposure.totalChecks}
                </span>
              </div>
              <h1 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
                إدارة الراوتر وإغلاق جميع ثغرات الاتصال (إبطال بيانات الملصق)
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                بروتوكول إغلاق شامل مخصص لراوتر <strong>OPPO 5G CPE T2</strong> يمنع أي طرف آخر من اختراق الواي فاي أو التحكم به <strong>حتى لو كان يملك كامل بيانات الملصق</strong> (SSID، كلمة السر الافتراضية، <span className="font-mono-num">admin/admin</span>، IMEI، S/N).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
            <button
              type="button"
              onClick={() =>
                requestProtectedAction(
                  'تفعيل الإغلاق الكامل للتحكم في الواي فاي وإغلاق كافة الثغرات',
                  activateCompleteLockdown
                )
              }
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-l from-emerald-600 to-sky-600 px-5 py-3 text-xs font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:brightness-110"
            >
              <Sparkles className="h-4 w-4" />
              <span>تفعيل الإغلاق الكامل وإغلاق الثغرات</span>
            </button>

            <button
              type="button"
              onClick={() =>
                requestProtectedAction(
                  isLocked
                    ? 'فتح قفل التحكم في الواي فاي مؤقتاً'
                    : 'قفل التحكم في الواي فاي بالكامل',
                  () => setWifiControlLocked(!isLocked)
                )
              }
              className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold transition ${
                isLocked
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300'
              }`}
            >
              {isLocked ? (
                <>
                  <Unlock className="h-4 w-4" />
                  <span>فتح القفل مؤقتاً</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  <span>قفل التحكم فوراً</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Critical Truth & Direct Router Launch Strip */}
        <div className="mt-4 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-800 dark:text-slate-100">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <strong className="text-amber-900 dark:text-amber-300">
                  تنبيه أمني هام وصريح للتنفيذ الفعلي:
                </strong>{' '}
                لأسباب أمان المتصفح، لا يمكن لأي موقع ويب تعديل جهاز OPPO 5G CPE T2 تلقائياً عن بُعد — <strong>إغلاق الثغرات في «مدار» يقفل لوحة الإدارة ويجهّز لك حزمة البيانات الحصينة</strong>، ولكي يُمنع الطرف الآخر فعلياً على أرض الواقع يجب لصق البيانات الجديدة داخل صفحة الراوتر المحلية أدناه وتأمين زر <strong className="font-mono-num">RESET</strong> الفيزيائي.
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
              <a
                href="http://192.168.0.1"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-sky-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="font-mono-num" dir="ltr">
                  192.168.0.1
                </span>
              </a>

              {activeRouterUrl.host !== '192.168.0.1' && (
                <a
                  href={activeRouterUrl.baseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                >
                  <Router className="h-3.5 w-3.5" />
                  <span className="font-mono-num" dir="ltr">
                    {activeRouterUrl.host}
                  </span>
                </a>
              )}

              <a
                href={`http://${OPPO_CPE_T2_PROFILE.adminDomain}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-white px-3 py-2 text-xs font-bold text-sky-700 hover:bg-sky-50 dark:bg-slate-900 dark:text-sky-300"
              >
                <Globe className="h-3.5 w-3.5" />
                <span className="font-mono-num" dir="ltr">
                  oppowifi.com
                </span>
              </a>

              <a
                href={OPPO_CONNECT_IOS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>OPPO Connect</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Default PIN Urgent Fix Banner */}
      {isDefaultPin && (
        <section className="rounded-3xl border border-rose-500/40 bg-rose-500/10 p-4 sm:p-5">
          <form
            onSubmit={handleSaveNewPin}
            className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-600 dark:text-rose-400">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-rose-700 dark:text-rose-300">
                  ثغرة مفتوحة: رمز PIN للوحة مدار ما زال الافتراضي (1234)!
                </h2>
                <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
                  لإغلاق التحكم بشكل كامل ومنع أي شخص من فتح اللوحة، غيّره الآن إلى رمز سري خاص بك (4–6 أرقام). يُحفظ مشفراً بـ SHA-256 + Salt فقط.
                </p>
                {pinErr && (
                  <p className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {pinErr}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pinInput}
                onChange={(e) => {
                  setPinInput(normalizeDigits(e.target.value).replace(/\D/g, ''));
                  setPinErr(null);
                }}
                placeholder="رمز PIN جديد (6 أرقام)"
                className="font-mono-num w-44 rounded-xl border border-rose-500/40 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-rose-500 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={pinInput.length < 4}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-50"
              >
                تثبيت رمز PIN السري
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Split: Credential Rotation Kit + Live Vulnerability Audit */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Emergency Credential Rotation Kit */}
        <div className="surface-card space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <KeyRound className="h-5 w-5 text-sky-500" />
                كبسولة التدوير الفوري لبيانات الراوتر
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                تُولّد عشوائياً على جهازك عبر Web Crypto API ولا تُخزّن على الإنترنت — انسخها مباشرة لصفحة OPPO.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRevealSecrets((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {revealSecrets ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
                <span>{revealSecrets ? 'إخفاء' : 'إظهار'}</span>
              </button>
              <button
                type="button"
                onClick={handleRegenerateKit}
                className="inline-flex items-center gap-1 rounded-xl bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-bold text-sky-700 hover:bg-sky-500/20 dark:text-sky-300"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>توليد جديد</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {[
              {
                key: 'adminPass',
                label: '1) كلمة مرور لوحة الإدارة الجديدة (بدلاً من admin)',
                value: kit.adminPassword,
                secret: true,
              },
              {
                key: 'ssid',
                label: '2) اسم الشبكة المخفية الجديد (SSID — فعّل Hide SSID)',
                value: kit.ssid,
                secret: false,
              },
              {
                key: 'wifiPass',
                label: '3) كلمة مرور الواي فاي الجديدة (22 حرفاً / WPA3-Personal)',
                value: kit.wifiPassword,
                secret: true,
              },
              {
                key: 'gateway',
                label: '4) عنوان البوابة الجديد (LAN IP بدلاً من 192.168.0.1)',
                value: kit.gatewayIp,
                secret: false,
              },
            ].map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    {item.label}
                  </div>
                  <div
                    className="font-mono-num mt-0.5 truncate text-xs font-bold text-slate-900 dark:text-white"
                    dir="ltr"
                  >
                    {item.secret && !revealSecrets
                      ? '•'.repeat(Math.min(20, item.value.length))
                      : item.value}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyValue(item.key, item.value, item.label)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {copiedField === item.key ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-sky-500" />
                  )}
                  <span>{copiedField === item.key ? 'نُسخ' : 'نسخ'}</span>
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                requestProtectedAction('تطبيق حزمة التدوير الجديدة في لوحة مدار', () =>
                  applyRotationKitToMadar(kit)
                )
              }
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-sky-600"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>تطبيق في مدار (Wi-Fi + البوابة)</span>
            </button>

            <button
              type="button"
              onClick={() =>
                copyValue(
                  'full-packet',
                  buildLockdownPacketText(kit, state.routerProfile),
                  'حزمة الإغلاق الكاملة'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {copiedField === 'full-packet' ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-sky-500" />
              )}
              <span>نسخ الحزمة كاملة</span>
            </button>
          </div>
        </div>

        {/* Live Vulnerability & Sticker Exposure Scanner */}
        <div className="surface-card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <ShieldAlert className="h-5 w-5 text-emerald-500" />
                فحص ثغرات الاتصال وانكشاف بيانات المصنع
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                جاهزية الحصن: <strong className="font-mono-num">{readiness.score}/10</strong> • إغلاق الثغرات:{' '}
                <strong className="font-mono-num">{exposure.scorePercent}%</strong>
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                exposure.openHoleCount === 0
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
              }`}
            >
              {exposure.openHoleCount === 0
                ? 'جميع الثغرات مغلقة ✓'
                : `${exposure.openHoleCount} ثغرات مفتوحة`}
            </span>
          </div>

          <div className="max-h-80 space-y-2 overflow-y-auto pl-1">
            {exposure.findings.map((f) => (
              <div
                key={f.id}
                className={`flex items-start gap-2.5 rounded-2xl border p-3 ${
                  f.severity === 'ok'
                    ? 'border-emerald-500/25 bg-emerald-500/[0.04]'
                    : f.severity === 'warning'
                    ? 'border-amber-500/35 bg-amber-500/[0.05]'
                    : 'border-rose-500/35 bg-rose-500/[0.05]'
                }`}
              >
                {f.severity === 'ok' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                ) : f.severity === 'warning' ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {f.title}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {f.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive 10-Step Physical OPPO 5G CPE T2 Hardening Checklist */}
      <section className="surface-card space-y-4 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              بروتوكول إبطال كامل بيانات OPPO 5G CPE T2 المسربة ({completedCount}/
              {OPPO_LOCKDOWN_PROTOCOL.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              نفّذ كل خطوة داخل الراوتر واضغط عليها لتوثيق إنجازها — إنجاز الخطوات الـ 10 يُبطل فعلياً بيانات الملصق، زر RESET، الـ IMEI/SN، وجميع ثغرات الاتصال.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
            {(
              [
                { id: 'all', label: 'الكل (10)' },
                { id: 'critical', label: 'حرج جداً' },
                { id: 'high', label: 'تحصين متقدم' },
                { id: 'physical', label: 'RESET وIMEI' },
              ] as { id: 'all' | HardeningPriority; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPriorityFilter(tab.id)}
                className={`rounded-xl px-3 py-1.5 transition ${
                  priorityFilter === tab.id
                    ? 'bg-sky-500 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-600 dark:text-slate-300">
              تقدم التنفيذ الفعلي على راوتر OPPO 5G CPE T2
            </span>
            <span className="font-mono-num text-emerald-600 dark:text-emerald-400">
              {completedPct}%
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-l from-emerald-500 to-sky-500 transition-all duration-500"
              style={{ width: `${completedPct}%` }}
            />
          </div>
        </div>

        {/* Steps List */}
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {filteredSteps.map((step) => {
            const done = completedSet.has(step.id);
            const badgeStyle =
              step.priority === 'critical'
                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                : step.priority === 'physical'
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                : 'bg-sky-500/15 text-sky-700 dark:text-sky-300';
            const badgeLabel =
              step.priority === 'critical'
                ? 'أولوية قصوى'
                : step.priority === 'physical'
                ? 'فيزيائي / IMEI'
                : 'تحصين متقدم';

            return (
              <div
                key={step.id}
                className={`rounded-2xl border p-4 transition ${
                  done
                    ? 'border-emerald-500/40 bg-emerald-500/[0.05]'
                    : 'border-slate-200/90 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/45'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleHardeningStep(step.id)}
                      aria-label={`تحديد الخطوة ${step.order} كمنجزة`}
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border text-xs font-bold transition ${
                        done
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-slate-300 bg-white text-slate-600 hover:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {done ? <Check className="h-4 w-4" /> : step.order}
                    </button>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeStyle}`}
                        >
                          {badgeLabel}
                        </span>
                        <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                          {step.neutralizes}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                        {step.title}
                      </h3>
                    </div>
                  </div>
                </div>

                <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {step.whyItMatters}
                </p>

                <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px]">
                  <span className="rounded-md bg-sky-500/15 px-2 py-0.5 font-semibold text-sky-700 dark:text-sky-300">
                    {step.menuPathAr}
                  </span>
                  <span
                    className="font-mono-num rounded-md bg-slate-200/80 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    dir="ltr"
                  >
                    {step.menuPathEn}
                  </span>
                </div>

                <ol className="mt-2.5 list-inside list-decimal space-y-1 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                  {step.steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
