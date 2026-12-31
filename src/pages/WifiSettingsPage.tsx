import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  MoonStar,
  Power,
  QrCode,
  RefreshCw,
  Router,
  Save,
  ShieldCheck,
  Smartphone,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { QrCodeBox } from '../components/QrCodeBox.tsx';
import { ToggleSwitch } from '../components/ToggleSwitch.tsx';
import { useMadar } from '../context/MadarContext.tsx';
import {
  buildWifiQrPayload,
  evaluatePasswordStrength,
  generateStrongPassword,
  isValidIpv4,
} from '../lib/security.ts';
import type { EncryptionType } from '../types/network.ts';

export const WifiSettingsPage: React.FC = () => {
  const {
    state,
    broadcastStatus,
    isRestartingNetwork,
    toggleWifiBroadcast,
    restartNetwork,
    updateWifiConfig,
    requestProtectedAction,
    notify,
  } = useMadar();

  const [ssid, setSsid] = useState(state.wifi.ssid);
  const [password, setPassword] = useState(state.wifi.password);
  const [gatewayIp, setGatewayIp] = useState(state.wifi.gatewayIp);
  const [hiddenSsid, setHiddenSsid] = useState(state.wifi.hiddenSsid);
  const [encryption, setEncryption] = useState<EncryptionType>(state.wifi.encryption);
  const [band24Enabled, setBand24Enabled] = useState(state.wifi.band24Enabled);
  const [band24Channel, setBand24Channel] = useState<number | 'auto'>(state.wifi.band24Channel);
  const [band5Enabled, setBand5Enabled] = useState(state.wifi.band5Enabled);
  const [band5Channel, setBand5Channel] = useState<number | 'auto'>(state.wifi.band5Channel);
  const [guestEnabled, setGuestEnabled] = useState(state.wifi.guestEnabled);
  const [guestSsid, setGuestSsid] = useState(state.wifi.guestSsid);
  const [guestPassword, setGuestPassword] = useState(state.wifi.guestPassword);
  const [guestSpeedLimitMbps, setGuestSpeedLimitMbps] = useState(state.wifi.guestSpeedLimitMbps);
  const [guestHidden, setGuestHidden] = useState(state.wifi.guestHidden);

  const [showPass, setShowPass] = useState(false);
  const [showGuestPass, setShowGuestPass] = useState(false);
  const [qrTarget, setQrTarget] = useState<'main' | 'guest'>('main');
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [guideOpen, setGuideOpen] = useState(true);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);
  const ipValid = isValidIpv4(gatewayIp);
  const gatewayWillChange = ipValid && gatewayIp.trim() !== state.wifi.gatewayIp;
  const displayGateway = ipValid ? gatewayIp.trim() : state.wifi.gatewayIp;
  const routerUrl = `http://${displayGateway}`;

  const qrPayload = useMemo(() => {
    if (qrTarget === 'guest') {
      return buildWifiQrPayload({
        ssid: guestSsid || 'Madar-Guest',
        password: guestPassword,
        hidden: guestHidden,
        encryption: 'WPA2/WPA3-Mixed',
      });
    }
    return buildWifiQrPayload({
      ssid: ssid || 'Madar-Home',
      password,
      hidden: hiddenSsid,
      encryption,
    });
  }, [qrTarget, ssid, password, hiddenSsid, encryption, guestSsid, guestPassword, guestHidden]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ssid.trim()) {
      notify('يرجى إدخال اسم الشبكة (SSID)', 'warning');
      return;
    }
    if (!ipValid) {
      notify('عنوان بوابة الراوتر (Gateway IP) غير صالح', 'warning');
      return;
    }
    if (password.length < 8) {
      notify('كلمة المرور يجب أن لا تقل عن 8 أحرف', 'warning');
      return;
    }

    requestProtectedAction('حفظ إعدادات الواي فاي وتغيير البوابة', () => {
      updateWifiConfig(
        {
          ssid: ssid.trim(),
          password,
          gatewayIp: gatewayIp.trim(),
          hiddenSsid,
          encryption,
          band24Enabled,
          band24Channel,
          band5Enabled,
          band5Channel,
          guestEnabled,
          guestSsid: guestSsid.trim() || 'Madar-Guest',
          guestPassword,
          guestSpeedLimitMbps,
          guestHidden,
        },
        true
      );
    });
  };

  const handleCopyPass = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      notify('تم نسخ كلمة المرور', 'success');
    } catch {
      notify('تعذّر النسخ', 'warning');
    }
  };

  const handleCopySettingsSummary = async () => {
    const summary = [
      'ملخص إعدادات شبكة «مدار» لتطبيقها في الراوتر:',
      `- بوابة الراوتر (Gateway IP): ${displayGateway}`,
      `- اسم الشبكة الرئيسية (SSID): ${ssid.trim() || state.wifi.ssid}`,
      `- كلمة المرور: ${password}`,
      `- نوع التشفير: ${encryption}`,
      `- إخفاء اسم الشبكة (Hide SSID): ${hiddenSsid ? 'مفعّل' : 'غير مفعّل'}`,
      `- شبكة الضيوف: ${
        guestEnabled
          ? `${guestSsid || 'Madar-Guest'} | كلمة المرور: ${guestPassword} | حد السرعة: ${guestSpeedLimitMbps} Mbps`
          : 'معطّلة'
      }`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      notify('تم نسخ ملخص الإعدادات — الصقها في صفحة الراوتر', 'success');
    } catch {
      notify('تعذّر النسخ', 'warning');
    }
  };

  const handleCopyQrString = async () => {
    try {
      await navigator.clipboard.writeText(qrPayload);
      setCopiedPayload(true);
      notify('تم نسخ صيغة QR للواي فاي', 'success');
      window.setTimeout(() => setCopiedPayload(false), 1800);
    } catch {
      notify('تعذّر النسخ', 'warning');
    }
  };

  const strengthColors = [
    'bg-slate-300',
    'bg-rose-500',
    'bg-amber-500',
    'bg-sky-500',
    'bg-emerald-500',
  ];

  return (
    <div className="space-y-5 animate-enter">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            إعدادات الواي فاي والشبكة المخفية
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            تحكم كامل في SSID، التشفير، نطاق Gateway IP، شبكة الضيوف، وتوليد رمز QR للشبكة المخفية.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
          <Lock className="h-3.5 w-3.5" />
          التعديل محمي برمز PIN
        </span>
      </div>

      {/* Instant Broadcast Control Card */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
              broadcastStatus === 'active'
                ? 'bg-emerald-500/15 text-emerald-500'
                : broadcastStatus === 'restarting'
                ? 'bg-sky-500/15 text-sky-500'
                : broadcastStatus === 'sleep'
                ? 'bg-amber-500/15 text-amber-500'
                : 'bg-rose-500/15 text-rose-500'
            }`}
          >
            {broadcastStatus === 'active' ? (
              <Wifi className="h-5 w-5" />
            ) : broadcastStatus === 'restarting' ? (
              <RefreshCw className="h-5 w-5 animate-spin" />
            ) : broadcastStatus === 'sleep' ? (
              <MoonStar className="h-5 w-5" />
            ) : (
              <WifiOff className="h-5 w-5" />
            )}
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              التحكم الفوري ببث الشبكة
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {broadcastStatus === 'active'
                ? 'البث نشط ومستقر (داخل لوحة مدار)'
                : broadcastStatus === 'restarting'
                ? 'جاري إعادة تشغيل الشبكة وتصفير مدة التشغيل...'
                : broadcastStatus === 'sleep'
                ? 'وضع النوم التلقائي نشط حالياً'
                : 'بث الواي فاي متوقف مؤقتاً'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isRestartingNetwork}
            onClick={() =>
              requestProtectedAction('تغيير حالة بث الواي فاي', toggleWifiBroadcast)
            }
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${
              state.wifi.broadcastPaused
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700'
            }`}
          >
            <Power className="h-4 w-4" />
            {state.wifi.broadcastPaused ? 'تشغيل الواي فاي' : 'إيقاف الواي فاي'}
          </button>

          <button
            type="button"
            disabled={isRestartingNetwork}
            onClick={() =>
              requestProtectedAction('إعادة تشغيل الشبكة والراوتر', restartNetwork)
            }
            className="inline-flex items-center gap-2 rounded-2xl border border-sky-500/40 bg-sky-500/10 px-4 py-2.5 text-xs font-bold text-sky-700 transition hover:bg-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:text-sky-300"
          >
            <RefreshCw className={`h-4 w-4 ${isRestartingNetwork ? 'animate-spin' : ''}`} />
            {isRestartingNetwork ? 'جاري إعادة التشغيل...' : 'إعادة تشغيل الشبكة'}
          </button>
        </div>
      </div>

      {/* Router Application Notice */}
      <div className="space-y-3 rounded-2xl border border-sky-500/30 bg-sky-500/5 p-4 text-xs text-slate-700 dark:bg-sky-500/10 dark:text-slate-200">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
          <p className="leading-relaxed">
            <strong className="text-slate-900 dark:text-white">تنبيه مهم:</strong>{' '}
            المتصفح يمنع تطبيقات الويب من التحكم المباشر بالراوتر الحقيقي حمايةً لأمانك، لذلك يحفظ تطبيق «مدار» الإعدادات محلياً على جهازك. بعد تعديل الإعدادات هنا، طبّق نفس القيم داخل لوحة إدارة الراوتر الحقيقي ({' '}
            <span className="font-mono-num font-semibold" dir="ltr">
              {displayGateway}
            </span>{' '}
            ).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={routerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-sky-600"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>
              فتح لوحة الراوتر (
              <span className="font-mono-num" dir="ltr">
                {displayGateway}
              </span>
              )
            </span>
          </a>

          <button
            type="button"
            onClick={handleCopySettingsSummary}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:bg-sky-50 dark:bg-slate-900/70 dark:text-white dark:hover:bg-slate-800"
          >
            <Copy className="h-3.5 w-3.5 text-sky-500" />
            نسخ ملخص الإعدادات
          </button>

          <button
            type="button"
            onClick={() => setGuideOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-500/10 dark:text-sky-300"
          >
            <span>كيف أطبّق هذه الإعدادات على الراوتر الحقيقي؟</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${guideOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {guideOpen && (
          <ol className="list-inside list-decimal space-y-1.5 rounded-xl border border-sky-500/20 bg-white/70 p-3 text-[11px] leading-relaxed text-slate-700 dark:bg-slate-950/40 dark:text-slate-200">
            <li>اتصل بشبكة الواي فاي الخاصة بالراوتر من جوالك.</li>
            <li>
              تأكد من عنوان بوابة الراوتر الحقيقي: على الآيفون افتح{' '}
              <strong>الإعدادات ← Wi-Fi ← أيقونة (i) بجانب شبكتك ← جهاز التوجيه (Router)</strong>{' '}
              (غالباً ينتهي بـ <span className="font-mono-num" dir="ltr">.1</span> مثل{' '}
              <span className="font-mono-num" dir="ltr">192.168.1.1</span> أو{' '}
              <span className="font-mono-num" dir="ltr">192.168.8.1</span> أو{' '}
              <span className="font-mono-num" dir="ltr">192.168.88.1</span>، أو راجع الملصق خلف الراوتر).
            </li>
            <li>
              اضغط زر <strong>فتح لوحة الراوتر</strong> أعلاه وسجّل الدخول ببيانات الإدارة الموجودة على الملصق خلف الراوتر.
            </li>
            <li>
              ادخل إعدادات <strong>Wi-Fi / WLAN</strong> وطابق الاسم وكلمة المرور ونوع التشفير ثم اضغط{' '}
              <strong>حفظ</strong>؛ ولإيقاف أو إعادة تشغيل الراوتر الحقيقي افتح قسم{' '}
              <strong>النظام (System / Reboot)</strong>.
            </li>
          </ol>
        )}
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Main Settings Column */}
        <div className="space-y-5 xl:col-span-2">
          {/* Primary Network Card */}
          <div className="surface-card space-y-5 p-5">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
              <Wifi className="h-5 w-5 text-sky-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                الشبكة المنزلية الرئيسية
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* SSID */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  اسم الشبكة (SSID)
                </label>
                <input
                  type="text"
                  value={ssid}
                  onChange={(e) => setSsid(e.target.value)}
                  className="font-mono-num w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
                  placeholder="Madar-Home-5G"
                />
              </div>

              {/* Gateway IP */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  عنوان بوابة الراوتر (Gateway IP)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={gatewayIp}
                    onChange={(e) => setGatewayIp(e.target.value)}
                    className={`font-mono-num w-full rounded-xl border bg-slate-50 px-3.5 py-2.5 pr-10 text-sm text-slate-900 outline-none focus:ring-2 dark:bg-slate-900/70 dark:text-white ${
                      ipValid
                        ? 'border-slate-200 focus:border-sky-500 focus:ring-sky-500/20 dark:border-slate-700'
                        : 'border-rose-500 focus:ring-rose-500/20'
                    }`}
                    placeholder="192.168.88.1"
                  />
                  <Router className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  {!ipValid ? (
                    <span className="text-rose-500">صيغة IP غير صحيحة</span>
                  ) : gatewayWillChange ? (
                    <span className="text-emerald-600 dark:text-emerald-400">
                      سيتم إعادة ترقيم IP لجميع الأجهزة تلقائياً!
                    </span>
                  ) : (
                    <span className="text-slate-500">
                      توصية أمنية: تغيير <span className="font-mono-num">192.168.1.1</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setGatewayIp('192.168.88.1')}
                    className="font-mono-num font-semibold text-sky-600 hover:underline dark:text-sky-400"
                  >
                    192.168.88.1
                  </button>
                </div>
              </div>
            </div>

            {/* Password with Strength Meter & Generator */}
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <KeyRound className="h-3.5 w-3.5 text-sky-500" />
                  كلمة مرور الواي فاي
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPassword(generateStrongPassword(18))}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-600 hover:bg-sky-500/20 dark:text-sky-400"
                  >
                    <RefreshCw className="h-3 w-3" />
                    توليد كلمة مرور قوية
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyPass(password)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  >
                    <Copy className="h-3 w-3" />
                    نسخ
                  </button>
                </div>
              </div>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="font-mono-num w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 pl-10 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label="إظهار أو إخفاء كلمة المرور"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="mt-2 space-y-1.5">
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={`h-1.5 rounded-full transition-colors ${
                        strength.score >= step
                          ? strengthColors[strength.score]
                          : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    قوة كلمة المرور: {strength.label}
                  </span>
                  <span className="font-mono-num text-slate-400">{password.length} حرف</span>
                </div>
              </div>
            </div>

            {/* Encryption & Hide SSID */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  نوع التشفير الأمني
                </label>
                <select
                  value={encryption}
                  onChange={(e) => setEncryption(e.target.value as EncryptionType)}
                  className="font-mono-num w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
                >
                  <option value="WPA3-Personal">WPA3-Personal (الأقوى)</option>
                  <option value="WPA2/WPA3-Mixed">WPA2/WPA3-Mixed (متوافق ومحصّن)</option>
                  <option value="WPA2-PSK">WPA2-PSK (أقدم)</option>
                </select>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/50">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                    <EyeOff className="h-3.5 w-3.5 text-sky-500" />
                    إخفاء الشبكة (Hide SSID)
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    يمنع ظهور الاسم في البحث العام
                  </div>
                </div>
                <ToggleSwitch
                  checked={hiddenSsid}
                  onChange={() => setHiddenSsid((v) => !v)}
                  label="إخفاء اسم الشبكة"
                />
              </div>
            </div>

            {/* Frequency Bands */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                <div className="mb-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                      2.4 GHz
                    </div>
                    <div className="text-[11px] text-slate-500">مدى تغطية أوسع (مناسب للكاميرات)</div>
                  </div>
                  <ToggleSwitch
                    size="sm"
                    checked={band24Enabled}
                    onChange={() => setBand24Enabled((v) => !v)}
                  />
                </div>
                <select
                  disabled={!band24Enabled}
                  value={band24Channel}
                  onChange={(e) =>
                    setBand24Channel(e.target.value === 'auto' ? 'auto' : Number(e.target.value))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="auto">القناة: تلقائي (Auto)</option>
                  <option value="1">القناة 1 (أقل تداخل)</option>
                  <option value="6">القناة 6 (أقل تداخل)</option>
                  <option value="11">القناة 11 (أقل تداخل)</option>
                </select>
              </div>

              <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                <div className="mb-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                      5 GHz
                    </div>
                    <div className="text-[11px] text-slate-500">سرعة فائقة (للبث والألعاب)</div>
                  </div>
                  <ToggleSwitch
                    size="sm"
                    checked={band5Enabled}
                    onChange={() => setBand5Enabled((v) => !v)}
                  />
                </div>
                <select
                  disabled={!band5Enabled}
                  value={band5Channel}
                  onChange={(e) =>
                    setBand5Channel(e.target.value === 'auto' ? 'auto' : Number(e.target.value))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="auto">القناة: تلقائي (Auto)</option>
                  <option value="36">القناة 36</option>
                  <option value="44">القناة 44</option>
                  <option value="149">القناة 149</option>
                  <option value="161">القناة 161</option>
                </select>
              </div>
            </div>
          </div>

          {/* Guest Network Card */}
          <div className="surface-card space-y-4 p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-emerald-500" />
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    شبكة الضيوف المستقلة (Guest Wi-Fi)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    معزولة تماماً عن أجهزتك الشخصية مع حد سرعة مخصص
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={guestEnabled}
                onChange={() => setGuestEnabled((v) => !v)}
                label="تفعيل شبكة الضيوف"
              />
            </div>

            {guestEnabled && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      اسم شبكة الضيوف
                    </label>
                    <input
                      type="text"
                      value={guestSsid}
                      onChange={(e) => setGuestSsid(e.target.value)}
                      className="font-mono-num w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900/70"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      كلمة مرور الضيوف
                    </label>
                    <div className="relative">
                      <input
                        type={showGuestPass ? 'text' : 'password'}
                        value={guestPassword}
                        onChange={(e) => setGuestPassword(e.target.value)}
                        className="font-mono-num w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 pl-10 text-sm dark:border-slate-700 dark:bg-slate-900/70"
                      />
                      <button
                        type="button"
                        onClick={() => setShowGuestPass((v) => !v)}
                        className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                      >
                        {showGuestPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-[200px] flex-1">
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        الحد الأقصى للسرعة (للضيوف)
                      </span>
                      <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                        {guestSpeedLimitMbps} Mbps
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={200}
                      step={5}
                      value={guestSpeedLimitMbps}
                      onChange={(e) => setGuestSpeedLimitMbps(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </div>
                  <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-900/50">
                    <span>إخفاء شبكة الضيوف</span>
                    <ToggleSwitch
                      size="sm"
                      checked={guestHidden}
                      onChange={() => setGuestHidden((v) => !v)}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-sky-500/20 transition hover:bg-sky-600 sm:w-auto"
          >
            <Save className="h-4 w-4" />
            حفظ وتطبيق الإعدادات (مع رمز PIN)
          </button>
        </div>

        {/* Right Column: Interactive QR + Hidden Network Guide */}
        <div className="space-y-5">
          {/* Interactive QR Card */}
          <div className="surface-card flex flex-col items-center p-5 text-center">
            <div className="mb-3 flex w-full items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <QrCode className="h-4 w-4 text-sky-500" />
                رمز QR للاتصال السريع
              </div>
              <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setQrTarget('main')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    qrTarget === 'main'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  الرئيسية
                </button>
                <button
                  type="button"
                  onClick={() => setQrTarget('guest')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    qrTarget === 'guest'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  الضيوف
                </button>
              </div>
            </div>

            <QrCodeBox value={qrPayload} size={184} className="my-2" />

            <div className="mt-3 w-full space-y-2">
              <div className="flex items-center justify-center gap-2">
                <span className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                  {qrTarget === 'main' ? ssid : guestSsid}
                </span>
                {(qrTarget === 'main' ? hiddenSsid : guestHidden) && (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                    مخفية (H:true)
                  </span>
                )}
              </div>
              <div className="font-mono-num break-all rounded-xl bg-slate-50 px-3 py-2 text-[10px] text-slate-500 dark:bg-slate-900/70 dark:text-slate-400">
                {qrPayload}
              </div>
              <button
                type="button"
                onClick={handleCopyQrString}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copiedPayload ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedPayload ? 'تم نسخ صيغة QR' : 'نسخ صيغة الاتصال القياسية'}
              </button>
            </div>
          </div>

          {/* Built-in Guide: How to Connect to a Hidden Network */}
          <div className="surface-card space-y-3 p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Smartphone className="h-4 w-4 text-emerald-500" />
              كيف تتصل الأجهزة الجديدة بالشبكة المخفية؟
            </h3>

            <div className="rounded-2xl bg-slate-50 p-3 text-xs dark:bg-slate-900/50">
              <div className="mb-1 font-bold text-slate-900 dark:text-white">
                1) على الآيفون (iOS):
              </div>
              <ol className="list-inside list-decimal space-y-1 text-slate-600 dark:text-slate-300">
                <li>افتح <strong>الإعدادات ← Wi-Fi ← أخرى (Other)</strong>.</li>
                <li>اكتب اسم الشبكة بدقة (<span className="font-mono-num font-semibold">{ssid}</span>).</li>
                <li>اختر نوع الحماية (<span className="font-mono-num">{encryption}</span>) وأدخل كلمة المرور.</li>
              </ol>
            </div>

            <div className="rounded-2xl bg-slate-50 p-3 text-xs dark:bg-slate-900/50">
              <div className="mb-1 font-bold text-slate-900 dark:text-white">
                2) على الأندرويد (Android):
              </div>
              <ol className="list-inside list-decimal space-y-1 text-slate-600 dark:text-slate-300">
                <li>افتح <strong>إعدادات Wi-Fi ← إضافة شبكة</strong>.</li>
                <li>أدخل الاسم وكلمة المرور ونوع التشفير، وفعّل خيار <strong>«شبكة مخفية»</strong>.</li>
              </ol>
            </div>

            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs text-slate-700 dark:text-slate-200">
              <div className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                3) الطريقة الأسرع: مسح رمز QR أعلاه
              </div>
              <p className="mt-1 leading-relaxed text-[11px] text-slate-600 dark:text-slate-300">
                يدعم الرمز وسم <span className="font-mono-num">H:true</span> للانضمام المباشر حتى عندما تكون الشبكة مخفية بالكامل!
              </p>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-amber-600 dark:text-amber-400">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>تأكد من مطابقة الأحرف الكبيرة والصغيرة عند الإدخال اليدوي.</span>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
