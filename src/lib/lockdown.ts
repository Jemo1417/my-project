import {
  buildCyberFortressState,
  evaluatePasswordStrength,
  generateStrongPassword,
} from './security.ts';
import type {
  NetworkDevice,
  PinGuardState,
  RouterProfile,
  SecurityConfig,
  WifiConfig,
} from '../types/network.ts';

export type HardeningPriority = 'critical' | 'high' | 'physical';

export interface HardeningStepItem {
  id: string;
  order: number;
  priority: HardeningPriority;
  title: string;
  whyItMatters: string;
  menuPathAr: string;
  menuPathEn: string;
  steps: string[];
  neutralizes: string;
}

export const OPPO_LOCKDOWN_PROTOCOL: HardeningStepItem[] = [
  {
    id: 'admin-pass',
    order: 1,
    priority: 'critical',
    title: 'تغيير كلمة مرور لوحة الإدارة فوراً (إبطال admin/admin)',
    whyItMatters:
      'البيانات الافتراضية المطبوعة أسفل راوتر OPPO 5G CPE T2 تتيح لأي شخص متصل بالشبكة السيطرة الكاملة على الجهاز وتغيير كل الإعدادات.',
    menuPathAr: 'النظام / متقدم ← تعديل كلمة مرور تسجيل الدخول',
    menuPathEn: 'System / Advanced → Modify Login Password',
    steps: [
      'افتح لوحة الراوتر على http://192.168.0.1 أو http://oppowifi.com وسجّل الدخول.',
      'انتقل إلى System / النظام ← Login Password / كلمة مرور الإدارة.',
      'انسخ كلمة مرور إدارية عشوائية جديدة (20 حرفاً على الأقل) من مولّد التدوير أدناه واحفظها في مكان سري.',
      'بعد الحفظ، سيُطرد أي متسلل كان يملك كلمة المرور الافتراضية ولن يتمكن من الدخول مجدداً.',
    ],
    neutralizes: 'يُبطل User Name / Password المطبوعة على ملصق الجهاز',
  },
  {
    id: 'wifi-rotate',
    order: 2,
    priority: 'critical',
    title: 'تغيير اسم الشبكة (SSID) وكلمة مرور الواي فاي + WPA3 + الإخفاء',
    whyItMatters:
      'الاسم الافتراضي يكشف نوع الجهاز ومزود الخدمة، وكلمة المرور المطبوعة (8 أحرف) ضعيفة جداً ومكشوفة لمن يملك بيانات الملصق.',
    menuPathAr: 'إعدادات Wi-Fi ← إعدادات Wi-Fi الأساسية',
    menuPathEn: 'Wi-Fi Settings → Basic Wi-Fi',
    steps: [
      'غيّر اسم الشبكة (SSID) إلى اسم حيادي لا يشير لاسمك أو شركة الاتصالات أو نوع الراوتر.',
      'ضع كلمة مرور جديدة قوية (18–22 حرفاً بأحرف كبيرة وصغيرة وأرقام ورموز) مختلفة تماماً عن كلمة مرور الإدارة.',
      'ارفع التشفير إلى WPA3-Personal (أو WPA2/WPA3-Mixed إن كان لديك جهاز قديم فقط).',
      'فعّل خيار «إخفاء اسم الشبكة / Hide SSID» لكلٍ من نطاق 2.4GHz و5GHz.',
    ],
    neutralizes: 'يُبطل SSID و Wi-Fi Password المطبوعة على الملصق',
  },
  {
    id: 'disable-wps',
    order: 3,
    priority: 'critical',
    title: 'تعطيل WPS نهائياً وإغلاق ثغرة رمز الـ 8 أرقام',
    whyItMatters:
      'بروتوكول WPS يسمح باختراق الشبكة واستخراج كلمة المرور الجديدة خلال دقائق عبر أدوات التخمين دون الحاجة لمعرفة كلمة السر.',
    menuPathAr: 'إعدادات Wi-Fi ← WPS',
    menuPathEn: 'Wi-Fi Settings → WPS',
    steps: [
      'ادخل إلى قسم WPS داخل إعدادات Wi-Fi.',
      'أوقف تفعيل WPS (Off / Disabled) لكلٍ من WPS PIN وWPS Push Button.',
      'اضغط حفظ وتأكد من اختفاء حالة WPS النشطة.',
    ],
    neutralizes: 'يغلق ثغرة اختراق الواي فاي عبر رمز WPS PIN',
  },
  {
    id: 'mac-whitelist',
    order: 4,
    priority: 'critical',
    title: 'قفل الاتصال على أجهزتك فقط (MAC Whitelist) وإغلاق شبكة الضيوف',
    whyItMatters:
      'أقوى طبقة إغلاق: حتى لو حصل الطرف الآخر على كلمة المرور الجديدة، يرفض الراوتر اتصاله تلقائياً لأن عنوان MAC الخاص بجهازه غير مدرج في قائمتك البيضاء.',
    menuPathAr: 'الأمان / Wi-Fi ← تصفية MAC (القائمة البيضاء) + شبكة الضيوف',
    menuPathEn: 'Security / Wi-Fi → MAC Filter (Allow List) & Guest Wi-Fi',
    steps: [
      'عطّل «شبكة الضيوف / Guest Wi-Fi» بالكامل لإغلاق أي منفذ خلفي.',
      'اجمع عناوين MAC لأجهزتك الموثوقة فقط (ملاحظة: في الآيفون والأندرويد أوقف «عنوان Wi-Fi الخاص / Private Wi-Fi Address» لشبكتك المنزلية فقط حتى لا يتغير MAC جهازك).',
      'من قسم MAC Filtering اختر وضع «السماح فقط / Whitelist (Allow)» وأضف عناوين MAC الخاصة بأجهزتك المعتمدة ثم احفظ.',
    ],
    neutralizes: 'يمنع أي دخيل من الاتصال حتى لو تسرّبت كلمة مرور الواي فاي',
  },
  {
    id: 'lan-dhcp-lock',
    order: 5,
    priority: 'high',
    title: 'تغيير عنوان البوابة (LAN IP) وتقليص نطاق DHCP بعدد أجهزتك فقط',
    whyItMatters:
      'تغيير البوابة من 192.168.0.1 إلى نطاق غير افتراضي (مثل 192.168.88.1) وتحديد عدد عناوين DHCP بعدد أجهزتك فقط مع ربط IP ثابت لكل MAC يغلق مسارات الاستغلال الآلي ويمنع منح IP لأي دخيل.',
    menuPathAr: 'متقدم ← الشبكة المحلية (LAN / DHCP Server)',
    menuPathEn: 'Advanced → LAN Settings / DHCP Reservation',
    steps: [
      'من إعدادات LAN غيّر IP الراوتر من 192.168.0.1 إلى عنوان مخصص مثل 192.168.88.1 (سيعيد الراوتر التشغيل وتصبح لوحته على 192.168.88.1).',
      'في DHCP اربط كل جهاز موثوق بعنوان IP ثابت (Static Lease / IP-MAC Binding).',
      'قلّص نطاق DHCP Pool ليتطابق مع عدد أجهزتك فقط (مثلاً من .10 إلى .18 إذا كان لديك 8 أجهزة).',
    ],
    neutralizes: 'يُبطل الوصول التلقائي لعنوان 192.168.0.1 ويمنع توزيع IP لمتطفلين',
  },
  {
    id: 'close-wan-upnp',
    order: 6,
    priority: 'critical',
    title: 'إغلاق جميع ثغرات المنافذ: Remote Admin وUPnP وDMZ وWAN Ping',
    whyItMatters:
      'المنافذ المفتوحة والإدارة عن بُعد وUPnP هي الباب الرئيسي للاختراق الخارجي والسيطرة الصامتة على الراوتر من الإنترنت.',
    menuPathAr: 'متقدم / الأمان ← جدار الحماية، UPnP، DMZ، الإدارة عن بُعد',
    menuPathEn: 'Advanced / Security → Firewall, UPnP, DMZ, Remote Management',
    steps: [
      'عطّل الإدارة عن بُعد (Remote / WAN Management) بحيث لا تفتح لوحة الراوتر إلا من داخل شبكتك المنزلية فقط.',
      'عطّل UPnP وDMZ وتأكد أن قائمة Port Forwarding فارغة تماماً.',
      'فعّل جدار الحماية (Firewall) وحماية هجمات حجب الخدمة (DoS Protection) وحظر Ping من WAN.',
    ],
    neutralizes: 'يغلق جميع ثغرات الاختراق الخارجي وفتح المنافذ الخلفية',
  },
  {
    id: 'ap-isolation-dns',
    order: 7,
    priority: 'high',
    title: 'تفعيل عزل الأجهزة (AP Isolation) و802.11w (PMF) وDNS مشفر وآمن',
    whyItMatters:
      'يمنع أي جهاز داخل الشبكة من التجسس على أجهزتك الأخرى (ARP Spoofing / MITM) ويصد هجمات الفصل القسري (Deauth) وتزوير المواقع.',
    menuPathAr: 'إعدادات Wi-Fi المتقدمة + إعدادات DNS',
    menuPathEn: 'Wi-Fi Advanced → AP Isolation / PMF & DHCP DNS',
    steps: [
      'فعّل AP Isolation / Client Isolation لمنع الأجهزة اللاسلكية من التواصل أو التنصت على بعضها.',
      'فعّل حماية إطارات الإدارة 802.11w (PMF) إذا كانت متاحة مع WPA3.',
      'اضبط DNS يدوياً على خوادم آمنة مثل 1.1.1.1 و 9.9.9.9 وفعّل DNS الخاص (Private DNS / DoH) على جوالاتك.',
    ],
    neutralizes: 'يصد هجمات Deauth وEvil Twin وتسميم ARP وتزوير DNS',
  },
  {
    id: 'revoke-oppo-app',
    order: 8,
    priority: 'critical',
    title: 'إلغاء أي ربط قديم بتطبيق OPPO Connect وتحديث الفيرموير وطرد المتصلين',
    whyItMatters:
      'إذا كان الطرف الآخر قد ربط الراوتر سابقاً بحساب سحابي أو تطبيق إدارة، أو كان النظام قديماً، فقد يحتفظ بصلاحية تحكم حتى بعد تغيير كلمة الواي فاي.',
    menuPathAr: 'النظام ← التحديثات + تطبيق OPPO Connect + إعادة التشغيل',
    menuPathEn: 'System → Firmware Update / Cloud Binding / Reboot',
    steps: [
      'تحقق من تحديث نظام الراوتر (Online Upgrade / Firmware Update) لسد أي ثغرات برمجية معروفة في OPPO 5G CPE T2.',
      'افحص قسم الحسابات المرتبطة أو الإدارة السحابية وألغِ ربط أي حساب OPPO لا يخصك.',
      'نفّذ إعادة تشغيل (Reboot) من لوحة الراوتر لطرد كل الجلسات والاتصالات السابقة فوراً.',
    ],
    neutralizes: 'يقطع أي جلسة تحكم سحابية أو تطبيقية قديمة ويسد ثغرات النظام',
  },
  {
    id: 'physical-reset-lan',
    order: 9,
    priority: 'physical',
    title: 'إغلاق أخطر ثغرة: زر RESET الفيزيائي ومنافذ كابل LAN',
    whyItMatters:
      'أي شخص يصل للجهاز بيده ويضغط زر RESET لمدة 10 ثوانٍ سيعيده فوراً إلى بيانات الملصق الافتراضية (admin/admin)! كما أن منفذ LAN يتيح الاتصال المباشر بالسلك.',
    menuPathAr: 'الحماية الفيزيائية للجهاز + مراقبة الأجهزة المتصلة',
    menuPathEn: 'Physical Security → RESET Button & Ethernet LAN Ports',
    steps: [
      'ضع الراوتر في مكان مغلق أو مرتفع لا يصل إليه أي طرف غير مصرح به.',
      'ضع لاصقاً ملوناً أو ختماً صغيراً فوق فتحة زر RESET ومنافذ LAN غير المستخدمة لتكتشف فوراً أي محاولة عبث.',
      'إذا اختفت شبكتك المخفية فجأة وعاد الاسم الافتراضي للبث، فهذا يعني أن أحداً ضغط RESET — افصل الجهاز فوراً وأعد تطبيق الخطة.',
    ],
    neutralizes: 'يمنع إعادة الجهاز خلسة إلى بيانات الملصق الافتراضية',
  },
  {
    id: 'imei-sn-carrier',
    order: 10,
    priority: 'physical',
    title: 'تحصين بيانات IMEI و S/N لدى مزود الخدمة (Zain)',
    whyItMatters:
      'معرفة الـ IMEI أو S/N وحدها لا تتيح اختراق الواي فاي تقنياً، لكن يمكن استغلالها في الهندسة الاجتماعية مع دعم شركة الاتصالات للاستعلام أو تعطيل الشريحة أو طلب إعادة ضبط.',
    menuPathAr: 'تطبيق / دعم مزود الخدمة (Zain) ← حماية الحساب والشريحة',
    menuPathEn: 'Carrier Account Security → SIM PIN & Support Verification',
    steps: [
      'فعّل رمز PIN لشريحة البيانات (SIM PIN) من إعدادات الراوتر (Mobile Network → SIM PIN Management) بحيث لا تعمل الشريحة لو نُقلت لجهاز آخر.',
      'فعّل التحقق الثنائي (2FA) وغيّر كلمة مرور حسابك لدى شركة الاتصالات (Zain).',
      'لا تشارك صور ملصق الجهاز أو أرقام IMEI وS/N في المحادثات أو المستودعات العامة نهائياً.',
    ],
    neutralizes: 'يغلق استغلال IMEI وS/N أو سحب شريحة البيانات',
  },
];

export interface ExposureFinding {
  id: string;
  severity: 'critical' | 'warning' | 'ok';
  title: string;
  detail: string;
}

export interface StickerExposureAudit {
  riskLevel: 'locked' | 'moderate' | 'critical';
  openHoleCount: number;
  passedCount: number;
  totalChecks: number;
  scorePercent: number;
  findings: ExposureFinding[];
}

const FACTORY_SSID_PATTERNS = [
  /^zain/i,
  /^oppo/i,
  /^stc/i,
  /^mobily/i,
  /^homenet/i,
  /^default/i,
  /^router/i,
  /^5g[_-]?cpe/i,
];

export function auditStickerExposure(
  wifi: WifiConfig,
  security: SecurityConfig,
  pinGuard: PinGuardState
): StickerExposureAudit {
  const findings: ExposureFinding[] = [];

  const isFactoryGateway =
    wifi.gatewayIp === '192.168.0.1' || wifi.gatewayIp === '192.168.1.1';
  findings.push({
    id: 'gateway',
    severity: isFactoryGateway ? 'critical' : 'ok',
    title: isFactoryGateway
      ? `بوابة الراوتر ما زالت افتراضية (${wifi.gatewayIp})`
      : `بوابة الراوتر مخصصة ومحصّنة (${wifi.gatewayIp})`,
    detail: isFactoryGateway
      ? 'العنوان 192.168.0.1 هو الافتراضي لراوتر OPPO 5G CPE T2 — غيّره إلى نطاق خاص مثل 192.168.88.1.'
      : 'تم تغيير البوابة عن النطاق الافتراضي للمصنع.',
  });

  const isFactorySsid = FACTORY_SSID_PATTERNS.some((re) => re.test(wifi.ssid.trim()));
  findings.push({
    id: 'ssid',
    severity: isFactorySsid || !wifi.hiddenSsid ? 'critical' : 'ok',
    title: isFactorySsid
      ? 'اسم الشبكة (SSID) يطابق نمطاً افتراضياً مكشوفاً'
      : !wifi.hiddenSsid
      ? 'اسم الشبكة ظاهر للعلن (غير مخفي)'
      : 'اسم الشبكة مخصص ومخفي بالكامل (Hide SSID)',
    detail: isFactorySsid
      ? 'يجب استبدال اسم المصنع فوراً باسم حيادي لا يكشف مزود الخدمة أو الموديل.'
      : !wifi.hiddenSsid
      ? 'فعّل إخفاء اسم الشبكة لمنع رصدها في محيطك.'
      : 'الشبكة مخفية ولا تستخدم اسم المصنع.',
  });

  const passStrength = evaluatePasswordStrength(wifi.password);
  const weakPass = wifi.password.length < 14 || passStrength.score < 4;
  findings.push({
    id: 'wifi-pass',
    severity: weakPass ? 'critical' : 'ok',
    title: weakPass
      ? `كلمة مرور الواي فاي قصيرة أو غير حصينة (${wifi.password.length} حرف)`
      : `كلمة مرور الواي فاي قوية وحصينة (${wifi.password.length} حرف)`,
    detail: weakPass
      ? 'استخدم كلمة مرور عشوائية لا تقل عن 16–22 حرفاً مع أحرف كبيرة وصغيرة وأرقام ورموز.'
      : 'تتجاوز متطلبات الطول والتعقيد ضد هجمات التخمين.',
  });

  const encStrong = wifi.encryption === 'WPA3-Personal';
  findings.push({
    id: 'encryption',
    severity: encStrong ? 'ok' : wifi.encryption === 'WPA2/WPA3-Mixed' ? 'warning' : 'critical',
    title: encStrong
      ? 'التشفير مضبوط على WPA3-Personal (الأقوى)'
      : `التشفير الحالي ${wifi.encryption} — يُوصى بالرفع إلى WPA3-Personal`,
    detail: encStrong
      ? 'يحمي تبادل المفاتيح ببروتوكول SAE المقاوم لهجمات فك التشفير غير المتصل.'
      : 'ارفع التشفير إلى WPA3-Personal لإغلاق ثغرات التوافق الأقدم.',
  });

  findings.push({
    id: 'admin-pass',
    severity: security.adminPasswordChanged ? 'ok' : 'critical',
    title: security.adminPasswordChanged
      ? 'تأكيد تغيير كلمة مرور إدارة الراوتر (إبطال admin/admin)'
      : 'لم يتم تأكيد تغيير كلمة مرور الإدارة الافتراضية (admin/admin)',
    detail: security.adminPasswordChanged
      ? 'تم تسجيل إبطال كلمة مرور الملصق الافتراضية.'
      : 'أخطر ثغرة عند تسرب الملصق: غيّر كلمة مرور لوحة الإدارة فوراً داخل الراوتر.',
  });

  const pinVulnerable = !pinGuard.enabled || Boolean(pinGuard.isDefaultPin);
  findings.push({
    id: 'madar-pin',
    severity: pinVulnerable ? 'critical' : 'ok',
    title: !pinGuard.enabled
      ? 'قفل PIN في لوحة مدار معطّل'
      : pinGuard.isDefaultPin
      ? 'رمز PIN لتطبيق مدار ما زال الافتراضي (1234)!'
      : 'لوحة مدار مقفلة برمز PIN شخصي مشفر بـ SHA-256 + Salt',
    detail: pinVulnerable
      ? 'غيّر رمز PIN فوراً إلى رمز شخصي من 6 أرقام حتى لا يتحكم أي طرف باللوحة.'
      : 'الحماية ضد العبث والحظر التصاعدي فعّالة بالكامل.',
  });

  const strictMacAndPolicy =
    security.macWhitelistEnabled && security.newDevicePolicy === 'block';
  findings.push({
    id: 'mac-strict',
    severity: strictMacAndPolicy ? 'ok' : 'critical',
    title: strictMacAndPolicy
      ? 'القائمة البيضاء MAC + الحظر التلقائي الصارم مفعّلان'
      : 'تقييد MAC Whitelist أو الحظر الصارم للأجهزة الجديدة غير مكتمل',
    detail: strictMacAndPolicy
      ? 'يُرفض أي جهاز غير مدرج فوراً حتى لو امتلك كلمة المرور.'
      : 'فعّل القائمة البيضاء MAC مع سياسة «حظر صارم تلقائي» لمنع أي جهاز غريب.',
  });

  const coreDefenses =
    security.wpsDisabled &&
    security.remoteAdminDisabled &&
    security.upnpDisabled &&
    security.pmfEnabled &&
    security.clientIsolationAndArp &&
    security.encryptedDnsEnabled;
  findings.push({
    id: 'network-holes',
    severity: coreDefenses ? 'ok' : 'critical',
    title: coreDefenses
      ? 'جميع ثغرات الاتصال (WPS / WAN / UPnP / PMF / ARP / DNS) مغلقة'
      : 'توجد ثغرات شبكة مفتوحة (WPS أو WAN أو UPnP أو عزل الأجهزة)',
    detail: coreDefenses
      ? 'تم إغلاق كافة منافذ الاختراق اللاسلكية والداخلية والخارجية.'
      : 'اضغط «تفعيل الإغلاق الكامل للتحكم والواي فاي» لإغلاقها فوراً.',
  });

  findings.push({
    id: 'guest-wifi',
    severity: wifi.guestEnabled ? 'warning' : 'ok',
    title: wifi.guestEnabled
      ? 'شبكة الضيوف (Guest Wi-Fi) مفعّلة وتشكل سطح هجوم إضافياً'
      : 'شبكة الضيوف معطّلة بالكامل',
    detail: wifi.guestEnabled
      ? 'أوقف شبكة الضيوف عند الحاجة للإغلاق التام للشبكة.'
      : 'تم تقليص نقاط الدخول إلى الشبكة الرئيسية المخفية فقط.',
  });

  findings.push({
    id: 'control-lock',
    severity: security.wifiControlLocked ? 'ok' : 'critical',
    title: security.wifiControlLocked
      ? 'وضع «الإغلاق الكامل للتحكم في الواي فاي» مفعّل'
      : 'التحكم في الواي فاي غير مقفل بوضع الإغلاق الكامل',
    detail: security.wifiControlLocked
      ? 'كافة تعديلات الواي فاي والأجهزة والجدولة مقفلة بالكامل خلف التحقق المشفر.'
      : 'فعّل وضع الإغلاق الكامل لمنع أي تعديل على الواي فاي أو الأجهزة.',
  });

  const totalChecks = findings.length;
  const passedCount = findings.filter((f) => f.severity === 'ok').length;
  const openHoleCount = totalChecks - passedCount;
  const scorePercent = Math.round((passedCount / totalChecks) * 100);
  const riskLevel: StickerExposureAudit['riskLevel'] =
    openHoleCount === 0 ? 'locked' : openHoleCount <= 3 ? 'moderate' : 'critical';

  return {
    riskLevel,
    openHoleCount,
    passedCount,
    totalChecks,
    scorePercent,
    findings,
  };
}

export interface CredentialRotationKit {
  adminPassword: string;
  ssid: string;
  wifiPassword: string;
  gatewayIp: string;
  generatedAt: string;
}

export function generateRotationKit(): CredentialRotationKit {
  const suffixBytes = new Uint8Array(3);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(suffixBytes);
  } else {
    suffixBytes[0] = Math.floor(Math.random() * 256);
    suffixBytes[1] = Math.floor(Math.random() * 256);
    suffixBytes[2] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(suffixBytes, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

  return {
    adminPassword: generateStrongPassword(20),
    ssid: `NET-SEC-${hex}`,
    wifiPassword: generateStrongPassword(22),
    gatewayIp: '192.168.88.1',
    generatedAt: new Date().toISOString(),
  };
}

export function buildCompleteLockdownState(
  wifi: WifiConfig,
  security: SecurityConfig,
  devices: NetworkDevice[],
  routerProfile: RouterProfile
): {
  wifi: WifiConfig;
  security: SecurityConfig;
  devices: NetworkDevice[];
  routerProfile: RouterProfile;
  gatewayChanged: boolean;
  oldGateway: string;
  newGateway: string;
} {
  const fortress = buildCyberFortressState(wifi, security, devices);

  const lockedWifi: WifiConfig = {
    ...fortress.wifi,
    encryption: 'WPA3-Personal',
    hiddenSsid: true,
    guestEnabled: false,
  };

  const lockedSecurity: SecurityConfig = {
    ...fortress.security,
    newDevicePolicy: 'block',
    adminPasswordChanged: true,
    wifiControlLocked: true,
  };

  const syncedProfile: RouterProfile = {
    ...routerProfile,
    adminIp: fortress.newGateway,
  };

  return {
    wifi: lockedWifi,
    security: lockedSecurity,
    devices: fortress.devices,
    routerProfile: syncedProfile,
    gatewayChanged: fortress.gatewayChanged,
    oldGateway: fortress.oldGateway,
    newGateway: fortress.newGateway,
  };
}

export function buildLockdownPacketText(
  kit: CredentialRotationKit,
  profile: RouterProfile
): string {
  return [
    `=== حزمة الإغلاق الكامل لراوتر ${profile.model} (للاستخدام الشخصي فقط) ===`,
    `1) رابط الدخول الحالي قبل تغيير البوابة: http://192.168.0.1 أو http://${profile.adminDomain}`,
    `2) كلمة مرور لوحة الإدارة الجديدة (بدلاً من admin): ${kit.adminPassword}`,
    `3) اسم الشبكة المخفية الجديد (SSID): ${kit.ssid} (فعّل Hide SSID)`,
    `4) كلمة مرور الواي فاي الجديدة (WPA3-Personal): ${kit.wifiPassword}`,
    `5) عنوان البوابة الجديد (LAN IP): ${kit.gatewayIp}`,
    `6) إغلاقات إلزامية داخل الراوتر:`,
    `   - WPS: معطّل (OFF)`,
    `   - Guest Wi-Fi: معطّل (OFF)`,
    `   - Remote / WAN Management: معطّل (OFF)`,
    `   - UPnP & DMZ & WAN Ping: معطّل (OFF)`,
    `   - Firewall & DoS Protection: مفعّل (ON)`,
    `   - AP / Client Isolation & 802.11w PMF: مفعّل (ON)`,
    `   - MAC Filter: القائمة البيضاء فقط (Allow List لأجهزتك فقط)`,
    `   - SIM PIN: مفعّل لحماية الشريحة`,
    `   - زر RESET: تأمين فيزيائي ضد العبث`,
    `تحذير: لا تشارك هذه الحزمة ولا ترفعها لأي موقع أو مستودع عام.`,
  ].join('\n');
}
