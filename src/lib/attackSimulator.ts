import type {
  AttackVectorResult,
  SecurityConfig,
  WifiConfig,
} from '../types/network.ts';

export function runAttackSimulation(
  wifi: WifiConfig,
  security: SecurityConfig,
  pinEnabled: boolean
): {
  results: AttackVectorResult[];
  blockedCount: number;
  totalCount: number;
  immunityPercent: number;
} {
  const isFactoryGateway =
    wifi.gatewayIp === '192.168.1.1' || wifi.gatewayIp === '192.168.0.1';
  const strongEncryption =
    wifi.encryption === 'WPA3-Personal' || wifi.encryption === 'WPA2/WPA3-Mixed';

  const results: AttackVectorResult[] = [
    {
      id: 'wps_pin',
      title: 'هجوم اختراق WPS PIN',
      category: 'مهاجمة نقطة الوصول',
      description: 'محاولة تخمين رمز WPS المكوّن من 8 أرقام لاستخراج كلمة مرور الواي فاي.',
      blocked: security.wpsDisabled,
      mitigation: security.wpsDisabled
        ? 'تم تعطيل بروتوكول WPS بالكامل وقطع مسار التخمين.'
        : 'يجب تعطيل WPS فوراً من صفحة الأمان وإعدادات الراوتر.',
      severity: 'critical',
    },
    {
      id: 'deauth_evil_twin',
      title: 'هجوم Deauth / Evil Twin',
      category: 'فصل الاتصال والانتحال',
      description:
        'إرسال حزم فصل قسرية لإخراج الأجهزة وجذبها نحو شبكة مزيفة مطابقة.',
      blocked: security.pmfEnabled && strongEncryption && wifi.hiddenSsid,
      mitigation:
        security.pmfEnabled && strongEncryption && wifi.hiddenSsid
          ? 'حماية إطارات الإدارة 802.11w (PMF) وتشفير WPA3 وإخفاء SSID صدّت الهجوم.'
          : 'يتطلب تفعيل 802.11w (PMF) مع WPA3/Mixed وإخفاء اسم الشبكة (SSID).',
      severity: 'critical',
    },
    {
      id: 'wan_admin',
      title: 'دخول من لوحة WAN البعيدة',
      category: 'اختراق عن بُعد',
      description: 'مسح المنافذ من الإنترنت ومحاولة الوصول إلى لوحة تحكم الراوتر خارجياً.',
      blocked: security.remoteAdminDisabled,
      mitigation: security.remoteAdminDisabled
        ? 'واجهة الإدارة البعيدة مغلقة ومقتصرة على الشبكة الداخلية فقط.'
        : 'عطّل الإدارة عن بُعد (Remote/WAN Admin) لإغلاق الباب أمام الفحص الخارجي.',
      severity: 'critical',
    },
    {
      id: 'default_creds',
      title: 'استغلال IP وكلمة سر المصنع',
      category: 'بيانات الملصق الافتراضية',
      description:
        'محاولة الوصول التلقائي لعنوان 192.168.1.1 وتجربة بيانات دخول المصنع الشائعة.',
      blocked: !isFactoryGateway && security.adminPasswordChanged && pinEnabled,
      mitigation:
        !isFactoryGateway && security.adminPasswordChanged && pinEnabled
          ? `تم تغيير البوابة إلى ${wifi.gatewayIp} وتأمين الإعدادات بقفل PIN وتغيير كلمة سر الإدارة.`
          : 'غيّر الـ Gateway IP من النطاق الافتراضي (مثل 192.168.88.1) وفعّل قفل PIN وغيّر كلمة مرور المدير.',
      severity: 'high',
    },
    {
      id: 'arp_spoof',
      title: 'تسميم ARP / التنصت الداخلي',
      category: 'هجوم داخل الشبكة المحلية',
      description:
        'محاولة جهاز مصاب أو دخيل اعتراض حركة البيانات بين الأجهزة والراوتر (MITM).',
      blocked: security.clientIsolationAndArp && security.macWhitelistEnabled,
      mitigation:
        security.clientIsolationAndArp && security.macWhitelistEnabled
          ? 'عزل الأجهزة (AP Isolation) وحماية ARP والقائمة البيضاء لـ MAC منعت التنصت الداخلي.'
          : 'فعّل عزل الأجهزة وحماية ARP مع القائمة البيضاء لعناوين MAC.',
      severity: 'high',
    },
    {
      id: 'upnp_dns',
      title: 'فتح منافذ UPnP وتزوير DNS',
      category: 'استغلال المنافذ والتوجيه',
      description:
        'توجيه طلبات التصفح نحو خوادم مزيفة وفتح منافذ خلفية صامتة عبر UPnP.',
      blocked: security.upnpDisabled && security.encryptedDnsEnabled,
      mitigation:
        security.upnpDisabled && security.encryptedDnsEnabled
          ? 'تم تعطيل UPnP وتشفير استعلامات النطاقات عبر DoH/DoT لمنع التزوير.'
          : 'عطّل UPnP وفعّل DNS المشفر (DoH/DoT) لتأمين حركة التصفح.',
      severity: 'high',
    },
  ];

  const blockedCount = results.filter((r) => r.blocked).length;
  const totalCount = results.length;
  const immunityPercent = Math.round((blockedCount / totalCount) * 100);

  return { results, blockedCount, totalCount, immunityPercent };
}
