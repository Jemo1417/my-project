import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Ban,
  Camera,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Gamepad2,
  Laptop,
  MoonStar,
  Plus,
  Router,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  Tv,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { ToggleSwitch } from '../components/ToggleSwitch.tsx';
import { useMadar } from '../context/MadarContext.tsx';
import { ARABIC_DAYS, CATEGORY_META } from '../data/seedData.ts';
import { normalizeRouterUrl } from '../lib/routerControl.ts';
import type { DeviceCategory, NetworkDevice } from '../types/network.ts';

type FilterType = 'all' | 'connected' | 'blocked' | 'priority';

function CategoryIcon({ category, className }: { category: DeviceCategory; className?: string }) {
  switch (category) {
    case 'phone':
      return <Smartphone className={className} />;
    case 'laptop':
      return <Laptop className={className} />;
    case 'tv':
      return <Tv className={className} />;
    case 'gaming':
      return <Gamepad2 className={className} />;
    case 'camera_iot':
      return <Camera className={className} />;
  }
}

export const DevicesPage: React.FC = () => {
  const {
    state,
    isRestartingNetwork,
    updateDevice,
    toggleBlockDevice,
    deleteDevice,
    addDevice,
    requestProtectedAction,
    notify,
  } = useMadar();

  const wifiDown = state.wifi.broadcastPaused || isRestartingNetwork;
  const routerAccess = normalizeRouterUrl(state.routerProfile.adminIp);

  const handleCopyMac = async (mac: string, deviceName: string) => {
    try {
      await navigator.clipboard.writeText(mac);
      notify(
        `تم نسخ عنوان MAC لـ ${deviceName}`,
        'success',
        `الصقه في قائمة حظر MAC داخل لوحة ${state.routerProfile.model} (${routerAccess.host}).`
      );
    } catch {
      notify('تعذّر نسخ عنوان MAC', 'warning');
    }
  };

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [editingDevice, setEditingDevice] = useState<NetworkDevice | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Add device state
  const [newName, setNewName] = useState('');
  const [newMfr, setNewMfr] = useState('');
  const [newCategory, setNewCategory] = useState<DeviceCategory>('phone');
  const [newMac, setNewMac] = useState('A0:B1:C2:D3:E4:F5');
  const [newBand, setNewBand] = useState<'2.4GHz' | '5GHz' | 'LAN'>('5GHz');
  const [newNet, setNewNet] = useState<'main' | 'guest'>('main');
  const [newTrusted, setNewTrusted] = useState(false);
  const [newQos, setNewQos] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.devices.filter((d) => {
      if (filter === 'connected' && (!d.connected || d.blocked)) return false;
      if (filter === 'blocked' && !d.blocked) return false;
      if (filter === 'priority' && !d.qosPriority) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.manufacturer.toLowerCase().includes(q) ||
        d.ip.toLowerCase().includes(q) ||
        d.mac.toLowerCase().includes(q)
      );
    });
  }, [state.devices, query, filter]);

  const counts = useMemo(
    () => ({
      all: state.devices.length,
      connected: state.devices.filter((d) => d.connected && !d.blocked).length,
      blocked: state.devices.filter((d) => d.blocked).length,
      priority: state.devices.filter((d) => d.qosPriority).length,
    }),
    [state.devices]
  );

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newMac.trim()) return;
    const payload = {
      name: newName,
      manufacturer: newMfr,
      category: newCategory,
      mac: newMac,
      band: newBand,
      networkType: newNet,
      trusted: newTrusted,
      qosPriority: newQos,
    };
    const commitAdd = () => {
      addDevice(payload);
      setNewName('');
      setNewMfr('');
      setShowAddModal(false);
    };
    if (state.security.wifiControlLocked) {
      requestProtectedAction(`إضافة جهاز جديد (${payload.name})`, commitAdd);
    } else {
      commitAdd();
    }
  };

  return (
    <div className="space-y-5 animate-enter">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            الأجهزة المتصلة والتحكم بها
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            تحكم فردي بكل جهاز: الحظر، حدود السرعة، أولوية QoS، الاستثناء من النوم، والجدولة الشخصية.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-sky-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-sky-600"
        >
          <Plus className="h-4 w-4" />
          إضافة جهاز جديد
        </button>
      </div>

      {/* OPPO Real Device Block Helper Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/5 px-4 py-3 text-xs dark:bg-sky-500/10">
        <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-200">
          <Router className="h-4 w-4 shrink-0 text-sky-500" />
          <span>
            لحظر أي جهاز فعلياً على راوتر <strong>{state.routerProfile.model}</strong>، انسخ عنوان MAC الخاص به أو افتح قسم الأجهزة داخل لوحة الراوتر مباشرة.
          </span>
        </div>
        <a
          href={routerAccess.baseUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-sky-600"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>
            فتح لوحة OPPO (<span className="font-mono-num" dir="ltr">{routerAccess.host}</span>)
          </span>
        </a>
      </div>

      {/* Filter & Search Bar */}
      <div className="surface-card flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `الكل (${counts.all})` },
              { id: 'connected', label: `متصل (${counts.connected})` },
              { id: 'blocked', label: `محظور (${counts.blocked})` },
              { id: 'priority', label: `أولوية QoS (${counts.priority})` },
            ] as { id: FilterType; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filter === tab.id
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث بالاسم أو IP أو MAC..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-9 pl-3 text-xs outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
      </div>

      {/* Device Cards Grid */}
      {filtered.length === 0 ? (
        <div className="surface-card py-12 text-center text-sm text-slate-500">
          لا توجد أجهزة مطابقة للتصفية الحالية.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((device) => {
            const cat = CATEGORY_META[device.category];
            const signalPct = Math.min(100, Math.max(15, Math.round((device.signalDbm + 95) * 1.7)));
            const pausedWifiDevice = !device.blocked && wifiDown && device.band !== 'LAN';
            return (
              <div
                key={device.id}
                className={`surface-card flex flex-col gap-4 p-4 transition ${
                  device.blocked ? 'border-rose-500/35 bg-rose-500/[0.02]' : ''
                }`}
              >
                {/* Top row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                      style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
                    >
                      <CategoryIcon category={device.category} className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                          {device.name}
                        </h3>
                        {device.trusted && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                            <ShieldCheck className="h-2.5 w-2.5" /> موثوق
                          </span>
                        )}
                        {device.qosPriority && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                            <Zap className="h-2.5 w-2.5" /> QoS
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {device.manufacturer} • {cat.label} •{' '}
                        {device.networkType === 'guest' ? 'شبكة الضيوف' : 'الشبكة الرئيسية'}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      device.blocked
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        : pausedWifiDevice
                        ? isRestartingNetwork
                          ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                          : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : device.connected
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {device.blocked
                      ? 'محظور'
                      : pausedWifiDevice
                      ? isRestartingNetwork
                        ? 'إعادة تشغيل...'
                        : 'البث متوقف'
                      : device.connected
                      ? 'متصل'
                      : 'غير متصل'}
                  </span>
                </div>

                {/* Tech Metadata */}
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-50 p-3 text-[11px] sm:grid-cols-4 dark:bg-slate-900/60">
                  <div>
                    <div className="text-slate-400">عنوان IP</div>
                    <div className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {device.ip}
                    </div>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <div className="text-slate-400">MAC</div>
                    <div className="font-mono-num truncate font-semibold text-slate-800 dark:text-slate-200">
                      {device.mac}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">النطاق / الإشارة</div>
                    <div className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                      <Wifi className="h-3 w-3 text-sky-500" />
                      <span className="font-mono-num">{device.band}</span>
                      <span className="font-mono-num text-[10px] text-slate-400">({signalPct}%)</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">السرعة اللحظية</div>
                    <div className="font-mono-num font-semibold text-sky-600 dark:text-sky-400">
                      ↓{(pausedWifiDevice ? 0 : device.downloadMbps).toFixed(1)} ↑{(pausedWifiDevice ? 0 : device.uploadMbps).toFixed(1)}
                    </div>
                  </div>
                </div>

                {/* Quick Feature Tags */}
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-lg bg-slate-100 px-2 py-1 font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    حد السرعة:{' '}
                    <strong className="font-mono-num">
                      {device.speedLimitMbps === null ? 'مفتوح' : `${device.speedLimitMbps} Mbps`}
                    </strong>
                  </span>
                  {device.personalSleep.enabled && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/10 px-2 py-1 font-medium text-amber-700 dark:text-amber-300">
                      <MoonStar className="h-3 w-3" />
                      نوم: <span className="font-mono-num">{device.personalSleep.startTime}–{device.personalSleep.endTime}</span>
                    </span>
                  )}
                </div>

                {/* Control Buttons */}
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() =>
                      requestProtectedAction(
                        device.blocked
                          ? `فك حظر الجهاز ${device.name}`
                          : `حظر الجهاز ${device.name}`,
                        () => toggleBlockDevice(device.id)
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      device.blocked
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 dark:text-rose-400'
                    }`}
                  >
                    {device.blocked ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> فك الحظر
                      </>
                    ) : (
                      <>
                        <Ban className="h-3.5 w-3.5" /> حظر
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyMac(device.mac, device.name)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    title="نسخ عنوان MAC للصقه في راوتر OPPO"
                  >
                    <Copy className="h-3 w-3 text-sky-500" />
                    MAC
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingDevice(device)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-sky-500" />
                    تخصيص وجدولة
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const run = () => {
                        updateDevice(device.id, { qosPriority: !device.qosPriority });
                        notify(
                          !device.qosPriority
                            ? `تم تفعيل أولوية QoS لـ ${device.name}`
                            : `تم إلغاء أولوية QoS لـ ${device.name}`,
                          'info'
                        );
                      };
                      if (state.security.wifiControlLocked) {
                        requestProtectedAction(`تعديل أولوية QoS للجهاز ${device.name}`, run);
                      } else {
                        run();
                      }
                    }}
                    className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                      device.qosPriority
                        ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    QoS
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const run = () => {
                        updateDevice(device.id, { trusted: !device.trusted });
                        notify(
                          !device.trusted
                            ? `تم وسم ${device.name} كجهاز موثوق ومستثنى من النوم`
                            : `تمت إزالة وسم الموثوقية عن ${device.name}`,
                          'info'
                        );
                      };
                      if (state.security.wifiControlLocked) {
                        requestProtectedAction(`تعديل موثوقية الجهاز ${device.name}`, run);
                      } else {
                        run();
                      }
                    }}
                    className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                      device.trusted
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    موثوق
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      requestProtectedAction(`حذف الجهاز ${device.name}`, () =>
                        deleteDevice(device.id)
                      )
                    }
                    className="mr-auto rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10"
                    aria-label="حذف الجهاز"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Device Editor Modal (Portal) */}
      {editingDevice && (
        <DeviceEditorModal
          device={state.devices.find((d) => d.id === editingDevice.id) ?? editingDevice}
          onClose={() => setEditingDevice(null)}
          onSave={(patch) => {
            const targetId = editingDevice.id;
            const targetName = editingDevice.name;
            const commitSave = () => {
              updateDevice(targetId, patch);
              notify('تم تحديث إعدادات الجهاز بنجاح', 'success');
              setEditingDevice(null);
            };
            if (state.security.wifiControlLocked) {
              requestProtectedAction(`حفظ تعديلات الجهاز ${targetName}`, commitSave);
            } else {
              commitSave();
            }
          }}
        />
      )}

      {/* Add Device Modal (Portal) */}
      {showAddModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
            dir="rtl"
            onClick={() => setShowAddModal(false)}
          >
            <form
              onSubmit={handleAddSubmit}
              className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#0d1424] animate-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  إضافة جهاز جديد للشبكة
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">اسم الجهاز</label>
                  <input
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="مثال: لابتوب سارة"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">الشركة المصنعة</label>
                    <input
                      value={newMfr}
                      onChange={(e) => setNewMfr(e.target.value)}
                      placeholder="Apple / Samsung"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">النوع</label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as DeviceCategory)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="phone">جوال / لوحي</option>
                      <option value="laptop">لابتوب / كمبيوتر</option>
                      <option value="tv">تلفاز ذكي</option>
                      <option value="gaming">ألعاب</option>
                      <option value="camera_iot">كاميرا / IoT</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">عنوان MAC</label>
                  <input
                    required
                    value={newMac}
                    onChange={(e) => setNewMac(e.target.value)}
                    className="font-mono-num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">النطاق</label>
                    <select
                      value={newBand}
                      onChange={(e) => setNewBand(e.target.value as '2.4GHz' | '5GHz' | 'LAN')}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="5GHz">5GHz</option>
                      <option value="2.4GHz">2.4GHz</option>
                      <option value="LAN">سلكي LAN</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">الشبكة</label>
                    <select
                      value={newNet}
                      onChange={(e) => setNewNet(e.target.value as 'main' | 'guest')}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="main">الرئيسية</option>
                      <option value="guest">الضيوف</option>
                    </select>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1 text-xs">
                  <span className="font-medium">موثوق (مستثنى من النوم)</span>
                  <ToggleSwitch size="sm" checked={newTrusted} onChange={() => setNewTrusted((v) => !v)} />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">أولوية اتصال (QoS)</span>
                  <ToggleSwitch size="sm" checked={newQos} onChange={() => setNewQos((v) => !v)} />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-sky-500 py-2.5 text-sm font-bold text-white hover:bg-sky-600"
                >
                  إضافة الجهاز
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
};

const DeviceEditorModal: React.FC<{
  device: NetworkDevice;
  onClose: () => void;
  onSave: (patch: Partial<NetworkDevice>) => void;
}> = ({ device, onClose, onSave }) => {
  const [name, setName] = useState(device.name);
  const [limitEnabled, setLimitEnabled] = useState(device.speedLimitMbps !== null);
  const [speedLimit, setSpeedLimit] = useState(device.speedLimitMbps ?? 50);
  const [qos, setQos] = useState(device.qosPriority);
  const [trusted, setTrusted] = useState(device.trusted);
  const [sleepEnabled, setSleepEnabled] = useState(device.personalSleep.enabled);
  const [startTime, setStartTime] = useState(device.personalSleep.startTime);
  const [endTime, setEndTime] = useState(device.personalSleep.endTime);
  const [days, setDays] = useState<number[]>(device.personalSleep.days);

  const toggleDay = (d: number) => {
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#0d1424] animate-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              تخصيص وجدولة الجهاز
            </h3>
            <p className="font-mono-num text-[11px] text-slate-500">
              {device.ip} • {device.mac}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Rename */}
          <div>
            <label className="mb-1 block text-xs font-semibold">إعادة تسمية الجهاز</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          {/* Speed Limit */}
          <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">تحديد حد سرعة مخصص</span>
              <ToggleSwitch
                size="sm"
                checked={limitEnabled}
                onChange={() => setLimitEnabled((v) => !v)}
              />
            </div>
            {limitEnabled ? (
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-500">الحد الأقصى للسرعة</span>
                  <span className="font-mono-num font-bold text-sky-600 dark:text-sky-400">
                    {speedLimit} Mbps
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={250}
                  step={2}
                  value={speedLimit}
                  onChange={(e) => setSpeedLimit(Number(e.target.value))}
                  className="w-full accent-sky-500"
                />
              </div>
            ) : (
              <p className="mt-1.5 text-[11px] text-slate-500">السرعة حالياً مفتوحة بدون سقف.</p>
            )}
          </div>

          {/* Flags */}
          <div className="space-y-2.5 rounded-2xl border border-slate-200 p-3.5 text-xs dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="font-semibold">أولوية الاتصال (QoS Priority)</span>
              <ToggleSwitch size="sm" checked={qos} onChange={() => setQos((v) => !v)} accent="sky" />
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold">موثوق / مستثنى من ساعات النوم</span>
              <ToggleSwitch size="sm" checked={trusted} onChange={() => setTrusted((v) => !v)} accent="emerald" />
            </div>
          </div>

          {/* Personal Sleep Schedule */}
          <div className="space-y-3 rounded-2xl border border-amber-500/25 bg-amber-500/5 p-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <MoonStar className="h-3.5 w-3.5 text-amber-500" />
                جدولة أوقات نوم مخصصة للجهاز
              </span>
              <ToggleSwitch
                size="sm"
                checked={sleepEnabled}
                onChange={() => setSleepEnabled((v) => !v)}
                accent="amber"
              />
            </div>

            {sleepEnabled && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium">من</label>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="font-mono-num w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium">إلى</label>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="font-mono-num w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ARABIC_DAYS.map((day) => {
                    const active = days.includes(day.value);
                    return (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() => toggleDay(day.value)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          active
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-white text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={() =>
              onSave({
                name: name.trim() || device.name,
                speedLimitMbps: limitEnabled ? speedLimit : null,
                qosPriority: qos,
                trusted,
                personalSleep: { enabled: sleepEnabled, startTime, endTime, days },
              })
            }
            className="flex-1 rounded-xl bg-sky-500 py-2.5 text-sm font-bold text-white hover:bg-sky-600"
          >
            حفظ التغييرات
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
