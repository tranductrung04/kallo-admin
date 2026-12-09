import {
  ActivityCategory,
  ActivityTypeItem,
  AdminAuditLogItem,
  AdminBadgeRecipient,
  AdminBadgeRef,
  AdminBadgeStats,
  AdminGameAdjustmentItem,
  AdminNotificationAudienceEstimate,
  AdminNotificationAudienceOptions,
  AdminNotificationTemplate,
  AdminPointsAdjustmentResult,
  AdminPointTransaction,
  AdminStreakAdjustmentResult,
  AdminStreakOverrideItem,
  AdminStreakSnapshot,
  AdminUserGameState,
  BadgeItem,
  BadgeRuleType,
  ChronicConditionItem,
  DevicePlatform,
  FoodIngredientLine,
  FoodItem,
  FoodSource,
  FoodSubmission,
  GameAdjustmentKind,
  GamificationOverview,
  GoalType,
  GpsTrackingMode,
  IngredientItem,
  KalloUser,
  MealTime,
  NotificationAudienceFilter,
  NotificationItem,
  NotificationPageResult,
  NotificationType,
  PointSource,
  PushCampaignItem,
  PushCampaignStatus,
  StreakOverrideKind,
  SubmissionStatus,
  UserRole,
  UserSession,
  UserStatus,
} from '../types/kallo';
import { BADGE_RULE_LABELS, isBadgeRuleType } from '../constants/badgeIcons';
import { sanitizeExternalImageUrlForJson } from '../utils/imageUpload';
import {
  classifyNotificationCategory,
  resolveNotificationTargetRoute,
} from '../utils/notificationHelpers';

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

  if (isRecord(raw.error)) {
    const errMsg = typeof raw.error.message === 'string' ? raw.error.message.trim() : '';
    const detailText = isRecord(raw.error.details)
      ? Object.entries(raw.error.details)
          .map(([k, v]) => `${k}: ${String(v)}`)
          .filter(Boolean)
          .join('; ')
      : '';
    if (
      errMsg &&
      !isGenericSpringPhrase(errMsg) &&
      !(errMsg.toLowerCase() === 'validation failed' && detailText)
    ) {
      return errMsg;
    }
    if (detailText) {
      return detailText;
    }
    if (errMsg) {
      return errMsg;
    }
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

export function normalizeAuthResult(raw: unknown): {
  token: string;
  refreshToken?: string;
  user: AuthUserProfile;
} {
  const payload = unwrapSpringPayload<unknown>(raw);
  const obj = isRecord(payload) ? payload : {};
  const token = String(obj.token ?? obj.accessToken ?? obj.jwt ?? '');
  const refreshToken =
    typeof obj.refreshToken === 'string' && obj.refreshToken.trim()
      ? obj.refreshToken.trim()
      : undefined;
  const rawUser = obj.user ?? obj.admin ?? obj.profile ?? obj;
  return {
    token,
    refreshToken,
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

function firstNonEmptyString(...values: unknown[]): string | undefined {
  for (const v of values) {
    if (typeof v === 'string' && v.trim().length > 0) {
      return v.trim();
    }
  }
  return undefined;
}

function deriveSessionIcon(icon: string | undefined, device: string, os?: string): string {
  if (icon) return icon;
  const combined = `${os ?? ''} ${device}`;
  if (/android|ios|iphone|ipad|mobile/i.test(combined)) return 'smartphone';
  if (/mac|windows|linux|web|chrome|safari|firefox|edge/i.test(combined)) return 'laptop';
  return 'devices';
}

export function normalizeUserSession(raw: unknown): UserSession {
  const s = isRecord(raw) ? raw : {};
  const device = firstNonEmptyString(s.device, s.deviceName, s.deviceInfo, s.userAgent) ?? '';
  const os = firstNonEmptyString(s.os, s.platform, s.devicePlatform);
  const explicitIcon = firstNonEmptyString(s.icon);

  return {
    id: String(s.id ?? s.sessionId ?? ''),
    device,
    os,
    icon: deriveSessionIcon(explicitIcon, device, os),
    location: firstNonEmptyString(s.location),
    ip: firstNonEmptyString(s.ip, s.ipAddress),
    createdAt: firstNonEmptyString(s.createdAt),
    lastActive: firstNonEmptyString(s.lastActive, s.lastUsedAt, s.updatedAt),
    expiresAt: firstNonEmptyString(s.expiresAt),
    current: Boolean(s.current ?? s.isCurrent ?? false),
  };
}

export function normalizeKalloUser(raw: unknown): KalloUser {
  const u = isRecord(raw) ? raw : {};
  const profile = isRecord(u.profile)
    ? u.profile
    : isRecord(u.healthProfile)
      ? u.healthProfile
      : undefined;
  const email = typeof u.email === 'string' ? u.email : '';
  const name = firstNonEmptyString(u.displayName, u.name, u.fullName, u.username) ?? (email || '');
  const roleRaw = String(u.role ?? 'USER').toUpperCase();
  const role: UserRole = roleRaw === 'ADMIN' ? 'ADMIN' : 'USER';
  const statusRaw = String(u.status ?? 'ACTIVE').toUpperCase();
  const status: UserStatus = statusRaw === 'LOCKED' || statusRaw === 'DISABLED' ? 'locked' : 'active';
  const providerRaw = String(u.provider ?? u.authProvider ?? 'EMAIL').toUpperCase();
  const provider = providerRaw === 'GOOGLE' || Boolean(u.googleLinked) ? 'google' : 'email';
  const verified = Boolean(u.emailVerified ?? u.verified ?? false);

  const goal = firstNonEmptyString(u.goal, u.goalType, profile?.goal, profile?.goalType);

  const rawTdee =
    u.tdee ??
    u.targetCalories ??
    u.dailyCalorieTarget ??
    profile?.tdee ??
    profile?.targetCalories ??
    profile?.dailyCalorieTarget;
  const parsedTdee = rawTdee !== null && rawTdee !== undefined && rawTdee !== '' ? Number(rawTdee) : NaN;
  const tdee = Number.isFinite(parsedTdee) && parsedTdee > 0 ? Math.round(parsedTdee) : undefined;

  const rawPoints = u.kPoints ?? u.points ?? u.allTimePoints;
  const parsedPoints =
    rawPoints !== null && rawPoints !== undefined && rawPoints !== '' ? Number(rawPoints) : NaN;
  const kPoints =
    Number.isFinite(parsedPoints) && parsedPoints >= 0 ? Math.trunc(parsedPoints) : undefined;

  const rawLastLogin = firstNonEmptyString(u.lastLogin, u.lastLoginAt);
  const rawSessions = Array.isArray(u.sessions)
    ? u.sessions
    : Array.isArray(u.activeSessions)
      ? u.activeSessions
      : [];

  return {
    id: String(u.id ?? ''),
    name,
    email,
    avatar: firstNonEmptyString(
      u.avatar,
      u.avatarUrl,
      u.pictureUrl,
      u.photoUrl,
      profile?.avatar,
      profile?.avatarUrl
    ),
    initials: firstNonEmptyString(u.initials) ?? deriveInitials(name, email),
    provider,
    verified,
    role,
    status,
    goal,
    tdee,
    kPoints,
    createdAt: formatDateShort(u.createdAt),
    lastLogin: rawLastLogin ? formatDateShort(rawLastLogin) : undefined,
    sessions: rawSessions.map(normalizeUserSession),
  };
}

export const BACKEND_FOOD_CATEGORIES = [
  'STAPLE',
  'NOODLE',
  'RICE',
  'SOUP',
  'MEAT',
  'SEAFOOD',
  'VEGETABLE',
  'SNACK',
  'BEVERAGE',
  'OTHER',
] as const;

const KNOWN_BACKEND_FOOD_CATEGORIES = new Set<string>(BACKEND_FOOD_CATEGORIES);

const UI_TO_BACKEND_FOOD_CATEGORY_MAP: Record<string, string> = {
  'MÓN NƯỚC': 'NOODLE',
  'MÓN NƯỚC / BÚN': 'NOODLE',
  'MÓN CHÍNH / CƠM': 'RICE',
  'MÓN CANH': 'SOUP',
  'RAU XÀO / LUỘC': 'VEGETABLE',
  'KHAI VỊ / ĂN NHẸ': 'SNACK',
  'ĂN NHẸ': 'SNACK',
  'ĂN NHANH / BÁNH MÌ': 'STAPLE',
  'ĐỒ UỐNG / SINH TỐ': 'BEVERAGE',
  'EAT CLEAN / HEALTHY': 'OTHER',
  'ĂN VẶT / ĐƯỜNG PHỐ': 'SNACK',
};

export function toBackendFoodCategory(category?: string): string {
  if (!category) return 'OTHER';
  const trimmed = category.trim();
  if (!trimmed) return 'OTHER';
  const upper = trimmed.toUpperCase();
  if (KNOWN_BACKEND_FOOD_CATEGORIES.has(upper)) return upper;
  return UI_TO_BACKEND_FOOD_CATEGORY_MAP[upper] ?? 'OTHER';
}

type BackendMealType = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK';

const UI_TO_BACKEND_MEAL_MAP: Record<string, BackendMealType> = {
  'SÁNG': 'BREAKFAST',
  BREAKFAST: 'BREAKFAST',
  'TRƯA': 'LUNCH',
  LUNCH: 'LUNCH',
  'TỐI': 'DINNER',
  DINNER: 'DINNER',
  'BỮA PHỤ': 'SNACK',
  SNACK: 'SNACK',
};

const BACKEND_TO_UI_MEAL_MAP: Record<string, MealTime> = {
  BREAKFAST: 'Sáng',
  'SÁNG': 'Sáng',
  LUNCH: 'Trưa',
  'TRƯA': 'Trưa',
  DINNER: 'Tối',
  'TỐI': 'Tối',
  SNACK: 'Bữa phụ',
  'BỮA PHỤ': 'Bữa phụ',
};

export function toBackendMealTypes(meals?: MealTime[]): BackendMealType[] {
  if (!Array.isArray(meals) || meals.length === 0) {
    return ['LUNCH', 'DINNER'];
  }
  const mapped: BackendMealType[] = [];
  for (const meal of meals) {
    const key = String(meal ?? '').trim().toUpperCase();
    const backendMeal = UI_TO_BACKEND_MEAL_MAP[key];
    if (backendMeal && !mapped.includes(backendMeal)) {
      mapped.push(backendMeal);
    }
  }
  return mapped.length > 0 ? mapped : ['LUNCH', 'DINNER'];
}

export function fromBackendMealTypes(raw: unknown): MealTime[] {
  if (!Array.isArray(raw)) return [];
  const result: MealTime[] = [];
  for (const entry of raw) {
    const key = String(entry ?? '').trim().toUpperCase();
    const uiMeal = BACKEND_TO_UI_MEAL_MAP[key];
    if (uiMeal && !result.includes(uiMeal)) {
      result.push(uiMeal);
    }
  }
  return result;
}

function normalizeFoodIngredientLines(raw: unknown): FoodIngredientLine[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((item) => ({
    ingredientId: String(item.ingredientId ?? item.id ?? ''),
    name: String(item.name ?? item.ingredientName ?? ''),
    grams: Number(item.grams ?? item.quantityGrams ?? 0) || 0,
    kcalPer100g: Number(item.kcalPer100g ?? item.caloriesPer100g ?? 0) || 0,
    proteinPer100g: Number(item.proteinPer100g ?? 0) || 0,
    carbPer100g: Number(item.carbPer100g ?? item.carbsPer100g ?? 0) || 0,
    fatPer100g: Number(item.fatPer100g ?? 0) || 0,
  }));
}

export function normalizeFoodItem(raw: unknown): FoodItem {
  const f = isRecord(raw) ? raw : {};
  const sourceRaw = String(f.source ?? 'SYSTEM').toUpperCase();
  const source: FoodSource =
    sourceRaw === 'USER' || sourceRaw === 'USER_CUSTOM'
      ? 'user'
      : sourceRaw === 'BARCODE' || sourceRaw === 'OPEN_FOOD_FACTS' || sourceRaw === 'OFF'
        ? 'barcode'
        : 'system';

  const rawNutritionMode = String(f.nutritionMode ?? '').toUpperCase();
  const nutritionMode =
    rawNutritionMode === 'RECIPE' || rawNutritionMode === 'MANUAL'
      ? (rawNutritionMode as 'MANUAL' | 'RECIPE')
      : undefined;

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
    image: firstNonEmptyString(f.image, f.imageUrl) ?? '',
    portionLabel: String(f.portionLabel ?? f.defaultServingName ?? '100g'),
    portionGrams: Number(f.portionGrams ?? f.defaultServingGrams ?? 100) || 100,
    kcalPer100g: Number(f.kcalPer100g ?? f.caloriesPer100g ?? f.caloriesPerServing ?? 0) || 0,
    proteinPer100g: Number(f.proteinPer100g ?? 0) || 0,
    carbPer100g: Number(f.carbPer100g ?? f.carbsPer100g ?? 0) || 0,
    fatPer100g: Number(f.fatPer100g ?? 0) || 0,
    sugarPer100g: Number(f.sugarPer100g ?? 0) || 0,
    fiberPer100g: Number(f.fiberPer100g ?? 0) || 0,
    sodiumPer100g: Number(f.sodiumPer100g ?? 0) || 0,
    meals: fromBackendMealTypes(Array.isArray(f.meals) ? f.meals : f.suitableMealTypes),
    allergens: Array.isArray(f.allergens) ? f.allergens.map(String) : [],
    ingredients: normalizeFoodIngredientLines(f.ingredients),
    hidden: Boolean(f.hidden ?? f.deletedAt != null),
    isDraft: typeof f.isDraft === 'boolean' ? f.isDraft : undefined,
    version: typeof f.version === 'number' ? f.version : undefined,
    nutritionMode,
    isVerified: typeof f.isVerified === 'boolean' ? f.isVerified : undefined,
    updatedAt: formatDateShort(f.updatedAt ?? f.createdAt),
  };
}

export function normalizeFoodSubmission(raw: unknown): FoodSubmission {
  const s = isRecord(raw) ? raw : {};
  const snapshot = isRecord(s.snapshot) ? s.snapshot : undefined;
  const statusRaw = String(s.status ?? 'PENDING').toLowerCase();
  const status: SubmissionStatus =
    statusRaw === 'approved' ? 'approved' : statusRaw === 'rejected' ? 'rejected' : 'pending';

  const rawIngredients = Array.isArray(s.ingredients)
    ? s.ingredients
    : Array.isArray(snapshot?.ingredients)
      ? snapshot.ingredients
      : [];
  const ingredients = rawIngredients
    .map((item) => {
      if (typeof item === 'string') return item;
      if (isRecord(item)) return String(item.name ?? item.ingredientName ?? '').trim();
      return '';
    })
    .filter(Boolean);

  return {
    id: String(s.id ?? ''),
    foodName: String(s.foodName ?? s.name ?? snapshot?.name ?? ''),
    category: String(s.category ?? snapshot?.category ?? 'OTHER'),
    submitterName: String(s.submitterName ?? s.userDisplayName ?? 'User'),
    submitterId: String(s.submitterId ?? s.userId ?? ''),
    submitterAvatar: String(s.submitterAvatar ?? s.submitterAvatarUrl ?? ''),
    submittedAt: formatDateShort(s.submittedAt ?? s.createdAt),
    aiConfidence: Number(s.aiConfidence ?? 0) || 0,
    image:
      firstNonEmptyString(
        s.resolvedImageUrl,
        snapshot?.resolvedImageUrl,
        s.image,
        s.imageUrl,
        snapshot?.imageUrl
      ) ?? '',
    portionLabel: String(s.portionLabel ?? s.defaultServingName ?? snapshot?.defaultServingName ?? '100g'),
    portionGrams:
      Number(s.portionGrams ?? s.defaultServingGrams ?? snapshot?.defaultServingGrams ?? 100) || 100,
    kcal:
      Number(s.kcal ?? s.caloriesPerServing ?? snapshot?.caloriesPer100g ?? 0) || 0,
    protein: Number(s.protein ?? s.proteinPer100g ?? snapshot?.proteinPer100g ?? 0) || 0,
    carb: Number(s.carb ?? s.carbsPer100g ?? snapshot?.carbsPer100g ?? 0) || 0,
    fat: Number(s.fat ?? s.fatPer100g ?? snapshot?.fatPer100g ?? 0) || 0,
    fiber: Number(s.fiber ?? s.fiberPer100g ?? snapshot?.fiberPer100g ?? 0) || 0,
    sodium: Number(s.sodium ?? s.sodiumPer100g ?? snapshot?.sodiumPer100g ?? 0) || 0,
    ingredients,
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
    code: String(i.code ?? ''),
    name: String(i.name ?? ''),
    kcal: Number(i.caloriesPer100g ?? i.kcal ?? 0) || 0,
    protein: Number(i.proteinPer100g ?? i.protein ?? 0) || 0,
    carb: Number(i.carbsPer100g ?? i.carb ?? 0) || 0,
    fat: Number(i.fatPer100g ?? i.fat ?? 0) || 0,
    fiber: Number(i.fiberPer100g ?? i.fiber ?? 0) || 0,
    sodium: Number(i.sodiumPer100g ?? i.sodium ?? 0) || 0,
    isAllergen: Boolean(i.isAllergen ?? false),
    active: Boolean(i.active ?? i.isActive ?? true),
    usedInDishes: Number(i.usageCount ?? i.usedInDishes ?? 0) || 0,
    version: typeof i.version === 'number' ? i.version : undefined,
  };
}

export function buildIngredientPayload(
  item: Partial<IngredientItem>,
  options?: { includeVersion?: boolean }
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    code: (item.code ?? '').trim().toUpperCase(),
    name: (item.name ?? '').trim(),
    caloriesPer100g: Math.max(0, Number(item.kcal ?? 0) || 0),
    proteinPer100g: Math.max(0, Number(item.protein ?? 0) || 0),
    carbsPer100g: Math.max(0, Number(item.carb ?? 0) || 0),
    fatPer100g: Math.max(0, Number(item.fat ?? 0) || 0),
    fiberPer100g: Math.max(0, Number(item.fiber ?? 0) || 0),
    sodiumPer100g: Math.max(0, Number(item.sodium ?? 0) || 0),
    isAllergen: Boolean(item.isAllergen ?? false),
    active: item.active ?? true,
  };
  if (options?.includeVersion && typeof item.version === 'number') {
    payload.version = item.version;
  }
  return payload;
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

const UI_TO_BACKEND_ACTIVITY_CATEGORY_MAP: Record<string, string> = {
  'ĐI BỘ': 'WALKING',
  CHẠY: 'RUNNING',
  'ĐẠP XE': 'CYCLING',
  BƠI: 'SWIMMING',
  GYM: 'GYM',
  'THÂN VÀ TÂM': 'MIND_BODY',
  'THỂ THAO': 'SPORT',
};

const KNOWN_BACKEND_ACTIVITY_CATEGORIES = new Set([
  'WALKING',
  'RUNNING',
  'CYCLING',
  'SWIMMING',
  'GYM',
  'CARDIO',
  'MIND_BODY',
  'SPORT',
  'OTHER',
]);

export function toBackendActivityCategory(category?: string): string | undefined {
  if (!category) return undefined;
  const trimmed = category.trim();
  if (!trimmed || trimmed.toUpperCase() === 'ALL') return undefined;
  const upper = trimmed.toUpperCase();
  if (KNOWN_BACKEND_ACTIVITY_CATEGORIES.has(upper)) return upper;
  return UI_TO_BACKEND_ACTIVITY_CATEGORY_MAP[upper];
}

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
    image: firstNonEmptyString(a.image, a.imageUrl, a.iconUrl, a.thumbnailUrl),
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
    version: typeof a.version === 'number' ? a.version : undefined,
    core: typeof a.core === 'boolean' ? a.core : undefined,
    usageCount: typeof a.usageCount === 'number' ? a.usageCount : undefined,
  };
}

function resolvePayloadImageUrl(
  fallbackImage: string | undefined,
  explicitOption?: { imageUrl?: string | null }
): string | null {
  if (explicitOption && 'imageUrl' in explicitOption) {
    if (explicitOption.imageUrl === '') {
      return '';
    }
    return sanitizeExternalImageUrlForJson(explicitOption.imageUrl);
  }
  return sanitizeExternalImageUrlForJson(fallbackImage);
}

export function buildAdminFoodPayload(
  food: Partial<FoodItem>,
  options?: { includeVersion?: boolean; imageUrl?: string | null }
): Record<string, unknown> {
  const carbs = Number(food.carbPer100g ?? 0) || 0;
  const rawSugar = Number(food.sugarPer100g ?? 0) || 0;
  const sugar = Math.min(Math.max(0, rawSugar), Math.max(0, carbs));
  const payload: Record<string, unknown> = {
    name: (food.name ?? '').trim(),
    category: toBackendFoodCategory(food.category),
    defaultServingName: (food.portionLabel ?? '').trim() || '100g',
    defaultServingGrams: Math.max(1, Number(food.portionGrams ?? 100) || 100),
    per100g: {
      calories: Math.max(0, Number(food.kcalPer100g ?? 0) || 0),
      protein: Math.max(0, Number(food.proteinPer100g ?? 0) || 0),
      carbs: Math.max(0, carbs),
      fat: Math.max(0, Number(food.fatPer100g ?? 0) || 0),
      sugar,
      fiber: Math.max(0, Number(food.fiberPer100g ?? 0) || 0),
    },
    suitableMealTypes: toBackendMealTypes(food.meals),
    referencePriceVnd:
      typeof food.price === 'number' && Number.isFinite(food.price) && food.price >= 0
        ? Math.trunc(food.price)
        : null,
    barcode: food.barcode && food.barcode.trim() ? food.barcode.trim() : null,
    imageUrl: resolvePayloadImageUrl(food.image, options),
  };

  if (options?.includeVersion && typeof food.version === 'number') {
    payload.version = food.version;
  }

  return payload;
}

function roundMetOneDecimal(val: number | undefined): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) {
    return null;
  }
  return Math.round(val * 10) / 10;
}

export function buildCreateActivityTypePayload(
  item: Partial<ActivityTypeItem>,
  options?: { imageUrl?: string | null }
): Record<string, unknown> {
  return {
    code: (item.code ?? '').trim().toUpperCase(),
    nameVi: (item.name ?? '').trim(),
    category: toBackendActivityCategory(item.category) ?? 'OTHER',
    metLight: roundMetOneDecimal(item.metLight),
    metModerate: roundMetOneDecimal(item.metModerate) ?? 1.0,
    metVigorous: roundMetOneDecimal(item.metVigorous),
    hasDistance: item.gpsMode ? item.gpsMode !== 'none' : false,
    sortOrder: Math.max(0, Math.min(9999, Math.trunc(Number(item.displayOrder ?? 0) || 0))),
    imageUrl: resolvePayloadImageUrl(item.image, options),
  };
}

export function buildUpdateActivityTypePayload(
  item: Partial<ActivityTypeItem>,
  options: {
    version: number;
    imageUrl?: string | null;
    reason?: string;
    confirmLargeChange?: boolean;
  }
): Record<string, unknown> {
  return {
    version: options.version,
    nameVi: (item.name ?? '').trim(),
    category: toBackendActivityCategory(item.category) ?? 'OTHER',
    metLight: roundMetOneDecimal(item.metLight),
    metModerate: roundMetOneDecimal(item.metModerate) ?? 1.0,
    metVigorous: roundMetOneDecimal(item.metVigorous),
    hasDistance: item.gpsMode ? item.gpsMode !== 'none' : false,
    sortOrder: Math.max(0, Math.min(9999, Math.trunc(Number(item.displayOrder ?? 0) || 0))),
    confirmLargeChange: options.confirmLargeChange ?? false,
    reason: options.reason?.trim() || 'Updated by admin console',
    imageUrl: resolvePayloadImageUrl(item.image, options),
  };
}

export function normalizeChronicConditionItem(raw: unknown): ChronicConditionItem {
  const c = isRecord(raw) ? raw : {};
  return {
    id: String(c.id ?? ''),
    code: String(c.code ?? ''),
    name: String(c.name ?? ''),
    description: typeof c.description === 'string' ? c.description : '',
    affectedUsers: Number(c.userCount ?? c.affectedUsers ?? 0) || 0,
    active: Boolean(c.active ?? true),
    version: typeof c.version === 'number' ? c.version : undefined,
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

const VALID_PLATFORMS = new Set<DevicePlatform>(['ANDROID', 'IOS']);
const VALID_GOALS = new Set<GoalType>(['LOSE_WEIGHT', 'MAINTAIN_WEIGHT', 'GAIN_WEIGHT']);
const VALID_CAMPAIGN_STATUSES = new Set<PushCampaignStatus>([
  'DRAFT',
  'SCHEDULED',
  'PROCESSING',
  'COMPLETED',
  'PARTIAL_FAILED',
  'FAILED',
  'CANCELLED',
]);
const VALID_NOTIFICATION_TYPES = new Set<NotificationType>([
  'WATER_REMINDER',
  'MEAL_REMINDER',
  'CALORIE_OVER',
  'BADGE_EARNED',
  'FRIEND_REQUEST',
  'FRIEND_OVERTAKE',
  'CHAT_REPLY',
  'FOOD_SUBMISSION_APPROVED',
  'FOOD_SUBMISSION_REJECTED',
  'SYSTEM',
]);

function normalizeOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function normalizeStringRecord(raw: unknown): Record<string, string> {
  if (!isRecord(raw)) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v !== null && v !== undefined) {
      result[k] = String(v);
    }
  }
  return result;
}

export function normalizeNotificationAudienceFilter(raw: unknown): NotificationAudienceFilter {
  const obj = isRecord(raw) ? raw : {};
  const platforms = Array.isArray(obj.platforms)
    ? obj.platforms
        .map((p) => String(p ?? '').trim().toUpperCase())
        .filter((p): p is DevicePlatform => VALID_PLATFORMS.has(p as DevicePlatform))
    : [];
  const appVersions = Array.isArray(obj.appVersions)
    ? obj.appVersions
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim())
    : [];
  const goals = Array.isArray(obj.goals)
    ? obj.goals
        .map((g) => String(g ?? '').trim().toUpperCase())
        .filter((g): g is GoalType => VALID_GOALS.has(g as GoalType))
    : [];
  const rawScope = String(obj.scope ?? '').trim().toUpperCase();
  const isAll = platforms.length === 0 && appVersions.length === 0 && goals.length === 0;
  const scope: 'ALL' | 'SEGMENT' =
    rawScope === 'ALL' || rawScope === 'SEGMENT' ? rawScope : isAll ? 'ALL' : 'SEGMENT';

  return {
    scope,
    platforms,
    appVersions,
    goals,
  };
}

export function normalizeNotificationAudienceOptions(
  raw: unknown
): AdminNotificationAudienceOptions {
  const payload = unwrapSpringPayload<unknown>(raw);
  const obj = isRecord(payload) ? payload : {};
  const platforms: DevicePlatform[] = Array.isArray(obj.platforms)
    ? obj.platforms
        .map((p) => String(p ?? '').trim().toUpperCase())
        .filter((p): p is DevicePlatform => VALID_PLATFORMS.has(p as DevicePlatform))
    : ['ANDROID', 'IOS'];
  const appVersions = Array.isArray(obj.appVersions)
    ? obj.appVersions
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim())
    : [];
  const goals: GoalType[] = Array.isArray(obj.goals)
    ? obj.goals
        .map((g) => String(g ?? '').trim().toUpperCase())
        .filter((g): g is GoalType => VALID_GOALS.has(g as GoalType))
    : ['LOSE_WEIGHT', 'MAINTAIN_WEIGHT', 'GAIN_WEIGHT'];

  return {
    platforms: platforms.length > 0 ? platforms : ['ANDROID', 'IOS'],
    appVersions,
    goals: goals.length > 0 ? goals : ['LOSE_WEIGHT', 'MAINTAIN_WEIGHT', 'GAIN_WEIGHT'],
    broadcastEnabled: Boolean(obj.broadcastEnabled ?? false),
    largeAudienceConfirmationThreshold: Math.max(
      1,
      toNonNegativeInt(obj.largeAudienceConfirmationThreshold) || 500
    ),
  };
}

export function normalizeNotificationAudienceEstimate(
  raw: unknown
): AdminNotificationAudienceEstimate {
  const payload = unwrapSpringPayload<unknown>(raw);
  const obj = isRecord(payload) ? payload : {};
  const rawByPlatform = isRecord(obj.byPlatform) ? obj.byPlatform : {};
  const rawByGoal = isRecord(obj.byGoal) ? obj.byGoal : {};

  return {
    estimatedUsers: toNonNegativeInt(obj.estimatedUsers),
    estimatedPushDevices: toNonNegativeInt(obj.estimatedPushDevices),
    requiresConfirmation: Boolean(obj.requiresConfirmation),
    byPlatform: {
      ANDROID: toNonNegativeInt(rawByPlatform.ANDROID),
      IOS: toNonNegativeInt(rawByPlatform.IOS),
    },
    byGoal: {
      LOSE_WEIGHT: toNonNegativeInt(rawByGoal.LOSE_WEIGHT),
      MAINTAIN_WEIGHT: toNonNegativeInt(rawByGoal.MAINTAIN_WEIGHT),
      GAIN_WEIGHT: toNonNegativeInt(rawByGoal.GAIN_WEIGHT),
    },
  };
}

export function normalizePushCampaignItem(raw: unknown): PushCampaignItem {
  const p = isRecord(raw) ? raw : {};
  const rawStatus = String(p.status ?? 'DRAFT').trim().toUpperCase();
  const status: PushCampaignStatus = VALID_CAMPAIGN_STATUSES.has(rawStatus as PushCampaignStatus)
    ? (rawStatus as PushCampaignStatus)
    : 'DRAFT';

  const toNullableCount = (val: unknown): number | null => {
    if (val === null || val === undefined) return null;
    const num = Number(val);
    return Number.isFinite(num) && num >= 0 ? Math.trunc(num) : null;
  };

  return {
    id: String(p.id ?? ''),
    clientRequestId: String(p.clientRequestId ?? ''),
    templateId: normalizeOptionalString(p.templateId),
    name: String(p.name ?? ''),
    status,
    audienceFilter: normalizeNotificationAudienceFilter(p.audienceFilter),
    variables: normalizeStringRecord(p.variables),
    titleVi: String(p.titleVi ?? ''),
    bodyVi: String(p.bodyVi ?? ''),
    titleEn: normalizeOptionalString(p.titleEn),
    bodyEn: normalizeOptionalString(p.bodyEn),
    pushTitleVi: normalizeOptionalString(p.pushTitleVi),
    pushBodyVi: normalizeOptionalString(p.pushBodyVi),
    pushTitleEn: normalizeOptionalString(p.pushTitleEn),
    pushBodyEn: normalizeOptionalString(p.pushBodyEn),
    deepLink: normalizeOptionalString(p.deepLink),
    scheduledAt: normalizeOptionalString(p.scheduledAt),
    startedAt: normalizeOptionalString(p.startedAt),
    completedAt: normalizeOptionalString(p.completedAt),
    cancelledAt: normalizeOptionalString(p.cancelledAt),
    cancelReason: normalizeOptionalString(p.cancelReason),
    reason: normalizeOptionalString(p.reason),
    estimatedUsers: toNonNegativeInt(p.estimatedUsers),
    targetedUsers: toNonNegativeInt(p.targetedUsers),
    deliveredInApp: toNonNegativeInt(p.deliveredInApp),
    pushDispatched: toNonNegativeInt(p.pushDispatched),
    suppressedCount: toNonNegativeInt(p.suppressedCount),
    duplicateCount: toNonNegativeInt(p.duplicateCount),
    failedCount: toNonNegativeInt(p.failedCount),
    failureSummary: normalizeOptionalString(p.failureSummary),
    livePushedCount: toNullableCount(p.livePushedCount),
    liveReadCount: toNullableCount(p.liveReadCount),
    liveDeletedCount: toNullableCount(p.liveDeletedCount),
    replayed: Boolean(p.replayed),
    version: typeof p.version === 'number' && Number.isFinite(p.version) ? Math.trunc(p.version) : 0,
    createdBy: normalizeOptionalString(p.createdBy),
    updatedBy: normalizeOptionalString(p.updatedBy),
    cancelledBy: normalizeOptionalString(p.cancelledBy),
    createdAt: typeof p.createdAt === 'string' ? p.createdAt : '',
    updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : '',
  };
}

export function normalizeAdminNotificationTemplate(raw: unknown): AdminNotificationTemplate {
  const t = isRecord(raw) ? raw : {};
  return {
    id: String(t.id ?? ''),
    code: String(t.code ?? ''),
    name: String(t.name ?? ''),
    description: normalizeOptionalString(t.description),
    titleVi: String(t.titleVi ?? ''),
    bodyVi: String(t.bodyVi ?? ''),
    titleEn: normalizeOptionalString(t.titleEn),
    bodyEn: normalizeOptionalString(t.bodyEn),
    pushTitleVi: normalizeOptionalString(t.pushTitleVi),
    pushBodyVi: normalizeOptionalString(t.pushBodyVi),
    pushTitleEn: normalizeOptionalString(t.pushTitleEn),
    pushBodyEn: normalizeOptionalString(t.pushBodyEn),
    deepLink: normalizeOptionalString(t.deepLink),
    active: Boolean(t.active ?? true),
    version: typeof t.version === 'number' && Number.isFinite(t.version) ? Math.trunc(t.version) : 0,
    createdBy: normalizeOptionalString(t.createdBy),
    updatedBy: normalizeOptionalString(t.updatedBy),
    createdAt: typeof t.createdAt === 'string' ? t.createdAt : '',
    updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : '',
  };
}

export function normalizeNotificationItem(raw: unknown): NotificationItem {
  const n = isRecord(raw) ? raw : {};
  const rawType = String(n.type ?? 'SYSTEM').trim().toUpperCase();
  const type: NotificationType = VALID_NOTIFICATION_TYPES.has(rawType as NotificationType)
    ? (rawType as NotificationType)
    : 'SYSTEM';
  const data = isRecord(n.data) ? n.data : undefined;

  return {
    id: String(n.id ?? ''),
    type,
    title: String(n.title ?? ''),
    message: String(n.body ?? n.message ?? ''),
    data,
    read: Boolean(n.read ?? n.isRead ?? false),
    createdAt: typeof n.createdAt === 'string' ? n.createdAt : '',
    category: classifyNotificationCategory(type),
    targetRoute: resolveNotificationTargetRoute(type, data),
  };
}

export function normalizeNotificationPage(raw: unknown): NotificationPageResult {
  const payload = unwrapSpringPayload<unknown>(raw);
  const obj = isRecord(payload) ? payload : {};
  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  return {
    items: rawItems.map(normalizeNotificationItem),
    nextCursor: typeof obj.nextCursor === 'string' && obj.nextCursor ? obj.nextCursor : null,
    unreadCount: toNonNegativeInt(obj.unreadCount),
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
