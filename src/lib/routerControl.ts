import { isValidIpv4 } from './security.ts';
import type { RouterProfile, WifiConfig } from '../types/network.ts';

export const OPPO_CPE_T2_PROFILE: RouterProfile = {
  model: 'OPPO 5G CPE T2',
  adminIp: '192.168.0.1',
  adminDomain: 'oppowifi.com',
};

export const OPPO_CONNECT_IOS_URL =
  'https://apps.apple.com/app/oppo-connect/id1631486016';

export interface NormalizedRouterUrl {
  baseUrl: string;
  host: string;
  hadSessionHash: boolean;
  valid: boolean;
}

/**
 * Safely normalizes a user-provided router IP, hostname, or URL
 * (e.g. `192.168.0.1/#/15b984991dfa780777ee7337a72d6b6a` -> `http://192.168.0.1`).
 * Strips temporary SPA hash tokens so the link continues working after logout.
 */
export function normalizeRouterUrl(
  input: string,
  fallbackIp = OPPO_CPE_T2_PROFILE.adminIp
): NormalizedRouterUrl {
  const trimmed = input.trim();
  const safeFallback = isValidIpv4(fallbackIp)
    ? fallbackIp
    : OPPO_CPE_T2_PROFILE.adminIp;

  if (!trimmed) {
    return {
      baseUrl: `http://${safeFallback}`,
      host: safeFallback,
      hadSessionHash: false,
      valid: false,
    };
  }

  // Reject dangerous schemes immediately
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return {
      baseUrl: `http://${safeFallback}`,
      host: safeFallback,
      hadSessionHash: false,
      valid: false,
    };
  }

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `http://${trimmed}`;

  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Invalid protocol');
    }
    const hostname = parsed.hostname;
    if (!hostname) {
      throw new Error('Missing hostname');
    }
    const isIp = isValidIpv4(hostname);
    const isDomain =
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(
        hostname
      ) || hostname === 'localhost';

    if (!isIp && !isDomain) {
      throw new Error('Invalid host');
    }

    const host = parsed.port ? `${hostname}:${parsed.port}` : hostname;
    const hadSessionHash =
      Boolean(parsed.hash && parsed.hash.length > 2) ||
      trimmed.includes('/#/');

    return {
      baseUrl: `${parsed.protocol}//${host}`,
      host,
      hadSessionHash,
      valid: true,
    };
  } catch {
    return {
      baseUrl: `http://${safeFallback}`,
      host: safeFallback,
      hadSessionHash: false,
      valid: false,
    };
  }
}

export interface OppoControlMapItem {
  id: string;
  title: string;
  menuPathAr: string;
  menuPathEn: string;
  steps: string[];
}

export const OPPO_T2_CONTROL_MAP: OppoControlMapItem[] = [
  {
    id: 'wifi',
    title: 'إيقاف/تشغيل الواي فاي وتغيير الاسم وكلمة المرور',
    menuPathAr: 'إعدادات Wi-Fi ← إعدادات Wi-Fi الأساسية',
    menuPathEn: 'Wi-Fi Settings → Basic Wi-Fi',
    steps: [
      'افتح صفحة الراوتر (192.168.0.1) وسجّل الدخول بكلمة مرور الإدارة المكتوبة أسفل الجهاز.',
      'ادخل إلى Wi-Fi لتغيير اسم الشبكة (SSID) وكلمة المرور أو تفعيل/تعطيل نطاق 2.4GHz و5GHz.',
      'لتفعيل الشبكة المخفية فعّل خيار «إخفاء اسم الشبكة / Hide SSID» ثم اضغط حفظ.',
    ],
  },
  {
    id: 'devices',
    title: 'التحكم بالأجهزة المتصلة وحظر المتطفلين',
    menuPathAr: 'إدارة الأجهزة ← الأجهزة المتصلة / تصفية MAC',
    menuPathEn: 'Devices / Security → MAC Filtering',
    steps: [
      'افتح قائمة الأجهزة المتصلة (Connected Devices) لمشاهدة كل جهاز متصل فعلياً بشبكتك.',
      'لحظر أي جهاز، اضغط «حظر / Block» بجانبه أو انسخ عنوان MAC وأضفه في قائمة الحظر (Blacklist / MAC Filter).',
      'يمكنك نسخ عنوان MAC لأي جهاز من صفحة «الأجهزة» في مدار ولصقه مباشرة داخل الراوتر.',
    ],
  },
  {
    id: 'guest',
    title: 'شبكة الضيوف وتحديد السرعة',
    menuPathAr: 'إعدادات Wi-Fi ← شبكة الضيوف',
    menuPathEn: 'Wi-Fi Settings → Guest Wi-Fi',
    steps: [
      'فعّل خيار Guest Wi-Fi وحدد لها اسماً وكلمة مرور مستقلة عن شبكتك الرئيسية.',
      'حدّد مدة التشغيل أو عزل الضيوف عن أجهزتك المنزلية لحماية خصوصيتك.',
    ],
  },
  {
    id: 'schedule',
    title: 'جدولة ساعات النوم وإغلاق الواي فاي تلقائياً',
    menuPathAr: 'إعدادات Wi-Fi ← مؤقت Wi-Fi / الرقابة الأبوية',
    menuPathEn: 'Wi-Fi Settings → Wi-Fi Schedule / Parental Controls',
    steps: [
      'فعّل مؤقت إيقاف الواي فاي (Wi-Fi Schedule) وحدد وقت الإغلاق والتشغيل الليلي.',
      'أو استخدم الرقابة الأبوية (Parental Controls) لتقييد أوقات الإنترنت لأجهزة محددة فقط.',
    ],
  },
  {
    id: 'reboot',
    title: 'إعادة تشغيل الراوتر وتغيير كلمة مرور الإدارة',
    menuPathAr: 'متقدم / النظام ← إعادة التشغيل وكلمة المرور',
    menuPathEn: 'Advanced / System → Reboot & Login Password',
    steps: [
      'لإعادة تشغيل الراوتر فعلياً اضغط «إعادة التشغيل / Reboot» وانتظر دقيقة حتى تعود الشبكة.',
      'من نفس القسم غيّر كلمة مرور تسجيل الدخول الافتراضية إلى كلمة قوية لحماية اللوحة.',
    ],
  },
  {
    id: 'security',
    title: 'تحصين الراوتر (WPS / UPnP / التشفير)',
    menuPathAr: 'الأمان ومتقدم ← جدار الحماية وWPS وUPnP',
    menuPathEn: 'Security & Advanced → Firewall / WPS / UPnP',
    steps: [
      'عطّل WPS نهائياً واختر تشفير WPA3 أو WPA2/WPA3-Mixed.',
      'عطّل الإدارة عن بُعد (Remote Management) وUPnP من الإعدادات المتقدمة.',
    ],
  },
];

export function buildOppoSettingsSummary(
  wifi: WifiConfig,
  profile: RouterProfile
): string {
  return [
    `ملخص إعدادات «مدار» لتطبيقها في راوتر ${profile.model}:`,
    `- رابط لوحة التحكم: http://${profile.adminIp} (أو http://${profile.adminDomain})`,
    `- اسم الشبكة الرئيسية (SSID): ${wifi.ssid}`,
    `- كلمة المرور: ${wifi.password}`,
    `- نوع التشفير: ${wifi.encryption}`,
    `- إخفاء اسم الشبكة (Hide SSID): ${wifi.hiddenSsid ? 'مفعّل' : 'غير مفعّل'}`,
    `- نطاق 2.4GHz: ${wifi.band24Enabled ? `مفعّل (القناة: ${wifi.band24Channel})` : 'متوقف'}`,
    `- نطاق 5GHz: ${wifi.band5Enabled ? `مفعّل (القناة: ${wifi.band5Channel})` : 'متوقف'}`,
    `- شبكة الضيوف: ${
      wifi.guestEnabled
        ? `${wifi.guestSsid} | كلمة المرور: ${wifi.guestPassword} | حد السرعة: ${wifi.guestSpeedLimitMbps} Mbps`
        : 'معطّلة'
    }`,
  ].join('\n');
}
