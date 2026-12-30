import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  ArrowLeft,
  Laptop,
  MoonStar,
  Search,
  Shield,
  X,
} from 'lucide-react';
import { useMadar } from '../context/MadarContext.tsx';
import { smartSearch } from '../lib/search.ts';

export const SmartSearchModal: React.FC = () => {
  const { state, readiness, searchOpen, setSearchOpen, setActiveTab } = useMadar();
  const [query, setQuery] = useState('');

  const results = useMemo(
    () => smartSearch(query, state, readiness.controls),
    [query, state, readiness.controls]
  );

  if (!searchOpen) return null;

  const iconFor = (type: string) => {
    switch (type) {
      case 'device':
        return <Laptop className="h-4 w-4 text-sky-500" />;
      case 'control':
        return <Shield className="h-4 w-4 text-emerald-500" />;
      case 'sleep':
        return <MoonStar className="h-4 w-4 text-amber-500" />;
      default:
        return <Activity className="h-4 w-4 text-rose-500" />;
    }
  };

  const quickSuggestions = ['192.168', 'WPA3', 'كاميرا', 'النوم', 'PIN', 'MAC'];

  return createPortal(
    <div
      className="fixed inset-0 z-[98] flex items-start justify-center bg-slate-950/70 p-4 pt-[10vh] backdrop-blur-sm no-print"
      dir="rtl"
      onClick={() => setSearchOpen(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0d1424] animate-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <Search className="h-5 w-5 shrink-0 text-sky-500" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن جهاز، عنوان IP أو MAC، ضابط أمني، قاعدة نوم، أو حدث..."
            className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded-lg px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              مسح
            </button>
          )}
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-3">
          {!query.trim() ? (
            <div className="p-4 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                جرّب البحث السريع باستخدام أحد الوسوم التالية:
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {quickSuggestions.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setQuery(tag)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 transition hover:border-sky-400 hover:text-sky-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              لا توجد نتائج مطابقة لـ «{query}»
            </div>
          ) : (
            <div className="space-y-1">
              {results.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.tab);
                    setSearchOpen(false);
                    setQuery('');
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-right transition hover:bg-slate-100 dark:hover:bg-slate-800/80"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
                      {iconFor(item.type)}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </div>
                      <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-700/70 dark:text-slate-200">
                      {item.badge}
                    </span>
                    <ArrowLeft className="h-4 w-4 text-slate-400" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
