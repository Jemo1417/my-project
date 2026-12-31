import React, { useState } from 'react';
import {
  Clock,
  MoonStar,
  Plus,
  ShieldCheck,
  Sun,
  Trash2,
  Zap,
} from 'lucide-react';
import { ToggleSwitch } from '../components/ToggleSwitch.tsx';
import { useMadar } from '../context/MadarContext.tsx';
import { ARABIC_DAYS } from '../data/seedData.ts';
import type { SleepTarget } from '../types/network.ts';

export const SleepSchedulePage: React.FC = () => {
  const {
    state,
    sleepStatus,
    addSleepRule,
    updateSleepRule,
    deleteSleepRule,
    triggerSleepOverride,
    clearSleepOverride,
    requestProtectedAction,
  } = useMadar();

  const guardIfLocked = (reason: string, action: () => void) => {
    if (state.security.wifiControlLocked) {
      requestProtectedAction(reason, action);
    } else {
      action();
    }
  };

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [startTime, setStartTime] = useState('23:30');
  const [endTime, setEndTime] = useState('06:30');
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4]);
  const [target, setTarget] = useState<SleepTarget>('main');
  const [exemptTrusted, setExemptTrusted] = useState(true);

  const toggleDay = (dayVal: number) => {
    setDays((prev) =>
      prev.includes(dayVal) ? prev.filter((d) => d !== dayVal) : [...prev, dayVal].sort()
    );
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || days.length === 0) return;
    const rulePayload = {
      name: name.trim(),
      enabled: true,
      startTime,
      endTime,
      days,
      target,
      exemptTrusted,
    };
    guardIfLocked(`إضافة قاعدة نوم: ${rulePayload.name}`, () => {
      addSleepRule(rulePayload);
      setName('');
      setShowForm(false);
    });
  };

  const trustedDevices = state.devices.filter(
    (d) => !d.blocked && (d.trusted || d.category === 'camera_iot')
  );

  const targetLabel: Record<SleepTarget, string> = {
    all: 'الكل (الرئيسية + الضيوف)',
    main: 'الشبكة الرئيسية',
    guest: 'شبكة الضيوف فقط',
  };

  return (
    <div className="space-y-5 animate-enter">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            جدولة ساعات النوم والهدوء الرقمي
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            أوقف بث الواي فاي تلقائياً في أوقات محددة مع استثناء الأجهزة الموثوقة وكاميرات المراقبة.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-sky-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-sky-600"
        >
          <Plus className="h-4 w-4" />
          إضافة قاعدة جدولة
        </button>
      </div>

      {/* Status Banner */}
      <div
        className={`surface-card flex flex-wrap items-center justify-between gap-4 p-5 ${
          sleepStatus.isGlobalSleepActive
            ? 'border-amber-500/40 bg-amber-500/5'
            : sleepStatus.overrideActive
            ? 'border-emerald-500/40 bg-emerald-500/5'
            : ''
        }`}
      >
        <div className="flex items-center gap-3.5">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
              sleepStatus.isGlobalSleepActive
                ? 'bg-amber-500/15 text-amber-500'
                : 'bg-sky-500/15 text-sky-500'
            }`}
          >
            {sleepStatus.isGlobalSleepActive ? (
              <MoonStar className="h-6 w-6" />
            ) : (
              <Sun className="h-6 w-6" />
            )}
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {sleepStatus.overrideActive
                ? 'التجاوز اليدوي المؤقت نشط الآن'
                : sleepStatus.isGlobalSleepActive
                ? 'الشبكة في وضع ساعات النوم الآن'
                : 'الجدول التلقائي في وضع الاستعداد'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {sleepStatus.overrideActive && state.sleepOverrideUntilMs
                ? `سينتهي التجاوز في ${new Date(state.sleepOverrideUntilMs).toLocaleTimeString('ar-SA', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : `${trustedDevices.length} أجهزة موثوقة وكاميرات مراقبة محمية من الانقطاع عند تفعيل الاستثناء الذكي.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sleepStatus.overrideActive ? (
            <button
              type="button"
              onClick={() => guardIfLocked('إنهاء التجاوز اليدوي لساعات النوم', clearSleepOverride)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:bg-sky-500 dark:hover:bg-sky-600"
            >
              العودة للجدول التلقائي
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => guardIfLocked('تجاوز يدوي لساعات النوم (60 دقيقة)', () => triggerSleepOverride(60))}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
              >
                <Zap className="h-3.5 w-3.5" />
                تجاوز يدوي (ساعة واحدة)
              </button>
              <button
                type="button"
                onClick={() => guardIfLocked('تجاوز يدوي لساعات النوم (3 ساعات)', () => triggerSleepOverride(180))}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                3 ساعات
              </button>
            </>
          )}
        </div>
      </div>

      {/* Add Rule Form */}
      {showForm && (
        <form onSubmit={handleCreate} className="surface-card space-y-4 p-5 animate-enter">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            إنشاء قاعدة نوم جديدة
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                اسم القاعدة
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: إيقاف الإنترنت أيام الدراسة"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                وقت البداية
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="font-mono-num w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                وقت الانتهاء
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="font-mono-num w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                أيام التطبيق
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ARABIC_DAYS.map((day) => {
                  const selected = days.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleDay(day.value)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? 'bg-sky-500 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                الشبكة المستهدفة
              </label>
              <select
                value={target}
                onChange={(e) => setTarget(e.target.value as SleepTarget)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">الكل (الرئيسية + الضيوف)</option>
                <option value="main">الشبكة الرئيسية فقط</option>
                <option value="guest">شبكة الضيوف فقط</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-3">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                خيار الاستثناء الذكي
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                إبقاء الأجهزة الموثوقة وكاميرات المراقبة متصلة دون انقطاع أثناء ساعات النوم
              </div>
            </div>
            <ToggleSwitch
              checked={exemptTrusted}
              onChange={() => setExemptTrusted((v) => !v)}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="rounded-xl bg-sky-500 px-5 py-2 text-xs font-bold text-white hover:bg-sky-600"
            >
              حفظ القاعدة
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Rules List + Smart Exempted Devices */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="space-y-3 xl:col-span-2">
          {state.sleepRules.map((rule) => (
            <div key={rule.id} className="surface-card space-y-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                      rule.enabled
                        ? 'bg-sky-500/15 text-sky-500'
                        : 'bg-slate-100 text-slate-400 dark:bg-slate-800'
                    }`}
                  >
                    <Clock className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {rule.name}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono-num rounded-lg bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {rule.startTime} ← {rule.endTime}
                      </span>
                      <span className="rounded-lg bg-sky-500/10 px-2 py-0.5 text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                        {targetLabel[rule.target]}
                      </span>
                      {rule.exemptTrusted && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <ShieldCheck className="h-3 w-3" />
                          استثناء الموثوق والكاميرات
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <ToggleSwitch
                    checked={rule.enabled}
                    onChange={() =>
                      guardIfLocked(`تعديل حالة قاعدة النوم: ${rule.name}`, () =>
                        updateSleepRule(rule.id, { enabled: !rule.enabled })
                      )
                    }
                  />
                  <button
                    type="button"
                    onClick={() =>
                      guardIfLocked(`حذف قاعدة النوم: ${rule.name}`, () =>
                        deleteSleepRule(rule.id)
                      )
                    }
                    className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10"
                    aria-label="حذف القاعدة"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="flex flex-wrap gap-1.5">
                  {ARABIC_DAYS.map((day) => {
                    const on = rule.days.includes(day.value);
                    return (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() => {
                          const nextDays = on
                            ? rule.days.filter((d) => d !== day.value)
                            : [...rule.days, day.value].sort();
                          updateSleepRule(rule.id, { days: nextDays });
                        }}
                        className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                          on
                            ? 'bg-slate-900 text-white dark:bg-sky-500'
                            : 'bg-slate-100 text-slate-400 dark:bg-slate-800'
                        }`}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSleepRule(rule.id, { exemptTrusted: !rule.exemptTrusted })
                  }
                  className="text-[11px] font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  {rule.exemptTrusted ? 'إيقاف الاستثناء الذكي' : 'تفعيل الاستثناء الذكي'}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Exempted Devices Sidebar */}
        <div className="surface-card space-y-3 p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              الأجهزة المستثناة من النوم ({trustedDevices.length})
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            تبقى هذه الأجهزة والكاميرات متصلة دون انقطاع حتى أثناء ساعات النوم المجدولة.
          </p>
          <div className="space-y-2">
            {trustedDevices.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-slate-900 dark:text-white">
                    {d.name}
                  </div>
                  <div className="font-mono-num text-[10px] text-slate-500">{d.ip}</div>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {d.category === 'camera_iot' ? 'كاميرا/IoT' : 'موثوق'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
