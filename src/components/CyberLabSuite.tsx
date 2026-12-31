import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  Globe,
  KeyRound,
  Link2,
  Loader2,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import { useMadar } from '../context/MadarContext.tsx';
import {
  analyzePasswordSecurity,
  analyzeUrlThreat,
  checkPasswordBreachHibp,
  inspectDomainDnsSecurity,
  scanWebRtcLeak,
  type DnsSecurityReport,
  type HibpCheckResult,
  type WebRtcLeakResult,
} from '../lib/cyberLab.ts';

type LabTab = 'webrtc' | 'dns' | 'phishing' | 'password';

const DNS_PRESETS = ['cloudflare.com', 'google.com', 'github.com'];

const PHISHING_SAMPLES = [
  { label: 'رسمي (آمن)', url: 'https://www.absher.sa' },
  { label: 'انتحال Punycode', url: 'https://xn--80ak6aa92e.com/login' },
  { label: 'خدعة الرمز @', url: 'https://absher.sa@evil-login.xyz/auth' },
  { label: 'تشبّه نفاذ', url: 'http://nafath-verify-login.top/update' },
];

export const CyberLabSuite: React.FC = () => {
  const { state, notify } = useMadar();
  const [activeTab, setActiveTab] = useState<LabTab>('webrtc');

  // 1) WebRTC state
  const [webrtcLoading, setWebrtcLoading] = useState(false);
  const [webrtcResult, setWebrtcResult] = useState<WebRtcLeakResult | null>(null);

  // 2) DNS / DNSSEC state
  const [domainInput, setDomainInput] = useState('cloudflare.com');
  const [dnsLoading, setDnsLoading] = useState(false);
  const [dnsError, setDnsError] = useState<string | null>(null);
  const [dnsReport, setDnsReport] = useState<DnsSecurityReport | null>(null);

  // 3) Phishing analyzer state
  const [urlInput, setUrlInput] = useState('https://absher.sa@evil-login.xyz/auth');
  const urlAnalysis = useMemo(() => analyzeUrlThreat(urlInput), [urlInput]);

  // 4) Password entropy & HIBP k-Anonymity state
  const [pwdInput, setPwdInput] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [hibpLoading, setHibpLoading] = useState(false);
  const [hibpError, setHibpError] = useState<string | null>(null);
  const [hibpResult, setHibpResult] = useState<HibpCheckResult | null>(null);
  const entropy = useMemo(() => analyzePasswordSecurity(pwdInput), [pwdInput]);

  const handleRunWebRtc = async () => {
    setWebrtcLoading(true);
    try {
      const res = await scanWebRtcLeak(2800);
      setWebrtcResult(res);
      notify(
        res.verdict === 'private_leak'
          ? 'تنبيه: رُصد تسريب IP داخلي عبر WebRTC'
          : 'فحص WebRTC مكتمل: اتصالك محمي',
        res.verdict === 'private_leak' ? 'warning' : 'success'
      );
    } finally {
      setWebrtcLoading(false);
    }
  };

  const handleInspectDns = async (overrideDomain?: string) => {
    const target = overrideDomain ?? domainInput;
    if (overrideDomain) setDomainInput(overrideDomain);
    setDnsLoading(true);
    setDnsError(null);
    try {
      const report = await inspectDomainDnsSecurity(target);
      setDnsReport(report);
      notify(`اكتمل فحص DNSSEC لـ ${report.domain} — التقييم: ${report.grade}`, 'success');
    } catch (err) {
      setDnsError(
        err instanceof Error ? err.message : 'تعذّر الاتصال بخادم Cloudflare DoH.'
      );
    } finally {
      setDnsLoading(false);
    }
  };

  const handleCheckHibp = async (overridePassword?: string) => {
    const target = overridePassword ?? pwdInput;
    if (!target) {
      notify('أدخل كلمة مرور أولاً لفحصها', 'warning');
      return;
    }
    if (overridePassword) setPwdInput(overridePassword);
    setHibpLoading(true);
    setHibpError(null);
    setHibpResult(null);
    try {
      const res = await checkPasswordBreachHibp(target);
      setHibpResult(res);
      notify(
        res.breached
          ? `تحذير! ظهرت كلمة المرور في ${res.count.toLocaleString('en-US')} تسريب`
          : 'ممتاز! لم تظهر كلمة المرور في قواعد التسريب العالمية',
        res.breached ? 'critical' : 'success'
      );
    } catch {
      setHibpError('تعذّر الوصول لخدمة HIBP (تحقق من اتصالك بالإنترنت).');
    } finally {
      setHibpLoading(false);
    }
  };

  const gradeBadgeClass = (grade: DnsSecurityReport['grade']) => {
    if (grade === 'A+' || grade === 'A') {
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    }
    if (grade === 'B' || grade === 'C') {
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    }
    return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
  };

  return (
    <section className="surface-card overflow-hidden p-5">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-emerald-500 text-white shadow-lg shadow-sky-500/20">
            <FlaskConical className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                مختبر الأمن السيبراني الحي (Live Defense Lab)
              </h2>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                فحص حقيقي 100% من المتصفح
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              أدوات دفاعية حقيقية تعمل عبر WebRTC وCloudflare DoH/DNSSEC وتحليل Homograph وHIBP k-Anonymity دون إرسال كلمات مرورك أبداً.
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-4 flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {(
          [
            { id: 'webrtc', label: 'فحص تسريب WebRTC', icon: Radar },
            { id: 'dns', label: 'فحص DNSSEC وDoH', icon: Globe },
            { id: 'phishing', label: 'كاشف التصيّد والروابط', icon: Link2 },
            { id: 'password', label: 'تدقيق كلمات المرور (HIBP)', icon: KeyRound },
          ] as { id: LabTab; label: string; icon: React.FC<{ className?: string }> }[]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: WebRTC Leak Scanner */}
      {activeTab === 'webrtc' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="max-w-xl">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                كشف تسريب عنوان IP الحقيقي عبر WebRTC / STUN
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                ينشئ الفحص اتصال <span className="font-mono-num">RTCPeerConnection</span> حقيقياً لقراءة مرشحات ICE ومعرفة ما إذا كان متصفحك يكشف عنوانك الداخلي أو يستخدم mDNS لحمايته.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunWebRtc}
              disabled={webrtcLoading}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-sky-600 disabled:opacity-60"
            >
              {webrtcLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Radar className="h-4 w-4" />
              )}
              <span>{webrtcLoading ? 'جاري فحص ICE...' : 'تشغيل الفحص الحي'}</span>
            </button>
          </div>

          {webrtcResult && (
            <div
              className={`space-y-3 rounded-2xl border p-4 ${
                webrtcResult.verdict === 'private_leak'
                  ? 'border-amber-500/40 bg-amber-500/10'
                  : 'border-emerald-500/35 bg-emerald-500/10'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                {webrtcResult.verdict === 'private_leak' ? (
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                ) : (
                  <ShieldCheck className="h-5 w-5 text-emerald-500" />
                )}
                <span>{webrtcResult.summary}</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-white/80 p-3 text-xs dark:bg-slate-950/50">
                  <div className="text-[11px] text-slate-500">عناوين IP الداخلية المكشوفة</div>
                  <div className="font-mono-num mt-1 font-bold text-slate-900 dark:text-white" dir="ltr">
                    {webrtcResult.privateIps.length > 0
                      ? webrtcResult.privateIps.join(', ')
                      : 'لا يوجد (محمي)'}
                  </div>
                </div>
                <div className="rounded-xl bg-white/80 p-3 text-xs dark:bg-slate-950/50">
                  <div className="text-[11px] text-slate-500">عناوين IP العامة المرصودة</div>
                  <div className="font-mono-num mt-1 font-bold text-slate-900 dark:text-white" dir="ltr">
                    {webrtcResult.publicIps.length > 0
                      ? webrtcResult.publicIps.join(', ')
                      : 'غير مكشوف'}
                  </div>
                </div>
                <div className="rounded-xl bg-white/80 p-3 text-xs dark:bg-slate-950/50">
                  <div className="text-[11px] text-slate-500">مرشحات mDNS المشوّشة (.local)</div>
                  <div className="font-mono-num mt-1 font-bold text-emerald-600 dark:text-emerald-400">
                    {webrtcResult.mdnsCount}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Live DNS-over-HTTPS (DoH) & DNSSEC Inspector */}
      {activeTab === 'dns' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              dir="ltr"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="cloudflare.com"
              className="font-mono-num flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={() => handleInspectDns()}
              disabled={dnsLoading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-sky-600 disabled:opacity-60"
            >
              {dnsLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Globe className="h-4 w-4" />
              )}
              <span>فحص DNSSEC &amp; DoH</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-slate-500">اختبارات سريعة:</span>
            {DNS_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleInspectDns(preset)}
                className="font-mono-num rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 hover:bg-sky-500/15 hover:text-sky-600 dark:bg-slate-800 dark:text-slate-300"
              >
                {preset}
              </button>
            ))}
          </div>

          {dnsError && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs font-medium text-rose-600 dark:text-rose-400">
              {dnsError}
            </div>
          )}

          {dnsReport && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3 dark:border-slate-800">
                <div>
                  <div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white" dir="ltr">
                    {dnsReport.domain}
                  </div>
                  <div className="text-xs text-slate-500">
                    نتيجة الفحص عبر Cloudflare DoH (JSON API)
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono-num rounded-2xl border px-4 py-1.5 text-lg font-black ${gradeBadgeClass(
                      dnsReport.grade
                    )}`}
                  >
                    {dnsReport.grade}
                  </span>
                  <span className="font-mono-num text-xs font-bold text-slate-600 dark:text-slate-300">
                    {dnsReport.score}/100
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl bg-white p-3 text-xs dark:bg-slate-950/60">
                  <div className="text-[11px] text-slate-500">DNSSEC (AD)</div>
                  <div
                    className={`mt-1 font-bold ${
                      dnsReport.dnssecValid
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-500'
                    }`}
                  >
                    {dnsReport.dnssecValid ? 'مفعّل ✓' : 'غير مفعّل'}
                  </div>
                </div>
                <div className="rounded-xl bg-white p-3 text-xs dark:bg-slate-950/60">
                  <div className="text-[11px] text-slate-500">SPF</div>
                  <div
                    className={`mt-1 font-bold ${
                      dnsReport.spfRecord
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-500'
                    }`}
                  >
                    {dnsReport.spfRecord ? 'موجود ✓' : 'مفقود'}
                  </div>
                </div>
                <div className="rounded-xl bg-white p-3 text-xs dark:bg-slate-950/60">
                  <div className="text-[11px] text-slate-500">DMARC</div>
                  <div
                    className={`mt-1 font-bold ${
                      dnsReport.dmarcRecord
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-500'
                    }`}
                  >
                    {dnsReport.dmarcRecord
                      ? `p=${dnsReport.dmarcPolicy ?? 'none'}`
                      : 'مفقود'}
                  </div>
                </div>
                <div className="rounded-xl bg-white p-3 text-xs dark:bg-slate-950/60">
                  <div className="text-[11px] text-slate-500">CAA (SSL)</div>
                  <div
                    className={`mt-1 font-bold ${
                      dnsReport.caaRecords.length > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-500'
                    }`}
                  >
                    {dnsReport.caaRecords.length > 0
                      ? `${dnsReport.caaRecords.length} سجل ✓`
                      : 'غير موجود'}
                  </div>
                </div>
              </div>

              {(dnsReport.ipv4.length > 0 || dnsReport.ipv6.length > 0) && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-xl bg-white p-3 text-[11px] dark:bg-slate-950/60">
                    <span className="text-slate-500">سجلات A (IPv4): </span>
                    <span className="font-mono-num break-all font-semibold text-slate-800 dark:text-slate-200" dir="ltr">
                      {dnsReport.ipv4.slice(0, 3).join(', ') || '—'}
                    </span>
                  </div>
                  <div className="rounded-xl bg-white p-3 text-[11px] dark:bg-slate-950/60">
                    <span className="text-slate-500">سجلات AAAA (IPv6): </span>
                    <span className="font-mono-num break-all font-semibold text-slate-800 dark:text-slate-200" dir="ltr">
                      {dnsReport.ipv6.slice(0, 2).join(', ') || '—'}
                    </span>
                  </div>
                </div>
              )}

              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {dnsReport.findings.map((finding, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-500" />
                    <span>{finding}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Phishing, Homograph & Punycode Analyzer */}
      {activeTab === 'phishing' && (
        <div className="space-y-4">
          <div className="space-y-2.5">
            <input
              type="text"
              dir="ltr"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com"
              className="font-mono-num w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-500">عيّنات تجربة فورية:</span>
              {PHISHING_SAMPLES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => setUrlInput(sample.url)}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 hover:bg-sky-500/15 hover:text-sky-600 dark:bg-slate-800 dark:text-slate-300"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <div
            className={`space-y-3 rounded-2xl border p-4 ${
              urlAnalysis.level === 'dangerous'
                ? 'border-rose-500/40 bg-rose-500/10'
                : urlAnalysis.level === 'suspicious'
                ? 'border-amber-500/40 bg-amber-500/10'
                : 'border-emerald-500/35 bg-emerald-500/10'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {urlAnalysis.level === 'dangerous' ? (
                  <ShieldAlert className="h-5 w-5 text-rose-500" />
                ) : urlAnalysis.level === 'suspicious' ? (
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                ) : (
                  <ShieldCheck className="h-5 w-5 text-emerald-500" />
                )}
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {urlAnalysis.level === 'dangerous'
                      ? 'خطر مرتفع — يُرجّح أنه رابط تصيّد أو انتحال!'
                      : urlAnalysis.level === 'suspicious'
                      ? 'مشبوه — تحقّق من الرابط قبل الفتح'
                      : 'منخفض المخاطر (لا مؤشرات تصيّد واضحة)'}
                  </div>
                  {urlAnalysis.host && (
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">
                      النطاق الفعلي المستهدف:{' '}
                      <strong className="font-mono-num" dir="ltr">
                        {urlAnalysis.host}
                      </strong>
                    </div>
                  )}
                </div>
              </div>
              <span className="font-mono-num rounded-xl bg-white/85 px-3 py-1 text-base font-black text-slate-900 dark:bg-slate-950/60 dark:text-white">
                {urlAnalysis.score}/100
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-white/60 dark:bg-slate-900/60">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  urlAnalysis.level === 'dangerous'
                    ? 'bg-rose-500'
                    : urlAnalysis.level === 'suspicious'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
                }`}
                style={{ width: `${urlAnalysis.score}%` }}
              />
            </div>

            <div className="space-y-2">
              {urlAnalysis.indicators.map((ind, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-white/80 p-3 text-xs dark:bg-slate-950/50"
                >
                  <div
                    className={`font-bold ${
                      ind.severity === 'high'
                        ? 'text-rose-600 dark:text-rose-400'
                        : ind.severity === 'medium'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {ind.title}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                    {ind.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Password Entropy & HIBP k-Anonymity Audit */}
      {activeTab === 'password' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <input
                type={showPwd ? 'text' : 'password'}
                value={pwdInput}
                onChange={(e) => {
                  setPwdInput(e.target.value);
                  setHibpResult(null);
                  setHibpError(null);
                }}
                placeholder="أدخل كلمة مرور لتحليل الإنتروبيا وفحص التسريبات..."
                className="font-mono-num w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 pl-10 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="إظهار أو إخفاء كلمة المرور"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleCheckHibp()}
              disabled={hibpLoading || !pwdInput}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-sky-600 disabled:opacity-50"
            >
              {hibpLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              <span>فحص التسريب (HIBP)</span>
            </button>

            <button
              type="button"
              onClick={() => handleCheckHibp(state.wifi.password)}
              disabled={hibpLoading}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
            >
              <Wifi className="h-3.5 w-3.5" />
              <span>فحص كلمة الواي فاي الحالية</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="text-[11px] text-slate-500">الإنتروبيا الفعّالة</div>
              <div className="font-mono-num mt-1 text-lg font-bold text-sky-600 dark:text-sky-400">
                {entropy.effectiveBits} bit
              </div>
              <div className="text-[10px] text-slate-500">{entropy.label}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="text-[11px] text-slate-500">زمن الكسر (GPU)</div>
              <div className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                {entropy.crackTimeLabel}
              </div>
              <div className="text-[10px] text-slate-500">عند 10 مليار تخمين/ث</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="text-[11px] text-slate-500">حجم مجموعة الرموز</div>
              <div className="font-mono-num mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {entropy.poolSize}
              </div>
              <div className="text-[10px] text-slate-500">الطول: {entropy.length} حرف</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="text-[11px] text-slate-500">خصوصية الفحص</div>
              <div className="mt-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                k-Anonymity (SHA-1)
              </div>
              <div className="text-[10px] text-slate-500">نرسل 5 أحرف فقط!</div>
            </div>
          </div>

          {hibpError && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              {hibpError}
            </div>
          )}

          {hibpResult && (
            <div
              className={`rounded-2xl border p-4 text-xs ${
                hibpResult.breached
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                {hibpResult.breached ? (
                  <ShieldAlert className="h-5 w-5 text-rose-500" />
                ) : (
                  <ShieldCheck className="h-5 w-5 text-emerald-500" />
                )}
                <span>
                  {hibpResult.breached
                    ? `خطر! ظهرت كلمة المرور هذه في ${hibpResult.count.toLocaleString('en-US')} تسريب عالمي — غيّرها فوراً!`
                    : 'سليمة! لم تظهر في أي تسريب معروف ضمن قاعدة HaveIBeenPwned.'}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] opacity-90">
                تم الفحص بأمان تام عبر إرسال أول 5 أحرف فقط من SHA-1:{' '}
                <strong className="font-mono-num" dir="ltr">
                  {hibpResult.prefix}•••••••••••••••••••••••••••••••••••
                </strong>{' '}
                ومقارنة البقية محلياً داخل جهازك.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
