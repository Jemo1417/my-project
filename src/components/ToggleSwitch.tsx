import React from 'react';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  label?: string;
  size?: 'sm' | 'md';
  accent?: 'sky' | 'emerald' | 'amber' | 'rose';
}

const ACCENT_MAP = {
  sky: 'bg-sky-500',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
};

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  disabled = false,
  label,
  size = 'md',
  accent = 'emerald',
}) => {
  const trackCls = size === 'sm' ? 'h-5 w-9' : 'h-6 w-11';
  const thumbCls = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4.5 w-4.5';
  // RTL: unchecked at start (right), checked moves to end (left)
  const translateCls =
    size === 'sm'
      ? checked
        ? '-translate-x-[17px]'
        : '-translate-x-[3px]'
      : checked
      ? '-translate-x-[22px]'
      : '-translate-x-[3px]';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-sky-500/40 ${trackCls} ${
        checked ? ACCENT_MAP[accent] : 'bg-slate-300 dark:bg-slate-700'
      } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
    >
      <span
        className={`pointer-events-none inline-block rounded-full bg-white shadow-sm transition-transform duration-200 ${thumbCls} ${translateCls}`}
      />
    </button>
  );
};
