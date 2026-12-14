export const BOOTSTRAP_ADMIN_EMAIL = 'abdurrahman21266057@gmail.com';

export const DEFAULT_POLICY = {
  id: 'reseller_terms',
  title: 'হালাল উপার্জন রিসেলার নীতিমালা',
  commissionRules:
    'গ্রাহকের অর্ডার সফলভাবে ডেলিভারি সম্পন্ন হলে প্রতিটি বই বা পণ্যের নির্ধারিত কমিশন রিসেলারের "পাওয়া" ব্যালেন্সে যোগ হবে। অ্যাডমিন বা ওয়ার্কার কর্তৃক পরিশোধের পর তা "পরিশোধিত" হিসেবে গণ্য হবে।',
  cancellationRules:
    'প্যাকেজিং শুরু হওয়ার আগে রিসেলার অর্ডার বাতিল করতে পারবেন। কাস্টমার অর্ডার গ্রহণ না করলে বা পার্সেল রিটার্ন হলে সেই অর্ডারের কমিশন বাতিল হবে।',
  returnDeliveryRules:
    'কাস্টমারের ভুলে বা রিসেলারের অসম্পূর্ণ তথ্যের কারণে পার্সেল রিটার্ন হলে ডেলিভারি চার্জ নীতিমালা অনুযায়ী সমন্বয় করা হবে। পণ্যে ত্রুটি থাকলে প্ল্যাটফর্ম ডেলিভারি চার্জ বহন করবে।',
  generalTerms:
    'সকল রিসেলারকে কাস্টমারের সঠিক নাম, সচল মোবাইল নম্বর ও পূর্ণ ঠিকানা দিতে হবে। ভুয়া অগ্রিম TrxID দিলে বা নীতিমালা ভঙ্গ করলে অ্যাকাউন্ট ব্লক করা হতে পারে।',
  version: 1,
};

export function normalizeDigits(input: string): string {
  const bn = '০১২৩৪৫৬৭৮৯';
  return input.replace(/[০-৯]/g, (d) => String(bn.indexOf(d)));
}

export function toBengaliDigits(input: number | string): string {
  const bn = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(input).replace(/\d/g, (d) => bn[Number(d)]);
}

export function formatTaka(amount: number): string {
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(amount || 0);
  return `৳${toBengaliDigits(formatted)}`;
}

export function validateBangladeshiPhone(raw: string): { valid: boolean; normalized: string } {
  const clean = normalizeDigits(raw).replace(/[\s\-()]/g, '');
  const stripped = clean.startsWith('+880')
    ? '0' + clean.slice(4)
    : clean.startsWith('880')
      ? '0' + clean.slice(3)
      : clean;
  const valid = /^01[3-9]\d{8}$/.test(stripped);
  return { valid, normalized: stripped };
}

export function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function formatDhakaDateTime(value: unknown): string {
  if (!value) return '—';
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    date = (value as { toDate: () => Date }).toDate();
  } else if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) date = d;
  }
  if (!date) return '—';
  return new Intl.DateTimeFormat('bn-BD', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function sanitizeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function downloadTextFile(filename: string, content: string, mimeType: string, withUtf8Bom = false): void {
  const payload = withUtf8Bom ? '\uFEFF' + content : content;
  const blob = new Blob([payload], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const ROLE_LABELS: Record<'admin' | 'worker' | 'reseller', string> = {
  admin: 'অ্যাডমিন',
  worker: 'ওয়ার্কার',
  reseller: 'রিসেলার',
};

export const STATUS_LABELS: Record<'active' | 'blocked' | 'removed', string> = {
  active: 'সক্রিয়',
  blocked: 'ব্লকড',
  removed: 'রিমুভড',
};
