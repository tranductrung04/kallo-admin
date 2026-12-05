import {
  ActivityCategory,
  ActivityTypeItem,
  AdminAuditLogItem,
  AdminBadgeRecipient,
  AdminBadgeRef,
  AdminBadgeStats,
  AdminGameAdjustmentItem,
  AdminPointsAdjustmentResult,
  AdminPointTransaction,
  AdminStreakAdjustmentResult,
  AdminStreakOverrideItem,
  AdminStreakSnapshot,
  AdminUserGameState,
  BadgeItem,
  BadgeRuleType,
  ChronicConditionItem,
  FoodItem,
  FoodSource,
  FoodSubmission,
  GameAdjustmentKind,
  GamificationOverview,
  GpsTrackingMode,
  IngredientItem,
  KalloUser,
  NotificationItem,
  PointSource,
  PushCampaignItem,
  PushCampaignStatus,
  StreakOverrideKind,
  SubmissionStatus,
  UserRole,
  UserStatus,
} from '../types/kallo';
import { BADGE_RULE_LABELS, isBadgeRuleType } from '../constants/badgeIcons';

export interface AuthUserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  initials: string;
}

export interface NormalizedPagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  raw: Record<string, unknown>;
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function buildApiUrl(baseUrl: string | undefined, path: string): string {
  const cleanBase = (baseUrl ?? '').trim().replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return cleanBase ? `${cleanBase}${cleanPath}` : cleanPath;
}

export function unwrapSpringPayload<T = unknown>(raw: unknown): T {
  if (!isRecord(raw)) return raw as T;
  if ('data' in raw && raw.data !== undefined && !('id' in raw && 'name' in raw)) {
    const looksLikeWrapper =
      'success' in raw ||
      'code' in raw ||
      'status' in raw ||
      'message' in raw ||
      'timestamp' in raw ||
      Object.keys(raw).length <= 2;
    if (looksLikeWrapper) {
      return raw.data as T;
    }
  }
  return raw as T;
}

const GENERIC_SPRING_MESSAGES = new Set([
  'no message available',
  'bad request',
  'unauthorized',
  'forbidden',
  'not found',
  'method not allowed',
  'conflict',
  'unprocessable entity',
  'too many requests',
  'internal server error',
  'bad gateway',
  'service unavailable',
  'gateway timeout',
]);

function isGenericSpringPhrase(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return !normalized || GENERIC_SPRING_MESSAGES.has(normalized);
}

export function extractSpringErrorMessage(raw: unknown, status: number): string {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (!isRecord(raw)) return `HTTP ${status}`;

  if (typeof raw.detail === 'string' && raw.detail.trim() && !isGenericSpringPhrase(raw.detail)) {
    return raw.detail.trim();
  }
  if (typeof raw.message === 'string' && raw.message.trim() && !isGenericSpringPhrase(raw.message)) {
    return raw.message.trim();
  }

  if (Array.isArray(raw.errors) && raw.errors.length > 0) {
    const msgs = raw.errors
      .map((item) => {
        if (typeof item === 'string') return item;
        if (isRecord(item)) {
          return String(item.defaultMessage ?? item.message ?? item.error ?? '').trim();
        }
        return '';
      })
      .filter(Boolean);
    if (msgs.length > 0) return msgs.join('; ');
  }

  if (isRecord(raw.errors)) {
    const msgs = Object.entries(raw.errors)
      .map(([k, v]) => `${k}: ${String(v)}`)
      .filter(Boolean);
    if (msgs.length > 0) return msgs.join('; ');
  }

  if (typeof raw.error === 'string' && raw.error.trim()) return raw.error.trim();
  if (typeof raw.detail === 'string' && raw.detail.trim()) return raw.detail.trim();
  if (typeof raw.message === 'string' && raw.message.trim()) return raw.message.trim();
  if (typeof raw.title === 'string' && raw.title.trim()) return raw.title.trim();
  return `HTTP ${status}`;
}

export function deriveInitials(name: string, email = ''): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0].length >= 2) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  if (email.trim()) {
    return email.trim().slice(0, 2).toUpperCase();
  }
  return 'AD';
}

export function normalizeAuthUser(rawUser: unknown): AuthUserProfile {
  const u = isRecord(rawUser) ? rawUser : {};
  const rawName = [u.name, u.displayName, u.fullName, u.username].find(
    (v): v is string => typeof v === 'string' && v.trim().length > 0
  );
  const name = rawName ? rawName.trim() : 'Admin';
  const email = typeof u.email === 'string' ? u.email : '';
  const roleRaw = String(u.role ?? 'ADMIN').toUpperCase();
  const role: UserRole = roleRaw === 'USER' ? 'USER' : 'ADMIN';
  const statusRaw = String(u.status ?? 'active').toLowerCase();
  const status: UserStatus = statusRaw === 'locked' ? 'locked' : 'active';
  const initials =
    typeof u.initials === 'string' && u.initials.trim()
      ? u.initials.trim()
      : deriveInitials(name, email);

  return {
    id: String(u.id ?? 'ADMIN'),
    name,
    email,
    role,
    status,
    initials,
  };
}

export function normalizeAuthResult(raw: unknown): { token: string; user: AuthUserProfile } {
  const payload = unwrapSpringPayload<unknown>(raw);
  const obj = isRecord(payload) ? payload : {};
  const token = String(obj.token ?? obj.accessToken ?? obj.jwt ?? '');
  const rawUser = obj.user ?? obj.admin ?? obj.profile ?? obj;
  return {
    token,
    user: normalizeAuthUser(rawUser),
  };
}

export function normalizeListResult<T>(raw: unknown): T[] {
  const payload = unwrapSpringPayload<unknown>(raw);
  if (Array.isArray(payload)) return payload as T[];
  if (isRecord(payload)) {
    if (Array.isArray(payload.items)) return payload.items as T[];
    if (Array.isArray(payload.content)) return payload.content as T[];
    if (Array.isArray(payload.list)) return payload.list as T[];
    if (Array.isArray(payload.data)) return payload.data as T[];
  }
  return [];
}

export function normalizePagedResult<T>(
  raw: unknown,
  fallbackPage = 1,
  fallbackPageSize = 50
): NormalizedPagedResult<T> {
  const payload = unwrapSpringPayload<unknown>(raw);
  if (Array.isArray(payload)) {
    const items = payload as T[];
    return {
      items,
      total: items.length,
      page: fallbackPage,
      pageSize: items.length || fallbackPageSize,
      totalPages: 1,
      raw: {},
    };
  }

  const obj = isRecord(payload) ? payload : {};
  const isSpringPage = Array.isArray(obj.content);
  const items = (
    Array.isArray(obj.items)
      ? obj.items
      : isSpringPage
        ? obj.content
        : Array.isArray(obj.data)
          ? obj.data
          : []
  ) as T[];

  const total = Number(obj.total ?? obj.totalElements ?? items.length) || 0;
  const pageSize = Number(obj.pageSize ?? obj.size ?? fallbackPageSize) || fallbackPageSize;
  const page =
    typeof obj.page === 'number'
      ? obj.page
      : isSpringPage && typeof obj.number === 'number'
        ? obj.number + 1
        : fallbackPage;
  const totalPages =
    Number(obj.totalPages) || Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages,
    raw: obj,
  };
}

export function normalizeEntityResult<T>(raw: unknown, wrapperKeys: string[]): T {
  const payload = unwrapSpringPayload<unknown>(raw);
  if (isRecord(payload)) {
    for (const key of wrapperKeys) {
      if (key in payload && payload[key] !== undefined) {
        return payload[key] as T;
      }
    }
  }
  return payload as T;
}

function formatDateShort(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return '—';
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  return trimmed;
}

export function normalizeKalloUser(raw: unknown): KalloUser {
  const u = isRecord(raw) ? raw : {};
  const email = typeof u.email === 'string' ? u.email : '';
  const rawName = [u.name, u.displayName, u.fullName, u.username].find(
    (v): v is string => typeof v === 'string' && v.trim().length > 0
  );
  const name = rawName ? rawName.trim() : email || 'User';
  const roleRaw = String(u.role ?? 'USER').toUpperCase();
  const role: UserRole = roleRaw === 'ADMIN' ? 'ADMIN' : 'USER';
  const statusRaw = String(u.status ?? 'ACTIVE').toUpperCase();
  const status: UserStatus = statusRaw === 'LOCKED' || statusRaw === 'DISABLED' ? 'locked' : 'active';
  const providerRaw = String(u.provider ?? u.authProvider ?? 'EMAIL').toUpperCase();
  const provider = providerRaw === 'GOOGLE' || Boolean(u.googleLinked) ? 'google' : 'email';
  const verified = Boolean(u.verified ?? u.emailVerified ?? false);

  return {
    id: String(u.id ?? ''),
    name,
    email,
    phone: typeof u.phone === 'string' ? u.phone : '',
    avatar: typeof u.avatar === 'string' ? u.avatar : typeof u.avatarUrl === 'string' ? u.avatarUrl : undefined,
    initials: typeof u.initials === 'string' && u.initials.trim() ? u.initials.trim() : deriveInitials(name, email),
    avatarBg: typeof u.avatarBg === 'string' && u.avatarBg ? u.avatarBg : 'bg-primary-fixed',
    avatarText: typeof u.avatarText === 'string' && u.avatarText ? u.avatarText : 'text-primary',
    provider,
    verified,
    role,
    status,
    goal: typeof u.goal === 'string' && u.goal ? u.goal : '—',
    tdee: Number(u.tdee ?? 0) || 0,
    kPoints: Number(u.kPoints ?? u.points ?? 0) || 0,
    createdAt: formatDateShort(u.createdAt),
    lastLogin: formatDateShort(u.lastLogin ?? u.lastLoginAt ?? u.createdAt),
    securityLevel: typeof u.securityLevel === 'string' && u.securityLevel ? u.securityLevel : verified ? 'Standard' : 'Unverified',
    twoFactorEnabled: Boolean(u.twoFactorEnabled ?? false),
    sessions: Array.isArray(u.sessions) ? u.sessions : [],
    auditLogs: Array.isArray(u.auditLogs) ? u.auditLogs : [],
  };
}

export function normalizeFoodItem(raw: unknown): FoodItem {
  const f = isRecord(raw) ? raw : {};
  const sourceRaw = String(f.source ?? 'SYSTEM').toUpperCase();
  const source: FoodSource =
    sourceRaw === 'USER'
      ? 'user'
      : sourceRaw === 'BARCODE' || sourceRaw === 'OPEN_FOOD_FACTS'
        ? 'barcode'
        : 'system';

  return {
    id: String(f.id ?? ''),
    name: String(f.name ?? ''),
    englishName: typeof f.englishName === 'string' ? f.englishName : undefined,
    category: String(f.category ?? 'OTHER'),
    source,
    barcode: typeof f.barcode === 'string' ? f.barcode : undefined,
    price:
      typeof f.price === 'number'
        ? f.price
        : typeof f.referencePriceVnd === 'number'
          ? f.referencePriceVnd
          : undefined,
    image: String(f.image ?? f.imageUrl ?? ''),
    portionLabel: String(f.portionLabel ?? f.defaultServingName ?? '100g'),
    portionGrams: Number(f.portionGrams ?? f.defaultServingGrams ?? 100) || 100,
    kcalPer100g: Number(f.kcalPer100g ?? f.caloriesPer100g ?? f.caloriesPerServing ?? 0) || 0,
    proteinPer100g: Number(f.proteinPer100g ?? 0) || 0,
    carbPer100g: Number(f.carbPer100g ?? f.carbsPer100g ?? 0) || 0,
    fatPer100g: Number(f.fatPer100g ?? 0) || 0,
    fiberPer100g: Number(f.fiberPer100g ?? 0) || 0,
    sodiumPer100g: Number(f.sodiumPer100g ?? 0) || 0,
    meals: Array.isArray(f.meals) ? f.meals : [],
    allergens: Array.isArray(f.allergens) ? f.allergens : [],
    ingredients: Array.isArray(f.ingredients) ? f.ingredients : [],
    hidden: Boolean(f.hidden ?? false),
    isDraft: typeof f.isDraft === 'boolean' ? f.isDraft : undefined,
    updatedAt: formatDateShort(f.updatedAt ?? f.createdAt),
  };
}

export function normalizeFoodSubmission(raw: unknown): FoodSubmission {
  const s = isRecord(raw) ? raw : {};
  const statusRaw = String(s.status ?? 'PENDING').toLowerCase();
  const status: SubmissionStatus =
    statusRaw === 'approved' ? 'approved' : statusRaw === 'rejected' ? 'rejected' : 'pending';

  return {
    id: String(s.id ?? ''),
    foodName: String(s.foodName ?? s.name ?? ''),
    category: String(s.category ?? 'OTHER'),
    submitterName: String(s.submitterName ?? s.userDisplayName ?? 'User'),
    submitterId: String(s.submitterId ?? s.userId ?? ''),
    submitterAvatar: String(s.submitterAvatar ?? ''),
    submittedAt: formatDateShort(s.submittedAt ?? s.createdAt),
    aiConfidence: Number(s.aiConfidence ?? 0) || 0,
    image: String(s.image ?? s.imageUrl ?? ''),
    portionLabel: String(s.portionLabel ?? s.defaultServingName ?? '100g'),
    portionGrams: Number(s.portionGrams ?? s.defaultServingGrams ?? 100) || 100,
    kcal: Number(s.kcal ?? s.caloriesPerServing ?? 0) || 0,
    protein: Number(s.protein ?? s.proteinPer100g ?? 0) || 0,
    carb: Number(s.carb ?? s.carbsPer100g ?? 0) || 0,
    fat: Number(s.fat ?? s.fatPer100g ?? 0) || 0,
    fiber: Number(s.fiber ?? s.fiberPer100g ?? 0) || 0,
    sodium: Number(s.sodium ?? s.sodiumPer100g ?? 0) || 0,
    ingredients: Array.isArray(s.ingredients) ? s.ingredients : [],
    duplicateWarning: isRecord(s.duplicateWarning) ? (s.duplicateWarning as FoodSubmission['duplicateWarning']) : undefined,
    status,
    rejectReason: typeof s.rejectReason === 'string' ? s.rejectReason : undefined,
    reviewerNote: typeof s.reviewerNote === 'string' ? s.reviewerNote : undefined,
  };
}

export function normalizeIngredientItem(raw: unknown): IngredientItem {
  const i = isRecord(raw) ? raw : {};
  return {
    id: String(i.id ?? ''),
    name: String(i.name ?? i.code ?? ''),
    group: String(i.group ?? i.code ?? 'Chung'),
    unit: String(i.unit ?? '100g'),
    kcal: Number(i.kcal ?? i.caloriesPer100g ?? 0) || 0,
    protein: Number(i.protein ?? i.proteinPer100g ?? 0) || 0,
    carb: Number(i.carb ?? i.carbsPer100g ?? 0) || 0,
    fat: Number(i.fat ?? i.fatPer100g ?? 0) || 0,
    fiber: Number(i.fiber ?? i.fiberPer100g ?? 0) || 0,
    sodium: Number(i.sodium ?? i.sodiumPer100g ?? 0) || 0,
    isAllergen: Boolean(i.isAllergen ?? false),
    allergens: Array.isArray(i.allergens) ? i.allergens : [],
    active: Boolean(i.active ?? i.isActive ?? true),
    usedInDishes: Number(i.usedInDishes ?? i.usageCount ?? 0) || 0,
  };
}

const BACKEND_ACTIVITY_CATEGORY_MAP: Record<string, ActivityCategory> = {
  WALKING: 'Đi bộ',
  RUNNING: 'Chạy',
  CYCLING: 'Đạp xe',
  SWIMMING: 'Bơi',
  GYM: 'Gym',
  CARDIO: 'Gym',
  MIND_BODY: 'Thân và tâm',
  SPORT: 'Thể thao',
  SPORTS: 'Thể thao',
  OTHER: 'Thể thao',
};

export function normalizeActivityTypeItem(raw: unknown): ActivityTypeItem {
  const a = isRecord(raw) ? raw : {};
  const code = String(a.code ?? a.id ?? '');
  const name = String(a.name ?? a.nameVi ?? code ?? 'Activity');
  const englishName = String(a.englishName ?? a.nameEn ?? '');
  const rawCat = String(a.category ?? 'OTHER');
  const category: ActivityCategory =
    BACKEND_ACTIVITY_CATEGORY_MAP[rawCat.toUpperCase()] ??
    (rawCat as ActivityCategory);
  const gpsMode: GpsTrackingMode =
    a.gpsMode === 'gps' || a.gpsMode === 'laps' || a.gpsMode === 'none'
      ? a.gpsMode
      : a.hasDistance
        ? category === 'Bơi'
          ? 'laps'
          : 'gps'
        : 'none';

  return {
    id: String(a.id ?? code),
    code,
    name,
    englishName,
    category,
    image: typeof a.image === 'string' ? a.image : typeof a.imageUrl === 'string' ? a.imageUrl : undefined,
    metLight: Number(a.metLight ?? 0) || 0,
    metModerate: Number(a.metModerate ?? 0) || 0,
    metVigorous: Number(a.metVigorous ?? 0) || 0,
    gpsMode,
    displayOrder: Number(a.displayOrder ?? a.sortOrder ?? 0) || 0,
    icon: String(a.icon ?? 'activity'),
    iconBg: String(a.iconBg ?? 'bg-primary-fixed'),
    iconColor: String(a.iconColor ?? 'text-primary'),
    categoryBg: String(a.categoryBg ?? 'bg-surface-container'),
    categoryColor: String(a.categoryColor ?? 'text-on-surface-variant'),
    active: Boolean(a.active ?? true),
  };
}

export function normalizeChronicConditionItem(raw: unknown): ChronicConditionItem {
  const c = isRecord(raw) ? raw : {};
  const hasRules = Boolean(c.hasMenuRules ?? false);
  return {
    id: String(c.id ?? c.code ?? ''),
    code: String(c.code ?? ''),
    name: String(c.name ?? c.code ?? ''),
    description: String(c.description ?? ''),
    badgeText: String(c.badgeText ?? (hasRules ? 'Có quy tắc thực đơn' : 'Danh mục chuẩn')),
    badgeTone:
      c.badgeTone === 'danger' || c.badgeTone === 'secondary' || c.badgeTone === 'neutral'
        ? c.badgeTone
        : hasRules
          ? 'secondary'
          : 'neutral',
    secondaryBadge: typeof c.secondaryBadge === 'string' ? c.secondaryBadge : undefined,
    highlightText: String(c.highlightText ?? (c.menuRuleEffect ? String(c.menuRuleEffect) : '—')),
    highlightIcon: String(c.highlightIcon ?? 'shield'),
    highlightTone:
      c.highlightTone === 'primary' ||
      c.highlightTone === 'tertiary' ||
      c.highlightTone === 'danger' ||
      c.highlightTone === 'neutral'
        ? c.highlightTone
        : 'primary',
    affectedUsers: Number(c.affectedUsers ?? c.userCount ?? 0) || 0,
    sodiumLimitMg: typeof c.sodiumLimitMg === 'number' ? c.sodiumLimitMg : undefined,
    active: Boolean(c.active ?? true),
  };
}

export function normalizeBadgeItem(raw: unknown): BadgeItem {
  const b = isRecord(raw) ? raw : {};
  const rawRule = String(b.ruleType ?? '').trim().toUpperCase();
  const ruleType: BadgeRuleType = isBadgeRuleType(rawRule) ? rawRule : 'STREAK_DAYS';
  const threshold =
    typeof b.threshold === 'number' && Number.isFinite(b.threshold) ? b.threshold : 1;
  return {
    id: String(b.id ?? ''),
    name: String(b.name ?? ''),
    description: String(b.description ?? ''),
    ruleType,
    ruleLabel:
      typeof b.ruleLabel === 'string' && b.ruleLabel.trim()
        ? b.ruleLabel
        : BADGE_RULE_LABELS[ruleType],
    threshold: ruleType === 'FIRST_LOG' ? 1 : threshold,
    kPoints: Number(b.kPoints ?? b.points ?? 0) || 0,
    displayOrder: Number(b.displayOrder ?? b.sortOrder ?? 0) || 0,
    earnedCount: Number(b.earnedCount ?? 0) || 0,
    active: Boolean(b.active ?? true),
    locked: typeof b.locked === 'boolean' ? b.locked : undefined,
    version: typeof b.version === 'number' ? b.version : undefined,
  };
}

function toNonNegativeInt(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? Math.trunc(num) : 0;
}

export function normalizeGamificationOverview(raw: unknown): GamificationOverview {
  const payload = unwrapSpringPayload<unknown>(raw);
  const obj = isRecord(payload) ? payload : {};
  const rawBadges = isRecord(obj.badges) ? obj.badges : {};
  const rawTopBadges = Array.isArray(obj.topBadges) ? obj.topBadges : [];
  const rawAwardsByDay = Array.isArray(obj.badgeAwardsByDay) ? obj.badgeAwardsByDay : [];

  return {
    asOf: typeof obj.asOf === 'string' ? obj.asOf : undefined,
    badges: {
      total: toNonNegativeInt(rawBadges.total),
      active: toNonNegativeInt(rawBadges.active),
      awardedTotal: toNonNegativeInt(rawBadges.awardedTotal),
      awardedInPeriod: toNonNegativeInt(rawBadges.awardedInPeriod),
    },
    topBadges: rawTopBadges
      .filter(isRecord)
      .map((item) => ({
        id: String(item.id ?? ''),
        name: String(item.name ?? ''),
        earnedCount: toNonNegativeInt(item.earnedCount),
      })),
    badgeAwardsByDay: rawAwardsByDay
      .filter(isRecord)
      .map((item) => ({
        date: String(item.date ?? item.day ?? ''),
        count: toNonNegativeInt(item.count ?? item.value),
      })),
  };
}

export function normalizePushCampaignItem(raw: unknown): PushCampaignItem {
  const p = isRecord(raw) ? raw : {};
  const rawStatus = String(p.status ?? 'DRAFT').toUpperCase();
  const status: PushCampaignStatus =
    rawStatus === 'SENT' || rawStatus === 'COMPLETED'
      ? 'sent'
      : rawStatus === 'SCHEDULED'
        ? 'scheduled'
        : rawStatus === 'FAILED'
          ? 'failed'
          : 'draft';
  const recipientsCount = Number(p.recipientsCount ?? p.targetedUsers ?? p.estimatedUsers ?? 0) || 0;
  const readCount = Number(p.liveReadCount ?? 0) || 0;
  const readRate =
    typeof p.readRate === 'number'
      ? p.readRate
      : recipientsCount > 0 && readCount > 0
        ? Math.round((readCount / recipientsCount) * 100)
        : null;

  return {
    id: String(p.id ?? ''),
    title: String(p.title ?? p.titleVi ?? p.titleEn ?? p.name ?? ''),
    body: String(p.body ?? p.bodyVi ?? p.bodyEn ?? ''),
    audienceLabel: String(p.audienceLabel ?? 'Tất cả người dùng'),
    audienceKey:
      p.audienceKey === 'all' ||
      p.audienceKey === 'vip' ||
      p.audienceKey === 'diabetes' ||
      p.audienceKey === 'bp' ||
      p.audienceKey === 'inactive' ||
      p.audienceKey === 'custom'
        ? p.audienceKey
        : 'all',
    audienceBadgeCls: String(p.audienceBadgeCls ?? 'bg-surface-container text-on-surface-variant'),
    timeDisplay: formatDateShort(p.timeDisplay ?? p.scheduledAt ?? p.completedAt ?? p.createdAt),
    timeSubtext: String(p.timeSubtext ?? ''),
    recipientsCount,
    recipientsSubtext: String(p.recipientsSubtext ?? ''),
    readRate,
    readCountText: typeof p.readCountText === 'string' ? p.readCountText : undefined,
    status,
    icon: String(p.icon ?? 'bell'),
    iconBg: String(p.iconBg ?? 'bg-primary-fixed'),
    iconColor: String(p.iconColor ?? 'text-primary'),
    deepLink: String(p.deepLink ?? ''),
    bannerImage: typeof p.bannerImage === 'string' ? p.bannerImage : undefined,
  };
}

export function normalizeNotificationItem(raw: unknown): NotificationItem {
  const n = isRecord(raw) ? raw : {};
  return {
    id: String(n.id ?? ''),
    title: String(n.title ?? ''),
    message: String(n.message ?? n.body ?? ''),
    category:
      n.category === 'moderation' ||
      n.category === 'security' ||
      n.category === 'system' ||
      n.category === 'gamification'
        ? n.category
        : 'system',
    timeAgo: String(n.timeAgo ?? formatDateShort(n.createdAt)),
    read: Boolean(n.read ?? n.isRead ?? false),
    targetRoute: typeof n.targetRoute === 'string' ? (n.targetRoute as NotificationItem['targetRoute']) : undefined,
  };
}

function classifyAuditActionTone(action: string): AdminAuditLogItem['actionTone'] {
  const upper = action.toUpperCase();
  if (/(DISABLED|HIDDEN|REJECTED|REVOKED|CANCELLED)/.test(upper)) return 'danger';
  if (/(CREATED|ENABLED|RESTORED|APPROVED|VERIFIED|SENT|IMPORTED)/.test(upper)) return 'success';
  if (/(STATUS_CHANGED|ROLE_CHANGED|ADJUSTED|SCHEDULED)/.test(upper)) return 'warning';
  return 'info';
}

export function normalizeAdminAuditLogItem(raw: unknown): AdminAuditLogItem {
  const a = isRecord(raw) ? raw : {};
  const action = String(a.action ?? '').trim().toUpperCase();
  const targetType = String(a.targetType ?? '').trim().toUpperCase();

  return {
    id: String(a.id ?? ''),
    actorId: String(a.actorId ?? ''),
    action,
    actionTone: classifyAuditActionTone(action),
    targetType,
    targetId: typeof a.targetId === 'string' && a.targetId ? a.targetId : undefined,
    targetKey: typeof a.targetKey === 'string' && a.targetKey ? a.targetKey : undefined,
    reason: typeof a.reason === 'string' && a.reason.trim() ? a.reason.trim() : undefined,
    ipAddress: typeof a.ipAddress === 'string' && a.ipAddress.trim() ? a.ipAddress.trim() : undefined,
    createdAt: typeof a.createdAt === 'string' ? a.createdAt : '',
  };
}

function toSignedInt(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) ? Math.trunc(num) : 0;
}

function toFiniteNumber(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function normalizeGameAdjustmentKind(raw: unknown): GameAdjustmentKind {
  const upper = String(raw ?? '').trim().toUpperCase();
  if (
    upper === 'POINTS' ||
    upper === 'STREAK_GRANT' ||
    upper === 'STREAK_REVOKE' ||
    upper === 'STREAK_CLEAR'
  ) {
    return upper;
  }
  return 'POINTS';
}

function normalizeStreakSnapshot(raw: unknown): AdminStreakSnapshot {
  const s = isRecord(raw) ? raw : {};
  return {
    current: toNonNegativeInt(s.current),
    longest: toNonNegativeInt(s.longest),
    lastCompletedDate:
      typeof s.lastCompletedDate === 'string' && s.lastCompletedDate ? s.lastCompletedDate : undefined,
  };
}

function normalizeBadgeRefList(raw: unknown): AdminBadgeRef[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((item) => ({
    id: String(item.id ?? ''),
    name: String(item.name ?? ''),
  }));
}

export function normalizeAdminBadgeStats(raw: unknown): AdminBadgeStats {
  const payload = unwrapSpringPayload<unknown>(raw);
  const s = isRecord(payload) ? payload : {};
  const rawEarnedByDay = Array.isArray(s.earnedByDay) ? s.earnedByDay : [];

  return {
    badgeId: String(s.badgeId ?? ''),
    asOf: typeof s.asOf === 'string' ? s.asOf : undefined,
    earnedCount: toNonNegativeInt(s.earnedCount),
    earnedInPeriod: toNonNegativeInt(s.earnedInPeriod),
    activeUsers: toNonNegativeInt(s.activeUsers),
    holderRate: Math.max(0, toFiniteNumber(s.holderRate)),
    firstEarnedAt: typeof s.firstEarnedAt === 'string' && s.firstEarnedAt ? s.firstEarnedAt : undefined,
    lastEarnedAt: typeof s.lastEarnedAt === 'string' && s.lastEarnedAt ? s.lastEarnedAt : undefined,
    pointsAwarded: toNonNegativeInt(s.pointsAwarded),
    earnedByDay: rawEarnedByDay.filter(isRecord).map((item) => ({
      date: String(item.date ?? item.day ?? ''),
      count: toNonNegativeInt(item.count ?? item.value),
    })),
  };
}

export function normalizeAdminBadgeRecipient(raw: unknown): AdminBadgeRecipient {
  const r = isRecord(raw) ? raw : {};
  return {
    userId: String(r.userId ?? r.id ?? ''),
    displayName: String(r.displayName ?? r.name ?? ''),
    email: String(r.email ?? ''),
    earnedAt: typeof r.earnedAt === 'string' ? r.earnedAt : '',
  };
}

export function normalizeAdminPointTransaction(raw: unknown): AdminPointTransaction {
  const t = isRecord(raw) ? raw : {};
  const srcRaw = String(t.sourceType ?? '').trim().toUpperCase();
  const sourceType: PointSource = srcRaw === 'ADMIN_ADJUSTMENT' ? 'ADMIN_ADJUSTMENT' : 'BADGE';

  return {
    id: String(t.id ?? ''),
    points: toSignedInt(t.points),
    sourceType,
    sourceId: typeof t.sourceId === 'string' && t.sourceId ? t.sourceId : undefined,
    occurredAt: typeof t.occurredAt === 'string' ? t.occurredAt : '',
  };
}

export function normalizeAdminGameAdjustment(raw: unknown): AdminGameAdjustmentItem {
  const g = isRecord(raw) ? raw : {};
  return {
    id: String(g.id ?? ''),
    userId: String(g.userId ?? ''),
    actorId: String(g.actorId ?? ''),
    kind: normalizeGameAdjustmentKind(g.kind),
    pointsDelta:
      g.pointsDelta !== null && g.pointsDelta !== undefined ? toSignedInt(g.pointsDelta) : undefined,
    dateFrom: typeof g.dateFrom === 'string' && g.dateFrom ? g.dateFrom : undefined,
    dateTo: typeof g.dateTo === 'string' && g.dateTo ? g.dateTo : undefined,
    resetLongest: Boolean(g.resetLongest),
    reason: String(g.reason ?? ''),
    clientRequestId: String(g.clientRequestId ?? ''),
    beforeState: isRecord(g.beforeState) ? g.beforeState : undefined,
    afterState: isRecord(g.afterState) ? g.afterState : undefined,
    createdAt: typeof g.createdAt === 'string' ? g.createdAt : '',
  };
}

export function normalizeAdminUserGameState(raw: unknown): AdminUserGameState {
  const payload = unwrapSpringPayload<unknown>(raw);
  const g = isRecord(payload) ? payload : {};
  const pointsObj = isRecord(g.points) ? g.points : {};
  const streakObj = isRecord(g.streak) ? g.streak : {};
  const rawOverrides = Array.isArray(streakObj.overrides) ? streakObj.overrides : [];
  const rawRecent = Array.isArray(g.recentAdjustments) ? g.recentAdjustments : [];

  const overrides: AdminStreakOverrideItem[] = rawOverrides.filter(isRecord).map((o) => {
    const kindRaw = String(o.kind ?? '').trim().toUpperCase();
    const kind: StreakOverrideKind = kindRaw === 'REVOKE' ? 'REVOKE' : 'GRANT';
    return {
      date: String(o.date ?? ''),
      kind,
    };
  });

  return {
    userId: String(g.userId ?? ''),
    points: {
      allTime: toNonNegativeInt(pointsObj.allTime),
    },
    streak: {
      current: toNonNegativeInt(streakObj.current),
      longest: toNonNegativeInt(streakObj.longest),
      lastCompletedDate:
        typeof streakObj.lastCompletedDate === 'string' && streakObj.lastCompletedDate
          ? streakObj.lastCompletedDate
          : undefined,
      todayCompleted: Boolean(streakObj.todayCompleted),
      atRisk: Boolean(streakObj.atRisk),
      overrides,
    },
    badgesEarned: toNonNegativeInt(g.badgesEarned),
    recentAdjustments: rawRecent.map(normalizeAdminGameAdjustment),
  };
}

export function normalizeAdminPointsAdjustmentResult(raw: unknown): AdminPointsAdjustmentResult {
  const payload = unwrapSpringPayload<unknown>(raw);
  const r = isRecord(payload) ? payload : {};
  const beforeObj = isRecord(r.before) ? r.before : {};
  const afterObj = isRecord(r.after) ? r.after : {};

  return {
    adjustmentId: String(r.adjustmentId ?? ''),
    kind: normalizeGameAdjustmentKind(r.kind),
    delta: toSignedInt(r.delta),
    before: { allTime: toNonNegativeInt(beforeObj.allTime) },
    after: { allTime: toNonNegativeInt(afterObj.allTime) },
    replayed: Boolean(r.replayed),
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : '',
  };
}

export function normalizeAdminStreakAdjustmentResult(raw: unknown): AdminStreakAdjustmentResult {
  const payload = unwrapSpringPayload<unknown>(raw);
  const r = isRecord(payload) ? payload : {};

  return {
    adjustmentId: typeof r.adjustmentId === 'string' && r.adjustmentId ? r.adjustmentId : undefined,
    changed: Boolean(r.changed),
    before: normalizeStreakSnapshot(r.before),
    after: normalizeStreakSnapshot(r.after),
    badgesGranted: normalizeBadgeRefList(r.badgesGranted),
    badgesWouldBeGranted: normalizeBadgeRefList(r.badgesWouldBeGranted),
    replayed: Boolean(r.replayed),
    createdAt: typeof r.createdAt === 'string' && r.createdAt ? r.createdAt : undefined,
  };
}
