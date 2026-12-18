const NAIRA = '\u20A6';

export function formatNumber(value: number | string | null | undefined, decimals = 0): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return '0';
  return new Intl.NumberFormat('en-NG', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

export function formatNaira(
  value: number | string | null | undefined,
  options: { compact?: boolean; decimals?: number } = {},
): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return `${NAIRA}0`;

  if (options.compact) {
    const abs = Math.abs(amount);
    if (abs >= 1_000_000_000) return `${NAIRA}${(amount / 1_000_000_000).toFixed(1)}b`;
    if (abs >= 1_000_000) return `${NAIRA}${(amount / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2)}m`;
    if (abs >= 1_000) return `${NAIRA}${(amount / 1_000).toFixed(0)}k`;
  }

  const decimals = options.decimals ?? (Math.abs(amount % 1) > 0.001 ? 2 : 0);
  return `${NAIRA}${formatNumber(amount, decimals)}`;
}

export function formatNairaParts(value: number | string | null | undefined) {
  const amount = Number(value ?? 0);
  return {
    symbol: NAIRA,
    whole: formatNumber(Math.floor(Math.abs(amount)), 0),
    kobo: Math.round((Math.abs(amount) % 1) * 100),
    negative: amount < 0,
  };
}

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(
  value: string | Date | null | undefined,
  style: 'short' | 'medium' | 'long' | 'dayMonth' = 'medium',
): string {
  const date = toDate(value);
  if (!date) return '—';
  if (style === 'short') {
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  }
  if (style === 'dayMonth') {
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'long' });
  }
  if (style === 'long') {
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(value: string | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return '—';
  return `${formatDate(date, 'short')} · ${date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function relativeDay(value: string | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return '—';
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((target - start) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  if (days > 1 && days < 7) return `In ${days} days`;
  if (days < -1 && days > -7) return `${Math.abs(days)} days ago`;
  return formatDate(date, 'short');
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function titleCase(value: string): string {
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function phoneHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function whatsappUrl(phone: string, text: string): string {
  const digits = phone.replace(/[^\d]/g, '').replace(/^0/, '234');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function percent(part: number, total: number): number {
  if (!total) return 0;
  return Math.max(0, Math.min(100, Math.round((part / total) * 100)));
}

export function methodLabel(method: string): string {
  return (
    {
      cash: 'Cash',
      transfer: 'Bank transfer',
      card: 'Card',
      pos: 'POS',
      ussd: 'USSD',
    }[method] ?? titleCase(method)
  );
}

export function paymentTypeLabel(type: string): string {
  return (
    {
      deposit: 'Initial deposit',
      instalment: 'Instalment',
      refund: 'Refund',
    }[type] ?? titleCase(type)
  );
}

export function documentTypeLabel(type: string): string {
  return (
    {
      passport: 'Passport',
      photo: 'Passport photo',
      other: 'Document',
    }[type] ?? titleCase(type)
  );
}

export function roleLabel(role: string): string {
  return (
    {
      admin: 'Administrator',
      manager: 'Manager',
      agent: 'Travel agent',
      accountant: 'Accountant',
    }[role] ?? titleCase(role)
  );
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysISO(days: number, from = new Date()): string {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export function startOfMonthISO(): string {
  const date = new Date();
  return new Date(date.getFullYear(), date.getMonth(), 1).toISOString().slice(0, 10);
}

export function truncate(value: string, length: number): string {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}

export function staffCode(id: number | null | undefined): string {
  return id ? `STF-${String(id).padStart(3, '0')}` : 'STF';
}

export function tagQrPayload(booking: {
  tag_number: string | null;
  client?: { name: string } | null;
  package?: { name: string } | null;
  departure_date: string | null;
  travellers_count: number;
}): string {
  return [
    'STEADFAST',
    booking.tag_number ?? '',
    booking.client?.name ?? '',
    booking.package?.name ?? '',
    booking.departure_date ?? '',
    String(booking.travellers_count),
  ].join('|');
}
