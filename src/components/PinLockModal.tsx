import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, KeyRound, Lock, ShieldAlert, X } from 'lucide-react';
import { useMadar } from '../context/MadarContext.tsx';
import {
  MAX_PIN_ATTEMPTS,
  getRemainingLockoutSeconds,
  isLockedOut,
  normalizeDigits,
} from '../lib/pinGuard.ts';

export const PinLockModal: React.FC = () => {
  const { state, pinRequest, cancelPinRequest, submitPin } = useMadar();
  const [pinInput, setPinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState(0);

  useEffect(() => {
    if (!pinRequest) {
      setPinInput('');
      setErrorMsg(null);
      return;
    }
    const tick = () => {
      setRemainingSec(getRemainingLockoutSeconds(state.pinGuard, Date.now()));
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [pinRequest, state.pinGuard]);

  if (!pinRequest) return null;

  const locked = isLockedOut(state.pinGuard, Date.now()) || remainingSec > 0;
  const attemptsLeft = MAX_PIN_ATTEMPTS - state.pinGuard.failedAttempts;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (locked || !pinInput.trim()) return;
    const res = await submitPin(pinInput);
    if (res.success) {
      setPinInput('');
      setErrorMsg(null);
    } else if (res.lockedOut) {
      setPinInput('');
      setErrorMsg(
        `تم قفل الواجهة الأمنية بعد 3 محاولات خاطئة (${res.lockoutDurationSec} ثانية).`
      );
    } else {
      setPinInput('');
      setErrorMsg(`رمز غير صحيح! المحاولات المتبقية: ${res.remainingAttempts}`);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm no-print"
      dir="rtl"
      onClick={cancelPinRequest}
    >
      <div
        className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#0d1424] animate-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                locked
                  ? 'bg-rose-500/15 text-rose-500'
                  : 'bg-sky-500/15 text-sky-500'
              }`}
            >
              {locked ? <ShieldAlert className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {locked ? 'قفل مكافحة العبث نشط' : 'التحقق الأمني برمز PIN'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {pinRequest.reason}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={cancelPinRequest}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {locked ? (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-center">
            <AlertTriangle className="mx-auto mb-2 h-8 w-8 text-rose-500" />
            <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
              تم إغلاق التعديلات الحساسة مؤقتاً
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              سُجّلت المحاولات الخاطئة في السجل الأمني. يرجى الانتظار:
            </p>
            <div className="font-mono-num mt-3 inline-flex items-center rounded-xl bg-rose-500/15 px-4 py-2 text-2xl font-bold text-rose-600 dark:text-rose-400">
              {String(Math.floor(remainingSec / 60)).padStart(2, '0')}:{String(remainingSec % 60).padStart(2, '0')}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                أدخل رمز الحماية (4–6 أرقام)
              </label>
              <div className="relative">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  value={pinInput}
                  onChange={(e) => {
                    const v = normalizeDigits(e.target.value).replace(/\D/g, '');
                    setPinInput(v);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="••••"
                  className="font-mono-num w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-center text-2xl tracking-[0.45em] text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
                />
                <KeyRound className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>المحاولات المتبقية: {attemptsLeft} من {MAX_PIN_ATTEMPTS}</span>
                {state.pinGuard.isDefaultPin ? (
                  <span className="text-amber-600 dark:text-amber-400">
                    الرمز الافتراضي قبل التغيير: <strong className="font-mono-num">1234</strong> — يُنصح بتغييره فوراً
                  </span>
                ) : (
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    محمي بتشفير SHA-256 + Salt
                  </span>
                )}
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={pinInput.length < 4}
                className="flex-1 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                فتح وتنفيذ الإجراء
              </button>
              <button
                type="button"
                onClick={cancelPinRequest}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                إلغاء
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};
