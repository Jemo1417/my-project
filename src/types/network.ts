export type NavTab =
  | 'overview'
  | 'lockdown'
  | 'wifi'
  | 'sleep'
  | 'devices'
  | 'usage'
  | 'speedtest'
  | 'security';

export type EncryptionType = 'WPA3-Personal' | 'WPA2/WPA3-Mixed' | 'WPA2-PSK';

export type DeviceCategory = 'phone' | 'laptop' | 'tv' | 'gaming' | 'camera_iot';

export type SleepTarget = 'all' | 'main' | 'guest';

export type NewDevicePolicy = 'ask' | 'block' | 'allow';

export type LogSeverity = 'info' | 'warning' | 'critical';

export type BroadcastStatus = 'active' | 'paused' | 'sleep' | 'restarting';

export interface DeviceSleepSchedule {
  enabled: boolean;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  days: number[]; // 0=Sun ... 6=Sat
}

export interface NetworkDevice {
  id: string;
  name: string;
  manufacturer: string;
  category: DeviceCategory;
  ip: string;
  mac: string;
  band: '2.4GHz' | '5GHz' | 'LAN';
  signalDbm: number; // e.g. -42 to -85
  downloadMbps: number; // current live speed
  uploadMbps: number;
  dailyUsageGb: number;
  weeklyUsageGb: number;
  weeklySeriesGb: number[]; // 7 days [Sun..Sat]
  dailySeriesGb: number[]; // 8 time buckets [00, 03, 06, 09, 12, 15, 18, 21]
  connected: boolean;
  blocked: boolean;
  speedLimitMbps: number | null; // null = unlimited
  qosPriority: boolean;
  trusted: boolean; // exempt from sleep schedule
  networkType: 'main' | 'guest';
  personalSleep: DeviceSleepSchedule;
  lastSeen: string;
}

export interface WifiConfig {
  ssid: string;
  password: string;
  gatewayIp: string;
  hiddenSsid: boolean;
  encryption: EncryptionType;
  band24Enabled: boolean;
  band24Channel: number | 'auto';
  band5Enabled: boolean;
  band5Channel: number | 'auto';
  guestEnabled: boolean;
  guestSsid: string;
  guestPassword: string;
  guestSpeedLimitMbps: number;
  guestHidden: boolean;
  broadcastPaused: boolean;
}

export interface SleepRule {
  id: string;
  name: string;
  enabled: boolean;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  days: number[]; // 0=Sun ... 6=Sat
  target: SleepTarget;
  exemptTrusted: boolean;
}

export interface SecurityConfig {
  wpsDisabled: boolean;
  remoteAdminDisabled: boolean;
  macWhitelistEnabled: boolean;
  pmfEnabled: boolean; // 802.11w
  clientIsolationAndArp: boolean;
  encryptedDnsEnabled: boolean; // DoH/DoT
  upnpDisabled: boolean;
  newDevicePolicy: NewDevicePolicy;
  soundEnabled: boolean;
  adminPasswordChanged: boolean;
  wifiControlLocked: boolean;
}

export interface PinGuardState {
  pin?: string; // legacy only; wiped from localStorage after migration
  pinHash?: string; // SHA-256 hex of `${pinSalt}:${normalizedPin}`
  pinSalt?: string; // random hex salt
  isDefaultPin?: boolean; // true only while still on default '1234'
  enabled: boolean;
  failedAttempts: number;
  lockedUntilMs: number | null;
  lockoutCount?: number; // for exponential backoff (60s -> 120s -> 240s)
}

export interface SecurityEvent {
  id: string;
  timestamp: string; // ISO string
  severity: LogSeverity;
  category: 'auth' | 'device' | 'firewall' | 'wifi' | 'sleep' | 'system';
  title: string;
  details: string;
  prevHash?: string;
  entryHash?: string;
}

export interface SpeedTestResult {
  id: string;
  timestamp: string; // ISO string
  downloadMbps: number;
  uploadMbps: number;
  pingMs: number;
  jitterMs: number;
  server: string;
}

export interface PendingDeviceAttempt {
  id: string;
  name: string;
  manufacturer: string;
  category: DeviceCategory;
  mac: string;
  suggestedIp: string;
  band: '2.4GHz' | '5GHz';
  signalDbm: number;
  attemptedAt: string;
}

export interface SecurityControlItem {
  id: string;
  number: number;
  title: string;
  description: string;
  enabled: boolean;
  key:
    | 'encryption'
    | 'hiddenSsid'
    | 'wpsDisabled'
    | 'remoteAdminDisabled'
    | 'macWhitelistEnabled'
    | 'pinEnabled'
    | 'pmfEnabled'
    | 'clientIsolationAndArp'
    | 'encryptedDnsEnabled'
    | 'upnpDisabled';
}

export interface AttackVectorResult {
  id: string;
  title: string;
  category: string;
  description: string;
  blocked: boolean;
  mitigation: string;
  severity: 'high' | 'critical';
}

export interface RouterProfile {
  model: string;
  adminIp: string;
  adminDomain: string;
}

export interface MadarState {
  routerProfile: RouterProfile;
  wifi: WifiConfig;
  security: SecurityConfig;
  pinGuard: PinGuardState;
  devices: NetworkDevice[];
  sleepRules: SleepRule[];
  sleepOverrideUntilMs: number | null;
  securityLogs: SecurityEvent[];
  speedHistory: SpeedTestResult[];
  pendingAttempt: PendingDeviceAttempt | null;
  uptimeSeconds: number;
  lastFortressActivatedAt: string | null;
  completedHardeningSteps: string[];
}
