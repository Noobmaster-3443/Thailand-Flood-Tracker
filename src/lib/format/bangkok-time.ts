/**
 * Timezone-safe Asia/Bangkok date and time formatters.
 * Uses hourCycle: 'h23' to guarantee 24-hour time without midnight being rendered as 24:xx.
 */

/**
 * Formats ISO timestamp to Asia/Bangkok time (HH:mm น.) gracefully.
 * Returns null if string is empty, null, or invalid.
 */
export function formatBangkokTime(isoString?: string | null): string | null {
  if (!isoString) return null;
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(d);
}

/**
 * Formats ISO timestamp to Asia/Bangkok date and time (d MMM HH:mm น.) gracefully.
 * Returns null if string is empty, null, or invalid.
 */
export function formatBangkokDateTime(isoString?: string | null): string | null {
  if (!isoString) return null;
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(d);
}

/**
 * Formats ISO timestamp into a human-friendly Thai relative string with exact Bangkok clock time.
 * Example: "เพิ่งอัปเดต (16:00 น.)", "เมื่อ 12 นาทีที่แล้ว (16:00 น.)", "วันนี้ 15:00 น.", "20 ธ.ค. 18:00 น."
 */
export function formatRelativeBangkokTime(isoString?: string | null): string | null {
  if (!isoString) return null;
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return null;

  const diffMs = Date.now() - d.getTime();
  const timeStr = formatBangkokTime(isoString);
  if (!timeStr) return null;

  if (diffMs < 60_000 && diffMs >= -60_000) {
    return `เพิ่งอัปเดต (${timeStr} น.)`;
  }
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin >= 1 && diffMin < 60) {
    return `เมื่อ ${diffMin} นาทีที่แล้ว (${timeStr} น.)`;
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours >= 1 && diffHours < 24) {
    const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
    const dateKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(d);
    if (todayKey === dateKey) {
      return `วันนี้ ${timeStr} น.`;
    }
  }
  const dtStr = formatBangkokDateTime(isoString);
  return dtStr ? `${dtStr} น.` : null;
}

/**
 * Formats rainfall number concisely: "2" instead of "2.0", keeps 1 decimal if fractional.
 */
export function formatRainMm(value?: number | null): string {
  const num = value ?? 0;
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

export const TELEMETRY_STALE_MS = 6 * 60 * 60 * 1000; // 6 hours
export const TELEMETRY_VERY_STALE_MS = 24 * 60 * 60 * 1000; // 24 hours
export const DAM_DAILY_STALE_MS = 36 * 60 * 60 * 1000; // 36 hours

/**
 * Parses timestamps from ThaiWater ("YYYY-MM-DD HH:mm:ss"), RID ("YYYY-MM-DD"),
 * or ISO strings into epoch ms in Asia/Bangkok timezone.
 */
export function parseBangkokTimestampMs(raw?: string | null): number | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;
  // Date-only (e.g. RID daily report "2026-12-25") -> assume 07:00 ICT morning report
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const ms = Date.parse(`${s}T07:00:00+07:00`);
    return Number.isFinite(ms) ? ms : null;
  }
  const normalized = s.replace(' ', 'T');
  const withTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized)
    ? normalized
    : `${normalized}+07:00`;
  const ms = Date.parse(withTz);
  return Number.isFinite(ms) ? ms : null;
}

export function evaluateDataFreshness(
  observedAt?: string | null,
  staleThresholdMs: number = TELEMETRY_STALE_MS,
  veryStaleThresholdMs: number = TELEMETRY_VERY_STALE_MS
): { status: 'LIVE' | 'STALE'; ageHours: number | null; isOverDay: boolean } {
  const ms = parseBangkokTimestampMs(observedAt);
  if (ms === null) {
    return { status: 'STALE', ageHours: null, isOverDay: false };
  }
  const ageMs = Math.max(0, Date.now() - ms);
  const ageHours = Math.round((ageMs / (60 * 60 * 1000)) * 10) / 10;
  return {
    status: ageMs >= staleThresholdMs ? 'STALE' : 'LIVE',
    ageHours,
    isOverDay: ageMs >= veryStaleThresholdMs,
  };
}

export function isTimestampOverAge(
  observedAt?: string | null,
  thresholdMs: number = TELEMETRY_VERY_STALE_MS
): boolean {
  const ms = parseBangkokTimestampMs(observedAt);
  if (ms === null) return false;
  return Date.now() - ms >= thresholdMs;
}
