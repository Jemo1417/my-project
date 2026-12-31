import type { MadarState } from '../types/network.ts';
import { calculateSecurityReadiness } from './security.ts';

export const UTF8_BOM = '\uFEFF';

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? '');
  const sanitized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = sanitized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function generateAuditCsv(state: MadarState): string {
  const headers = [
    'اسم الجهاز',
    'الشركة المصنعة',
    'النوع',
    'الشبكة',
    'عنوان IP',
    'عنوان MAC',
    'النطاق',
    'الحالة',
    'الأولوية (QoS)',
    'موثوق / مستثنى من النوم',
    'حد السرعة (Mbps)',
    'السرعة الحالية تحميل (Mbps)',
    'السرعة الحالية رفع (Mbps)',
    'الاستهلاك اليومي (GB)',
    'الاستهلاك الأسبوعي (GB)',
  ];

  const categoryLabels: Record<string, string> = {
    phone: 'جوال',
    laptop: 'لابتوب',
    tv: 'تلفاز',
    gaming: 'ألعاب',
    camera_iot: 'كاميرا/IoT',
  };

  const rows = state.devices.map((d) => [
    d.name,
    d.manufacturer,
    categoryLabels[d.category] ?? d.category,
    d.networkType === 'main' ? 'الرئيسية' : 'الضيوف',
    d.ip,
    d.mac,
    d.band,
    d.blocked ? 'محظور' : d.connected ? 'متصل' : 'غير متصل',
    d.qosPriority ? 'نعم' : 'لا',
    d.trusted ? 'نعم' : 'لا',
    d.speedLimitMbps === null ? 'مفتوح' : d.speedLimitMbps,
    d.downloadMbps.toFixed(1),
    d.uploadMbps.toFixed(1),
    d.dailyUsageGb.toFixed(2),
    d.weeklyUsageGb.toFixed(2),
  ]);

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];

  return UTF8_BOM + lines.join('\r\n');
}

export function generateAuditText(state: MadarState): string {
  const readiness = calculateSecurityReadiness(
    state.wifi,
    state.security,
    state.pinGuard.enabled
  );
  const connected = state.devices.filter((d) => d.connected && !d.blocked).length;
  const blocked = state.devices.filter((d) => d.blocked).length;
  const totalWeeklyGb = state.devices.reduce((acc, d) => acc + d.weeklyUsageGb, 0);
  const totalDailyGb = state.devices.reduce((acc, d) => acc + d.dailyUsageGb, 0);
  const dateStr = new Date().toLocaleString('ar-SA');

  const lines: string[] = [
    '====================================================',
    '  تقرير مدار — Madar الأمني والاستهلاكي الشامل',
    `  تاريخ الإصدار: ${dateStr}`,
    '====================================================',
    '',
    '1) الملخص التنفيذي والأمني:',
    `- مؤشر الجاهزية الأمنية: ${readiness.score}/${readiness.maxScore} (${readiness.percentage}%)`,
    `- وضع الإغلاق الكامل للتحكم في الواي فاي: ${state.security.wifiControlLocked ? 'مفعّل ومقفل' : 'غير مفعّل'}`,
    `- سياسة الأجهزة الجديدة: ${state.security.newDevicePolicy === 'block' ? 'حظر صارم تلقائي' : state.security.newDevicePolicy === 'ask' ? 'طلب موافقة فورية' : 'سماح مع إشعار'}`,
    `- اسم الشبكة (SSID): ${state.wifi.ssid} (${state.wifi.hiddenSsid ? 'مخفية' : 'ظاهرة'})`,
    `- التشفير: ${state.wifi.encryption}`,
    `- بوابة الراوتر (Gateway IP): ${state.wifi.gatewayIp}`,
    `- حالة البث: ${state.wifi.broadcastPaused ? 'متوقف يدوياً' : 'نشط'}`,
    `- شبكة الضيوف: ${state.wifi.guestEnabled ? `${state.wifi.guestSsid} (حد ${state.wifi.guestSpeedLimitMbps} Mbps)` : 'معطّلة'}`,
    `- الأجهزة المتصلة: ${connected} | المحظورة: ${blocked} | الإجمالي: ${state.devices.length}`,
    `- إجمالي الاستهلاك اليومي: ${totalDailyGb.toFixed(2)} GB`,
    `- إجمالي الاستهلاك الأسبوعي: ${totalWeeklyGb.toFixed(2)} GB`,
    '',
    '2) الضوابط الأمنية الـ 10:',
    ...readiness.controls.map(
      (c) => `  [${c.enabled ? 'مفعّل' : 'غير مفعّل'}] ${c.number}. ${c.title}`
    ),
    '',
    '3) قائمة الأجهزة والاستهلاك الأسبوعي:',
    ...state.devices.map(
      (d) =>
        `  - ${d.name} (${d.manufacturer}) | IP: ${d.ip} | MAC: ${d.mac} | الحالة: ${
          d.blocked ? 'محظور' : d.connected ? 'متصل' : 'غير متصل'
        } | الأسبوعي: ${d.weeklyUsageGb.toFixed(2)} GB${
          d.trusted ? ' | [موثوق]' : ''
        }${d.qosPriority ? ' | [أولوية]' : ''}`
    ),
    '',
    '4) أحدث الأحداث الأمنية:',
    ...state.securityLogs.slice(0, 10).map(
      (log) =>
        `  [${log.severity.toUpperCase()}] ${new Date(log.timestamp).toLocaleString('ar-SA')} - ${log.title}: ${log.details}`
    ),
    '',
    'ملاحظة: التطبيق يخطط ويحفظ الإعدادات محلياً؛ يرجى تطبيق التغييرات على صفحة إدارة الراوتر الحقيقي.',
    '====================================================',
  ];

  return lines.join('\n');
}
