// Real browser-native Cybersecurity Lab engines
// 1. Password Entropy & HIBP k-Anonymity (SHA-1 5-char prefix)
// 2. Phishing, Homograph & Punycode URL Threat Analyzer (offline)
// 3. Live Cloudflare DNS-over-HTTPS (DoH) & DNSSEC / SPF / DMARC / CAA Inspector
// 4. Live WebRTC Local IP Leak Scanner (RTCPeerConnection STUN/ICE)

export interface PasswordEntropyAnalysis {
  length: number;
  poolSize: number;
  keyspaceBits: number;
  shannonBits: number;
  effectiveBits: number;
  crackSeconds: number;
  crackTimeLabel: string;
  level: 'critical' | 'weak' | 'fair' | 'strong' | 'fortress';
  label: string;
}

function formatCrackTimeArabic(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'فوري (أقل من ثانية)';
  if (seconds < 1) return 'فوري (أقل من ثانية)';
  if (seconds < 60) return `${Math.round(seconds)} ثانية`;
  const minutes = seconds / 60;
  if (minutes < 60) return `${Math.round(minutes)} دقيقة`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.round(hours)} ساعة`;
  const days = hours / 24;
  if (days < 365) return `${Math.round(days)} يوم`;
  const years = days / 365.25;
  if (years < 100) return `${Math.round(years)} سنة`;
  if (years < 1_000_000) return `${Math.round(years / 100)} قرن`;
  if (years < 1_000_000_000) return 'ملايين السنين';
  return 'مليارات السنين (شبه مستحيل)';
}

export function analyzePasswordSecurity(password: string): PasswordEntropyAnalysis {
  if (!password) {
    return {
      length: 0,
      poolSize: 0,
      keyspaceBits: 0,
      shannonBits: 0,
      effectiveBits: 0,
      crackSeconds: 0,
      crackTimeLabel: 'فوري (فارغة)',
      level: 'critical',
      label: 'فارغة',
    };
  }

  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26;
  if (/[A-Z]/.test(password)) poolSize += 26;
  if (/[0-9]/.test(password)) poolSize += 10;
  if (/[^A-Za-z0-9]/.test(password)) poolSize += 33;
  if (poolSize === 0) poolSize = 10;

  const keyspaceBits = password.length * Math.log2(poolSize);

  // Shannon entropy across character frequencies
  const freq = new Map<string, number>();
  for (const ch of password) {
    freq.set(ch, (freq.get(ch) ?? 0) + 1);
  }
  let shannonPerChar = 0;
  for (const count of freq.values()) {
    const p = count / password.length;
    shannonPerChar -= p * Math.log2(p);
  }
  const shannonBits = shannonPerChar * password.length;
  const effectiveBits = Math.min(keyspaceBits, shannonBits * 1.35);

  // Offline cracking speed assumption: 10 billion guesses / sec (high-end GPU cluster)
  const guessesPerSec = 10_000_000_000;
  const cappedBits = Math.min(effectiveBits, 128);
  const crackSeconds = (2 ** cappedBits) / guessesPerSec;

  let level: PasswordEntropyAnalysis['level'] = 'critical';
  let label = 'ضعيفة جداً (خطر)';
  if (effectiveBits >= 85) {
    level = 'fortress';
    label = 'حصن سيبراني';
  } else if (effectiveBits >= 65) {
    level = 'strong';
    label = 'قوية';
  } else if (effectiveBits >= 48) {
    level = 'fair';
    label = 'متوسطة';
  } else if (effectiveBits >= 30) {
    level = 'weak';
    label = 'ضعيفة';
  }

  return {
    length: password.length,
    poolSize,
    keyspaceBits: Number(keyspaceBits.toFixed(1)),
    shannonBits: Number(shannonBits.toFixed(1)),
    effectiveBits: Number(effectiveBits.toFixed(1)),
    crackSeconds,
    crackTimeLabel: formatCrackTimeArabic(crackSeconds),
    level,
    label,
  };
}

export async function sha1Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-1', data);
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, '0')
  )
    .join('')
    .toUpperCase();
}

export function parseHibpRangeResponse(
  responseText: string,
  suffix: string
): number {
  const target = suffix.trim().toUpperCase();
  if (!target) return 0;
  const lines = responseText.split(/\r?\n/);
  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;
    const hashSuffix = line.slice(0, colonIdx).trim().toUpperCase();
    if (hashSuffix === target) {
      const count = Number.parseInt(line.slice(colonIdx + 1).trim(), 10);
      return Number.isFinite(count) && count > 0 ? count : 0;
    }
  }
  return 0;
}

export interface HibpCheckResult {
  breached: boolean;
  count: number;
  prefix: string;
}

export async function checkPasswordBreachHibp(
  password: string
): Promise<HibpCheckResult> {
  const hash = await sha1Hex(password);
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);

  const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
    method: 'GET',
    headers: { 'Add-Padding': 'true' },
  });
  if (!res.ok) {
    throw new Error(`HIBP HTTP ${res.status}`);
  }
  const text = await res.text();
  const count = parseHibpRangeResponse(text, suffix);
  return { breached: count > 0, count, prefix };
}

// ---------------------------------------------------------------------------
// 2. Phishing, Homograph & Punycode URL Threat Analyzer
// ---------------------------------------------------------------------------

export interface ThreatIndicator {
  severity: 'high' | 'medium' | 'info';
  title: string;
  detail: string;
}

export interface UrlThreatAnalysis {
  score: number; // 0 (safe) -> 100 (critical danger)
  level: 'safe' | 'suspicious' | 'dangerous';
  normalizedUrl: string;
  host: string;
  indicators: ThreatIndicator[];
}

const SUSPICIOUS_TLDS = [
  '.zip',
  '.mov',
  '.tk',
  '.ml',
  '.ga',
  '.cf',
  '.gq',
  '.top',
  '.xyz',
  '.click',
  '.loan',
  '.work',
  '.rest',
  '.support',
];

const BRAND_RULES: { keyword: string; official: string[] }[] = [
  { keyword: 'absher', official: ['absher.sa'] },
  { keyword: 'nafath', official: ['nafath.sa', 'iam.gov.sa'] },
  { keyword: 'alrajhi', official: ['alrajhibank.com.sa'] },
  { keyword: 'stc', official: ['stc.com.sa'] },
  { keyword: 'mobily', official: ['mobily.com.sa'] },
  { keyword: 'zain', official: ['sa.zain.com', 'zain.com'] },
  { keyword: 'paypal', official: ['paypal.com'] },
  { keyword: 'apple', official: ['apple.com', 'icloud.com'] },
  { keyword: 'microsoft', official: ['microsoft.com', 'live.com', 'office.com'] },
  { keyword: 'oppowifi', official: ['oppowifi.com'] },
];

const REDIRECT_PARAMS = ['redirect', 'url', 'next', 'return', 'goto', 'dest', 'target'];

function isOfficialDomain(host: string, officials: string[]): boolean {
  const clean = host.toLowerCase();
  return officials.some(
    (domain) => clean === domain || clean.endsWith(`.${domain}`)
  );
}

function isIpv4Literal(host: string): boolean {
  return /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host);
}

function isLocalHost(host: string): boolean {
  const clean = host.toLowerCase();
  return (
    clean === 'localhost' ||
    clean === '127.0.0.1' ||
    /^192\.168\./.test(clean) ||
    /^10\./.test(clean) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(clean)
  );
}

export function analyzeUrlThreat(rawUrl: string): UrlThreatAnalysis {
  const trimmed = rawUrl.trim();
  const indicators: ThreatIndicator[] = [];
  let score = 0;

  if (!trimmed) {
    return {
      score: 0,
      level: 'safe',
      normalizedUrl: '',
      host: '',
      indicators: [
        {
          severity: 'info',
          title: 'أدخل رابطاً للفحص',
          detail: 'اكتب أو الصق أي رابط مشبوه لتحليل مؤشرات التصيّد والانتحال محلياً.',
        },
      ],
    };
  }

  // Check dangerous executable schemes
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return {
      score: 95,
      level: 'dangerous',
      normalizedUrl: trimmed,
      host: 'غير صالح',
      indicators: [
        {
          severity: 'high',
          title: 'مخطط رابط خبيث (Executable Scheme)',
          detail: 'الروابط التي تبدأ بـ javascript: أو data: أو vbscript: قد تنفذ شيفرة ضارة (XSS) مباشرة.',
        },
      ],
    };
  }

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    return {
      score: 60,
      level: 'suspicious',
      normalizedUrl: trimmed,
      host: '',
      indicators: [
        {
          severity: 'high',
          title: 'صيغة رابط غير قياسية أو مشبوهة',
          detail: 'تعذّر تحليل الرابط بشكل سليم؛ قد يكون مشوّهاً لإخفاء وجهته الحقيقية.',
        },
      ],
    };
  }

  const host = parsed.hostname.toLowerCase();
  const hadExplicitHttp = /^http:\/\//i.test(trimmed);

  // Punycode / Homograph detection (both raw input & encoded URL.hostname)
  const rawAuthority = withProtocol.replace(/^https?:\/\//i, '').split(/[/?#]/)[0];
  const hasNonAsciiHost = /[^\x00-\x7F]/.test(rawAuthority);
  const hasPunycode = host.includes('xn--') || rawAuthority.toLowerCase().includes('xn--');

  if (hasPunycode || hasNonAsciiHost) {
    score += 45;
    indicators.push({
      severity: 'high',
      title: 'كشف انتحال حروف دولية (Punycode / Homograph)',
      detail: 'يستخدم النطاق ترميز xn-- أو أحرف غير لاتينية قد تخدع العين لتقليد مواقع موثوقة.',
    });
  }

  // @ userinfo credential deception
  if (parsed.username || parsed.password || rawAuthority.includes('@')) {
    score += 45;
    indicators.push({
      severity: 'high',
      title: 'خدعة الرمز @ لإخفاء النطاق الحقيقي',
      detail: `المتصفح يتجاهل كل ما قبل @ ويتجه فعلياً إلى النطاق: ${host}`,
    });
  }

  // Raw IPv4 literal
  if (isIpv4Literal(host)) {
    score += 30;
    indicators.push({
      severity: isLocalHost(host) ? 'info' : 'medium',
      title: isLocalHost(host)
        ? 'عنوان IP داخلي (شبكة محلية)'
        : 'استخدام عنوان IP مباشر بدلاً من نطاق رسمي',
      detail: isLocalHost(host)
        ? 'هذا العنوان يشير لجهاز داخل شبكتك المنزلية (مثل الراوتر).'
        : 'مواقع التصيّد غالباً تستخدم أرقام IP مباشرة لتجنب رصد النطاقات.',
    });
  }

  // Insecure HTTP on non-local host
  if (hadExplicitHttp && !isLocalHost(host)) {
    score += 15;
    indicators.push({
      severity: 'medium',
      title: 'اتصال غير مشفر (HTTP)',
      detail: 'يمكن لأي طرف على نفس الشبكة اعتراض البيانات أو حقن إعلانات/صفحات مزيفة.',
    });
  }

  // Excessive subdomains
  const labels = host.split('.').filter(Boolean);
  if (!isIpv4Literal(host) && labels.length >= 4) {
    score += 20;
    indicators.push({
      severity: 'medium',
      title: `تعدد مفرط في النطاقات الفرعية (${labels.length} أجزاء)`,
      detail: 'المهاجمون يضعون اسم الجهة الموثوقة في البداية ويخفون النطاق الخبيث في النهاية.',
    });
  }

  // Suspicious TLD
  const matchedTld = SUSPICIOUS_TLDS.find((tld) => host.endsWith(tld));
  if (matchedTld) {
    score += 20;
    indicators.push({
      severity: 'medium',
      title: `نطاق علوي عالي المخاطر (${matchedTld})`,
      detail: 'هذا الامتداد شائع جداً في حملات التصيّد الاحتيالي والروابط المؤقتة.',
    });
  }

  // Brand / Saudi & router typosquatting / impersonation check (in host or spoofed @ username)
  const lowerUsername = (parsed.username || '').toLowerCase();
  for (const rule of BRAND_RULES) {
    const inHost = host.includes(rule.keyword) && !isOfficialDomain(host, rule.official);
    const inUsername =
      lowerUsername.includes(rule.keyword) && !isOfficialDomain(host, rule.official);
    if (inHost || inUsername) {
      score += 35;
      indicators.push({
        severity: 'high',
        title: `انتحال محتمل لعلامة «${rule.keyword}»`,
        detail: inUsername
          ? `تم وضع اسم «${rule.keyword}» قبل الرمز @ لخداع المستخدم بينما النطاق الفعلي هو ${host} وليس (${rule.official.join('، ')}).`
          : `الرابط يحتوي على اسم العلامة لكنه ليس ضمن النطاق الرسمي (${rule.official.join('، ')}).`,
      });
      break;
    }
  }

  // Open-redirect query parameter check
  for (const param of REDIRECT_PARAMS) {
    const val = parsed.searchParams.get(param);
    if (val && /^https?:\/\//i.test(val)) {
      const targetIsHttp = /^http:\/\//i.test(val);
      score += targetIsHttp ? 25 : 15;
      indicators.push({
        severity: 'medium',
        title: `معامل إعادة توجيه (${param}=)`,
        detail: `قد يعيد الرابط توجيهك خارجياً إلى: ${val.slice(0, 64)}`,
      });
      break;
    }
  }

  const finalScore = Math.min(100, score);
  const level: UrlThreatAnalysis['level'] =
    finalScore >= 50 ? 'dangerous' : finalScore >= 20 ? 'suspicious' : 'safe';

  if (indicators.length === 0) {
    indicators.push({
      severity: 'info',
      title: 'لم تُرصد مؤشرات تصيّد واضحة',
      detail: 'النطاق يبدو نظيفاً وفق الفحص المحلي، مع التوصية الدائمة بالتحقق من الشهادة في المتصفح.',
    });
  }

  return {
    score: finalScore,
    level,
    normalizedUrl: parsed.href,
    host,
    indicators,
  };
}

// ---------------------------------------------------------------------------
// 3. Live Cloudflare DNS-over-HTTPS (DoH) & DNSSEC / Email Auth Inspector
// ---------------------------------------------------------------------------

interface DohAnswer {
  name: string;
  type: number;
  TTL: number;
  data: string;
}

interface DohJsonResponse {
  Status: number;
  AD?: boolean; // DNSSEC Authentic Data flag
  Answer?: DohAnswer[];
}

export interface DnsSecurityReport {
  domain: string;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  score: number; // 0..100
  dnssecValid: boolean;
  ipv4: string[];
  ipv6: string[];
  spfRecord: string | null;
  dmarcRecord: string | null;
  dmarcPolicy: string | null;
  caaRecords: string[];
  findings: string[];
}

export function extractCleanDomain(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return '';
  const withoutProto = trimmed.replace(/^https?:\/\//i, '');
  const host = withoutProto.split(/[/?#:]/)[0].replace(/\.+$/, '');
  return host;
}

async function queryCloudflareDoh(
  name: string,
  type: 'A' | 'AAAA' | 'TXT' | 'CAA'
): Promise<DohJsonResponse> {
  const url = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(
    name
  )}&type=${type}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/dns-json' },
  });
  if (!res.ok) {
    throw new Error(`DoH HTTP ${res.status}`);
  }
  return (await res.json()) as DohJsonResponse;
}

function stripTxtQuotes(raw: string): string {
  return raw.replace(/^"|"$/g, '').replace(/"\s+"/g, '');
}

export async function inspectDomainDnsSecurity(
  inputDomain: string
): Promise<DnsSecurityReport> {
  const domain = extractCleanDomain(inputDomain);
  if (
    !domain ||
    !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(
      domain
    )
  ) {
    throw new Error('اسم النطاق غير صالح — مثال صحيح: cloudflare.com');
  }

  const [aRes, aaaaRes, txtRes, dmarcRes, caaRes] = await Promise.all([
    queryCloudflareDoh(domain, 'A'),
    queryCloudflareDoh(domain, 'AAAA'),
    queryCloudflareDoh(domain, 'TXT'),
    queryCloudflareDoh(`_dmarc.${domain}`, 'TXT'),
    queryCloudflareDoh(domain, 'CAA'),
  ]);

  const ipv4 = (aRes.Answer ?? [])
    .filter((r) => r.type === 1)
    .map((r) => r.data);
  const ipv6 = (aaaaRes.Answer ?? [])
    .filter((r) => r.type === 28)
    .map((r) => r.data);

  const txtRecords = (txtRes.Answer ?? [])
    .filter((r) => r.type === 16)
    .map((r) => stripTxtQuotes(r.data));
  const spfRecord =
    txtRecords.find((r) => r.toLowerCase().startsWith('v=spf1')) ?? null;

  const dmarcRecords = (dmarcRes.Answer ?? [])
    .filter((r) => r.type === 16)
    .map((r) => stripTxtQuotes(r.data));
  const dmarcRecord =
    dmarcRecords.find((r) => r.toLowerCase().startsWith('v=dmarc1')) ?? null;
  const policyMatch = dmarcRecord?.match(/;\s*p\s*=\s*([a-z]+)/i);
  const dmarcPolicy = policyMatch ? policyMatch[1].toLowerCase() : null;

  const caaRecords = (caaRes.Answer ?? [])
    .filter((r) => r.type === 257)
    .map((r) => r.data);

  const dnssecValid = Boolean(aRes.AD || aaaaRes.AD || txtRes.AD);

  let score = 0;
  const findings: string[] = [];

  if (ipv4.length > 0 || ipv6.length > 0) {
    score += 10;
  } else {
    findings.push('لم تُرصد سجلات A أو AAAA نشطة لهذا النطاق.');
  }

  if (dnssecValid) {
    score += 30;
    findings.push('توقيع DNSSEC مفعّل ومتحقق (AD=true) — محصّن ضد تزوير DNS.');
  } else {
    findings.push('DNSSEC غير مفعّل — يُنصح بتفعيله لحماية النطاق من التلاعب.');
  }

  if (spfRecord) {
    score += 20;
    findings.push('سجل SPF موجود لحماية البريد من الانتحال.');
  } else {
    findings.push('لا يوجد سجل SPF لمنع إرسال رسائل مزيفة باسم النطاق.');
  }

  if (dmarcRecord) {
    if (dmarcPolicy === 'reject' || dmarcPolicy === 'quarantine') {
      score += 25;
      findings.push(`سجل DMARC قوي بسياسة صارمة (p=${dmarcPolicy}).`);
    } else {
      score += 12;
      findings.push(`سجل DMARC موجود لكن بسياسة مراقبة فقط (p=${dmarcPolicy ?? 'none'}).`);
    }
  } else {
    findings.push('لا يوجد سجل DMARC — يسهل انتحال البريد الإلكتروني للنطاق.');
  }

  if (caaRecords.length > 0) {
    score += 15;
    findings.push('سجل CAA مفعّل لتقييد الجهات المسموح لها بإصدار شهادات SSL.');
  } else {
    findings.push('سجل CAA غير موجود — يُفضّل إضافته لمنع إصدار شهادات SSL غير مصرح بها.');
  }

  let grade: DnsSecurityReport['grade'] = 'F';
  if (score >= 92) grade = 'A+';
  else if (score >= 80) grade = 'A';
  else if (score >= 65) grade = 'B';
  else if (score >= 50) grade = 'C';
  else if (score >= 30) grade = 'D';

  return {
    domain,
    grade,
    score,
    dnssecValid,
    ipv4,
    ipv6,
    spfRecord,
    dmarcRecord,
    dmarcPolicy,
    caaRecords,
    findings,
  };
}

// ---------------------------------------------------------------------------
// 4. Live WebRTC Local IP Leak Scanner (STUN/ICE)
// ---------------------------------------------------------------------------

export interface WebRtcLeakResult {
  verdict: 'protected' | 'private_leak' | 'unsupported';
  privateIps: string[];
  publicIps: string[];
  mdnsCount: number;
  summary: string;
}

function isPrivateIpAddress(ip: string): boolean {
  if (/^10\./.test(ip)) return true;
  if (/^192\.168\./.test(ip)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return true;
  if (/^169\.254\./.test(ip)) return true;
  if (/^127\./.test(ip)) return true;
  if (/^(fc|fd|fe80)/i.test(ip)) return true;
  return false;
}

export async function scanWebRtcLeak(
  timeoutMs = 2800
): Promise<WebRtcLeakResult> {
  if (
    typeof window === 'undefined' ||
    typeof window.RTCPeerConnection === 'undefined'
  ) {
    return {
      verdict: 'unsupported',
      privateIps: [],
      publicIps: [],
      mdnsCount: 0,
      summary: 'متصفحك يعطّل أو لا يدعم WebRTC — لا يوجد تسريب لعنوان IP عبره.',
    };
  }

  const privateSet = new Set<string>();
  const publicSet = new Set<string>();
  let mdnsCount = 0;

  await new Promise<void>((resolve) => {
    let finished = false;
    let pc: RTCPeerConnection | null = null;

    const done = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      if (pc) {
        try {
          pc.onicecandidate = null;
          pc.close();
        } catch {
          // ignore close errors
        }
      }
      resolve();
    };

    const timer = window.setTimeout(done, timeoutMs);

    try {
      pc = new window.RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      pc.createDataChannel('madar-leak-probe');

      pc.onicecandidate = (event) => {
        if (!event.candidate) {
          done();
          return;
        }
        const cand = event.candidate.candidate || '';
        if (/\.local\b/i.test(cand)) {
          mdnsCount += 1;
        }
        const ipv4Matches = cand.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) ?? [];
        for (const ip of ipv4Matches) {
          if (ip === '0.0.0.0') continue;
          if (isPrivateIpAddress(ip)) {
            privateSet.add(ip);
          } else {
            publicSet.add(ip);
          }
        }
        const ipv6Matches =
          cand.match(/\b(?:[a-f0-9]{1,4}:){2,7}[a-f0-9]{1,4}\b/gi) ?? [];
        for (const ip6 of ipv6Matches) {
          if (isPrivateIpAddress(ip6)) {
            privateSet.add(ip6);
          } else {
            publicSet.add(ip6);
          }
        }
      };

      pc.createOffer()
        .then((offer) => pc?.setLocalDescription(offer))
        .catch(() => done());
    } catch {
      done();
    }
  });

  const privateIps = Array.from(privateSet);
  const publicIps = Array.from(publicSet);

  if (privateIps.length > 0) {
    return {
      verdict: 'private_leak',
      privateIps,
      publicIps,
      mdnsCount,
      summary: `رُصد كشف مباشر لـ ${privateIps.length} عنوان IP داخلي عبر WebRTC! يُنصح بتقييد WebRTC أو استخدام متصفح يفرض mDNS.`,
    };
  }

  return {
    verdict: 'protected',
    privateIps,
    publicIps,
    mdnsCount,
    summary:
      mdnsCount > 0
        ? `ممتاز! متصفحك يخفي عنوانك الداخلي باستخدام عناوين mDNS المشوّشة (${mdnsCount} مرشح .local).`
        : 'ممتاز! لم يتم تسريب أي عنوان IP محلي خاص عبر WebRTC.',
  };
}
