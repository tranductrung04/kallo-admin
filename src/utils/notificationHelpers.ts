import { NotificationItem, NotificationType, RouteId } from '../types/kallo';

export const FORBIDDEN_HEALTH_KEYS = new Set<string>([
  'weight',
  'weightkg',
  'targetweight',
  'height',
  'heightcm',
  'calories',
  'calorie',
  'bmi',
  'tdee',
  'bmr',
  'conditions',
  'allergies',
  'glucose',
  'blood',
]);

const PLACEHOLDER_REGEX = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g;
const TEMPLATE_CODE_REGEX = /^[A-Z][A-Z0-9_]{1,49}$/;
const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh';
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export type AdminReasonError = 'blank' | 'length' | 'repeated' | null;

/**
 * Extracts unique `{{key}}` placeholder names in order of appearance.
 */
export function extractPlaceholders(texts: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const text of texts) {
    if (!text) continue;
    const matches = text.matchAll(PLACEHOLDER_REGEX);
    for (const match of matches) {
      const key = match[1];
      if (!seen.has(key)) {
        seen.add(key);
        ordered.push(key);
      }
    }
  }
  return ordered;
}

/**
 * Finds any forbidden health placeholder keys in template texts or variable keys.
 */
export function findForbiddenPlaceholders(
  texts: Array<string | null | undefined>,
  variableKeys: string[] = []
): string[] {
  const found = new Set<string>();
  for (const key of extractPlaceholders(texts)) {
    if (FORBIDDEN_HEALTH_KEYS.has(key.toLowerCase())) {
      found.add(key);
    }
  }
  for (const key of variableKeys) {
    const trimmed = key.trim();
    if (trimmed && FORBIDDEN_HEALTH_KEYS.has(trimmed.toLowerCase())) {
      found.add(trimmed);
    }
  }
  return Array.from(found);
}

/**
 * Mirrors AdminNotificationSupport.renderText for live UI preview.
 */
export function renderNotificationTemplate(
  template: string,
  variables: Record<string, string> = {},
  sampleDisplayName = 'Minh Anh',
  maxLength?: number
): string {
  if (!template) return '';
  const rendered = template.replace(PLACEHOLDER_REGEX, (raw, key: string) => {
    if (key === 'displayName') {
      return sampleDisplayName.trim() || 'bạn';
    }
    if (Object.prototype.hasOwnProperty.call(variables, key) && variables[key] !== undefined && variables[key] !== '') {
      return variables[key];
    }
    return raw;
  });
  if (typeof maxLength === 'number' && maxLength >= 0 && rendered.length > maxLength) {
    return rendered.slice(0, maxLength);
  }
  return rendered;
}

/**
 * Validates admin audit reason matching AdminNotificationSupport.requireReason.
 */
export function validateAdminReason(reason: string): AdminReasonError {
  const trimmed = reason.trim();
  if (!trimmed) return 'blank';
  if (trimmed.length < 5 || trimmed.length > 500) return 'length';
  if (new Set(Array.from(trimmed)).size <= 1) return 'repeated';
  return null;
}

/**
 * Validates template code matching ^[A-Z][A-Z0-9_]{1,49}$.
 */
export function validateTemplateCode(code: string): boolean {
  return TEMPLATE_CODE_REGEX.test(code.trim());
}

/**
 * Converts a GMT+7 (Asia/Ho_Chi_Minh) date (YYYY-MM-DD) and time (HH:mm) to a UTC ISO string.
 */
export function buildVnInstantIso(dateStr: string, timeStr: string): string | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!dateMatch || !timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }

  const utcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0) - VN_OFFSET_MS;
  const check = new Date(utcMs + VN_OFFSET_MS);
  if (
    Number.isNaN(utcMs) ||
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return new Date(utcMs).toISOString();
}

/**
 * Converts a UTC ISO timestamp to GMT+7 YYYY-MM-DD and HH:mm for HTML date/time inputs.
 */
export function parseInstantToVnDateTime(iso?: string | null): { date: string; time: string } | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  const vn = new Date(ms + VN_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${vn.getUTCFullYear()}-${pad(vn.getUTCMonth() + 1)}-${pad(vn.getUTCDate())}`;
  const time = `${pad(vn.getUTCHours())}:${pad(vn.getUTCMinutes())}`;
  return { date, time };
}

/**
 * Formats an ISO timestamp in Asia/Ho_Chi_Minh timezone.
 */
export function formatDateTimeVn(iso: string | undefined | null, locale: 'vi' | 'en'): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  try {
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'vi-VN', {
      timeZone: VN_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(ms));
  } catch {
    return iso;
  }
}

/**
 * Formats relative time for the header notification bell.
 */
export function formatRelativeTime(iso: string, locale: 'vi' | 'en', nowMs = Date.now()): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '—';
  const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
  if (diffSec < 60) {
    return locale === 'en' ? 'Just now' : 'Vừa xong';
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return locale === 'en' ? `${diffMin}m ago` : `${diffMin} phút trước`;
  }
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) {
    return locale === 'en' ? `${diffHour}h ago` : `${diffHour} giờ trước`;
  }
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) {
    return locale === 'en' ? `${diffDay}d ago` : `${diffDay} ngày trước`;
  }
  return formatDateTimeVn(iso, locale);
}

/**
 * Generates an RFC 4122 v4 UUID suitable for `clientRequestId`.
 */
export function generateClientRequestId(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function classifyNotificationCategory(type: NotificationType): NotificationItem['category'] {
  switch (type) {
    case 'FOOD_SUBMISSION_APPROVED':
    case 'FOOD_SUBMISSION_REJECTED':
      return 'moderation';
    case 'BADGE_EARNED':
    case 'FRIEND_REQUEST':
    case 'FRIEND_OVERTAKE':
      return 'gamification';
    case 'CALORIE_OVER':
      return 'alert';
    case 'WATER_REMINDER':
    case 'MEAL_REMINDER':
      return 'reminder';
    case 'CHAT_REPLY':
    case 'SYSTEM':
    default:
      return 'system';
  }
}

export function resolveNotificationTargetRoute(
  type: NotificationType,
  data?: Record<string, unknown>
): RouteId | undefined {
  if (data && typeof data.campaignId === 'string' && data.campaignId.trim()) {
    return 'notifications';
  }
  switch (type) {
    case 'FOOD_SUBMISSION_APPROVED':
    case 'FOOD_SUBMISSION_REJECTED':
      return 'food-review';
    case 'BADGE_EARNED':
      return 'badges';
    case 'CALORIE_OVER':
    case 'WATER_REMINDER':
    case 'MEAL_REMINDER':
      return 'dashboard';
    case 'FRIEND_REQUEST':
    case 'FRIEND_OVERTAKE':
      return 'users';
    case 'SYSTEM':
    case 'CHAT_REPLY':
    default:
      return undefined;
  }
}
