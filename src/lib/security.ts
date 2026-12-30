import type {
  NetworkDevice,
  SecurityConfig,
  SecurityControlItem,
  WifiConfig,
} from '../types/network.ts';

export function isValidIpv4(ip: string): boolean {
  const trimmed = ip.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 4) return false;
  return parts.every((p) => {
    if (!/^\d{1,3}$/.test(p)) return false;
    if (p.length > 1 && p.startsWith('0')) return false;
    const n = Number(p);
    return n >= 0 && n <= 255;
  });
}

export function getSubnetPrefix(gatewayIp: string): string | null {
  if (!isValidIpv4(gatewayIp)) return null;
  const parts = gatewayIp.trim().split('.');
  return `${parts[0]}.${parts[1]}.${parts[2]}`;
}

export function renumberDeviceIps(
  devices: NetworkDevice[],
  newGatewayIp: string
): NetworkDevice[] {
  const newPrefix = getSubnetPrefix(newGatewayIp);
  if (!newPrefix) return devices;
  const gatewayHost = Number(newGatewayIp.trim().split('.')[3]);
  const usedHosts = new Set<number>([gatewayHost]);

  return devices.map((device, index) => {
    const parts = device.ip.split('.');
    let host = parts.length === 4 ? Number(parts[3]) : 10 + index;
    if (!Number.isInteger(host) || host < 2 || host > 254 || usedHosts.has(host)) {
      host = 10;
      while (usedHosts.has(host) && host < 254) {
        host += 1;
      }
    }
    usedHosts.add(host);
    return {
      ...device,
      ip: `${newPrefix}.${host}`,
    };
  });
}

export function getSecurityControls(
  wifi: WifiConfig,
  security: SecurityConfig,
  pinEnabled: boolean
): SecurityControlItem[] {
  const strongEncryption =
    wifi.encryption === 'WPA3-Personal' || wifi.encryption === 'WPA2/WPA3-Mixed';

  return [
    {
      id: 'ctrl-enc',
      number: 1,
      title: 'تشفير WPA3 أو WPA2/WPA3-Mixed',
      description: 'حماية كلمة المرور من هجمات التخمين وفك التشفير الحديثة (SAE).',
      enabled: strongEncryption,
      key: 'encryption',
    },
    {
      id: 'ctrl-hidden',
      number: 2,
      title: 'إخفاء اسم الشبكة (Hide SSID)',
      description: 'منع ظهور اسم الواي فاي في قوائم البحث العلنية للجيران والمارة.',
      enabled: wifi.hiddenSsid,
      key: 'hiddenSsid',
    },
    {
      id: 'ctrl-wps',
      number: 3,
      title: 'تعطيل WPS نهائياً',
      description: 'إغلاق ثغرة رمز PIN المكوّن من 8 أرقام المستخدمة في الاختراق السريع.',
      enabled: security.wpsDisabled,
      key: 'wpsDisabled',
    },
    {
      id: 'ctrl-wan',
      number: 4,
      title: 'تعطيل الإدارة عن بُعد (Remote/WAN Admin)',
      description: 'قصر الدخول لصفحة الراوتر على الشبكة المنزلية الداخلية فقط.',
      enabled: security.remoteAdminDisabled,
      key: 'remoteAdminDisabled',
    },
    {
      id: 'ctrl-mac',
      number: 5,
      title: 'القائمة البيضاء لعناوين MAC',
      description: 'السماح فقط للأجهزة المعتمدة بالاتصال حتى لو تسرّبت كلمة المرور.',
      enabled: security.macWhitelistEnabled,
      key: 'macWhitelistEnabled',
    },
    {
      id: 'ctrl-pin',
      number: 6,
      title: 'قفل مكافحة العبث برمز PIN',
      description: 'حماية جميع الإعدادات الحساسة وقفل الواجهة بعد 3 محاولات خاطئة.',
      enabled: pinEnabled,
      key: 'pinEnabled',
    },
    {
      id: 'ctrl-pmf',
      number: 7,
      title: 'حماية إطارات الإدارة 802.11w (PMF)',
      description: 'منع هجمات فصل الاتصال القسري (Deauthentication) والشبكات الوهمية.',
      enabled: security.pmfEnabled,
      key: 'pmfEnabled',
    },
    {
      id: 'ctrl-isolation',
      number: 8,
      title: 'عزل الأجهزة وحماية ARP',
      description: 'منع الأجهزة المتصلة من التجسس على بعضها أو تنفيذ تسميم ARP.',
      enabled: security.clientIsolationAndArp,
      key: 'clientIsolationAndArp',
    },
    {
      id: 'ctrl-dns',
      number: 9,
      title: 'DNS المشفر (DoH / DoT)',
      description: 'تشفير استعلامات النطاقات لمنع التنصت وتزوير المواقع الإلكترونية.',
      enabled: security.encryptedDnsEnabled,
      key: 'encryptedDnsEnabled',
    },
    {
      id: 'ctrl-upnp',
      number: 10,
      title: 'تعطيل UPnP',
      description: 'منع التطبيقات والأجهزة الخبيثة من فتح منافذ الراوتر تلقائياً خلسة.',
      enabled: security.upnpDisabled,
      key: 'upnpDisabled',
    },
  ];
}

export function calculateSecurityReadiness(
  wifi: WifiConfig,
  security: SecurityConfig,
  pinEnabled: boolean
): {
  score: number;
  maxScore: number;
  percentage: number;
  controls: SecurityControlItem[];
  level: 'maximum' | 'high' | 'medium' | 'low';
} {
  const controls = getSecurityControls(wifi, security, pinEnabled);
  const score = controls.filter((c) => c.enabled).length;
  const maxScore = controls.length;
  const percentage = Math.round((score / maxScore) * 100);
  const level =
    score === 10
      ? 'maximum'
      : score >= 7
      ? 'high'
      : score >= 4
      ? 'medium'
      : 'low';
  return { score, maxScore, percentage, controls, level };
}

export function buildCyberFortressState(
  wifi: WifiConfig,
  security: SecurityConfig,
  devices: NetworkDevice[]
): {
  wifi: WifiConfig;
  security: SecurityConfig;
  devices: NetworkDevice[];
  gatewayChanged: boolean;
  oldGateway: string;
  newGateway: string;
} {
  const oldGateway = wifi.gatewayIp;
  const gatewayChanged = oldGateway === '192.168.1.1' || oldGateway === '192.168.0.1';
  const newGateway = gatewayChanged ? '192.168.88.1' : oldGateway;

  const updatedWifi: WifiConfig = {
    ...wifi,
    gatewayIp: newGateway,
    hiddenSsid: true,
    encryption:
      wifi.encryption === 'WPA2-PSK' ? 'WPA3-Personal' : wifi.encryption,
  };

  const updatedSecurity: SecurityConfig = {
    ...security,
    wpsDisabled: true,
    remoteAdminDisabled: true,
    macWhitelistEnabled: true,
    pmfEnabled: true,
    clientIsolationAndArp: true,
    encryptedDnsEnabled: true,
    upnpDisabled: true,
    newDevicePolicy: 'ask',
    adminPasswordChanged: true,
  };

  const updatedDevices = gatewayChanged
    ? renumberDeviceIps(devices, newGateway)
    : devices;

  return {
    wifi: updatedWifi,
    security: updatedSecurity,
    devices: updatedDevices,
    gatewayChanged,
    oldGateway,
    newGateway,
  };
}

export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  checks: {
    length: boolean;
    upper: boolean;
    lower: boolean;
    number: boolean;
    symbol: boolean;
  };
} {
  const checks = {
    length: password.length >= 12,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };

  if (!password.length) {
    return { score: 0, label: 'فارغة', checks };
  }

  let raw = 0;
  if (password.length >= 8) raw += 1;
  if (checks.length) raw += 1;
  if (checks.upper && checks.lower) raw += 1;
  if (checks.number) raw += 1;
  if (checks.symbol) raw += 1;

  const score = Math.min(4, Math.max(1, raw - (password.length < 8 ? 1 : 0))) as
    | 1
    | 2
    | 3
    | 4;
  const labels: Record<number, string> = {
    1: 'ضعيفة جداً',
    2: 'متوسطة',
    3: 'قوية',
    4: 'قوية جداً (حصينة)',
  };

  return { score, label: labels[score], checks };
}

export function generateStrongPassword(length = 18): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const nums = '23456789';
  const syms = '!@#$%^&*-_=+?';
  const all = upper + lower + nums + syms;

  const randomIndex = (max: number) => {
    if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      globalThis.crypto.getRandomValues(arr);
      return arr[0] % max;
    }
    return Math.floor(Math.random() * max);
  };

  const chars = [
    upper[randomIndex(upper.length)],
    lower[randomIndex(lower.length)],
    nums[randomIndex(nums.length)],
    syms[randomIndex(syms.length)],
  ];
  for (let i = chars.length; i < length; i += 1) {
    chars.push(all[randomIndex(all.length)]);
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

function escapeWifiQrField(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

export function buildWifiQrPayload(opts: {
  ssid: string;
  password: string;
  hidden?: boolean;
  encryption?: 'WPA3-Personal' | 'WPA2/WPA3-Mixed' | 'WPA2-PSK' | 'nopass';
}): string {
  const auth = opts.encryption === 'nopass' ? 'nopass' : 'WPA';
  const s = escapeWifiQrField(opts.ssid);
  const p = auth === 'nopass' ? '' : escapeWifiQrField(opts.password);
  const h = opts.hidden ? 'true' : 'false';
  return `WIFI:T:${auth};S:${s};P:${p};H:${h};;`;
}
