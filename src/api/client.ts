import {
  ActivityCategory,
  ActivityTypeItem,
  AdminAuditLogItem,
  AdminBadgeRecipient,
  AdminBadgeStats,
  AdminGameAdjustmentItem,
  AdminNotificationAudienceEstimate,
  AdminNotificationAudienceOptions,
  AdminNotificationTemplate,
  AdminPointsAdjustmentResult,
  AdminPointTransaction,
  AdminStreakAdjustmentResult,
  AdminUserGameState,
  BadgeItem,
  BadgeRuleType,
  ChronicConditionItem,
  CreateCampaignPayload,
  CreateTemplatePayload,
  FoodItem,
  FoodSubmission,
  IngredientItem,
  KalloUser,
  NotificationAudienceFilter,
  NotificationPageResult,
  PushCampaignItem,
  PushCampaignStatus,
  ScheduleCampaignPayload,
  SendCampaignPayload,
  StreakAdjustmentOp,
  UpdateCampaignPayload,
  UpdateTemplatePayload,
  UserRole,
  UserStatus,
  VersionedReasonPayload,
} from '../types/kallo';
import {
  AuthUserProfile,
  buildAdminFoodPayload,
  buildApiUrl,
  buildCreateActivityTypePayload,
  buildIngredientPayload,
  buildUpdateActivityTypePayload,
  extractSpringErrorMessage,
  normalizeActivityTypeItem,
  normalizeAdminAuditLogItem,
  normalizeAdminBadgeRecipient,
  normalizeAdminBadgeStats,
  normalizeAdminGameAdjustment,
  normalizeAdminNotificationTemplate,
  normalizeAdminPointsAdjustmentResult,
  normalizeAdminPointTransaction,
  normalizeAdminStreakAdjustmentResult,
  normalizeAdminUserGameState,
  normalizeAuthResult,
  normalizeAuthUser,
  normalizeBadgeItem,
  normalizeChronicConditionItem,
  normalizeEntityResult,
  normalizeFoodItem,
  normalizeFoodSubmission,
  normalizeGamificationOverview,
  normalizeIngredientItem,
  normalizeKalloUser,
  normalizeListResult,
  normalizeUserSession,
  normalizeNotificationAudienceEstimate,
  normalizeNotificationAudienceOptions,
  normalizeNotificationPage,
  normalizePagedResult,
  normalizePushCampaignItem,
  toBackendActivityCategory,
  unwrapSpringPayload,
} from './springAdapter';

export type { AuthUserProfile };

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface DashboardPayload {
  timeframe: '7d' | '30d' | '90d';
  kpis: {
    totalUsers: string;
    activeToday: string;
    mealLogs: string;
    newPending: number;
    growthUsers: string;
    growthActive: string;
    growthLogs: string;
    totalUsersCount: number;
    pendingReviewCount: number;
  };
  lineLabels: string[];
  lineValues: number[];
  barLabels: string[];
  barValues: number[];
  pendingReviewCount: number;
  recentUsers: KalloUser[];
  recentAuditLogs: AdminAuditLogItem[];
  auditLogsTotal: number;
}

export interface UsersListResponse {
  items: KalloUser[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  stats?: {
    totalUsers: number;
    activeUsers: number;
    lockedCount: number;
    adminCount: number;
  };
}

export interface FoodsListResponse {
  items: FoodItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  categories?: string[];
  pendingReviewCount?: number;
}

export interface NotificationCampaignsListResponse {
  items: PushCampaignItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface NotificationTemplatesListResponse {
  items: AdminNotificationTemplate[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function getApiBaseUrl(): string {
  const envUrl =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_API_BASE_URL as string | undefined)
      : undefined;
  const trimmed = envUrl?.trim();
  if (!trimmed) {
    throw new ApiError(0, 'NETWORK_ERROR');
  }
  return trimmed;
}

// Keep access token in memory; persist refresh token in localStorage for F5 reload recovery
const REFRESH_TOKEN_STORAGE_KEY = 'kallo_admin_refresh_token';
let inMemoryAuthToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;
let inFlightRefreshPromise: Promise<{
  token: string;
  refreshToken?: string;
  user: AuthUserProfile;
}> | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function getRefreshToken(): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const val = window.localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export function setRefreshToken(token: string | null): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (token && token.trim()) {
      window.localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, token.trim());
    } else {
      window.localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearAuthTokens(): void {
  inMemoryAuthToken = null;
  setRefreshToken(null);
}

export function setOnUnauthorized(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

async function refreshAccessToken(): Promise<{
  token: string;
  refreshToken?: string;
  user: AuthUserProfile;
}> {
  if (inFlightRefreshPromise) {
    return inFlightRefreshPromise;
  }
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    throw new ApiError(401, 'Unauthorized');
  }

  inFlightRefreshPromise = (async () => {
    try {
      const raw = await requestRaw<unknown>(
        '/auth/refresh',
        { method: 'POST', body: JSON.stringify({ refreshToken }) },
        { skipAuthRedirect: true, skipRefreshRetry: true }
      );
      const res = normalizeAuthResult(raw);
      if (!res.token) {
        throw new ApiError(401, 'Unauthorized');
      }
      setAuthToken(res.token);
      setRefreshToken(res.refreshToken ?? refreshToken);
      return res;
    } catch (err) {
      if (err instanceof ApiError && (err.status === 400 || err.status === 401 || err.status === 403)) {
        clearAuthTokens();
      }
      throw err;
    } finally {
      inFlightRefreshPromise = null;
    }
  })();

  return inFlightRefreshPromise;
}

async function requestRaw<T>(
  path: string,
  options: RequestInit = {},
  {
    skipAuthRedirect = false,
    skipRefreshRetry = false,
  }: { skipAuthRedirect?: boolean; skipRefreshRetry?: boolean } = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (inMemoryAuthToken) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  let res: Response;
  let targetUrl = '';
  try {
    targetUrl = buildApiUrl(getApiBaseUrl(), path);
    if (/\.ngrok(?:-free)?\.(?:dev|app|io)\b/i.test(targetUrl) && !headers.has('ngrok-skip-browser-warning')) {
      headers.set('ngrok-skip-browser-warning', 'true');
    }
    res = await fetch(targetUrl, {
      ...options,
      headers,
    });
  } catch (err) {
    if (typeof window !== 'undefined' && targetUrl) {
      const isHttpsToLocal =
        window.location.protocol === 'https:' && /^http:\/\/(127\.0\.0\.1|localhost)\b/i.test(targetUrl);
      console.error(
        `[Kallo API] Request failed: ${targetUrl}`,
        isHttpsToLocal
          ? '(HTTPS -> HTTP local requires CORS + Access-Control-Allow-Private-Network: true, or run frontend locally)'
          : '(Check backend status, CORS, or 127.0.0.1 vs localhost)',
        err
      );
    }
    throw new ApiError(0, 'NETWORK_ERROR');
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      const trimmedText = text.trim();
      const looksLikeHtml =
        /^<!doctype\b/i.test(trimmedText) ||
        /^<html\b/i.test(trimmedText) ||
        /<\/(html|body|head|title|div|p|h1)>/i.test(trimmedText);
      data = looksLikeHtml ? null : { error: trimmedText };
    }
  }

  if (!res.ok) {
    const message = extractSpringErrorMessage(data, res.status);
    if (res.status === 401 && !skipAuthRedirect && !skipRefreshRetry && getRefreshToken()) {
      try {
        await refreshAccessToken();
        return requestRaw<T>(path, options, { skipAuthRedirect, skipRefreshRetry: true });
      } catch {
        clearAuthTokens();
        if (unauthorizedHandler) {
          unauthorizedHandler();
        }
        throw new ApiError(res.status, message);
      }
    }
    if (res.status === 401 && !skipAuthRedirect && unauthorizedHandler) {
      clearAuthTokens();
      unauthorizedHandler();
    }
    throw new ApiError(res.status, message);
  }

  return data as T;
}

function normalizeIdForPath(rawId: string): string {
  return encodeURIComponent(rawId.trim().replace(/^#/, ''));
}

function toZeroBasedPage(page?: number): number {
  return Math.max(0, (page ?? 1) - 1);
}

function normalizeUserStatusFilter(status?: string): string | undefined {
  if (!status || status.toUpperCase() === 'ALL') return undefined;
  const upper = status.toUpperCase();
  if (upper === 'LOCKED' || upper === 'DISABLED') return 'DISABLED';
  if (upper === 'ACTIVE') return 'ACTIVE';
  return upper;
}

function normalizeEnumFilter(value?: string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.toUpperCase() === 'ALL') return undefined;
  return trimmed.toUpperCase();
}

function extractZeroBasedPage(rawObj: Record<string, unknown>, fallbackPage: number): number {
  if (typeof rawObj.page === 'number') {
    return rawObj.page + 1;
  }
  return fallbackPage;
}

const USER_AVATAR_CACHE_TTL_MS = 5 * 60 * 1000;
const userAvatarCache = new Map<string, { avatar?: string; fetchedAt: number }>();

function hasExplicitAvatarField(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  return (
    'avatar' in raw ||
    'avatarUrl' in raw ||
    'pictureUrl' in raw ||
    'photoUrl' in raw
  );
}

async function hydrateMissingUserAvatars(rawItems: unknown[], users: KalloUser[]): Promise<KalloUser[]> {
  if (users.length === 0) return users;
  const now = Date.now();
  return Promise.all(
    users.map(async (user, idx) => {
      if (!user.id) return user;
      if (user.avatar) {
        userAvatarCache.set(user.id, { avatar: user.avatar, fetchedAt: now });
        return user;
      }
      if (hasExplicitAvatarField(rawItems[idx])) {
        return user;
      }
      const cached = userAvatarCache.get(user.id);
      if (cached && now - cached.fetchedAt < USER_AVATAR_CACHE_TTL_MS) {
        return cached.avatar ? { ...user, avatar: cached.avatar } : user;
      }
      try {
        const detailRaw = await requestRaw<unknown>(`/admin/users/${normalizeIdForPath(user.id)}`);
        const entity = normalizeEntityResult<Record<string, unknown>>(detailRaw, ['user', 'item']);
        const avatar = normalizeKalloUser(entity).avatar;
        userAvatarCache.set(user.id, { avatar, fetchedAt: Date.now() });
        return avatar ? { ...user, avatar } : user;
      } catch {
        return user;
      }
    })
  );
}

export const kalloApi = {
  // Auth
  login: async (body: { email: string; password: string }) => {
    const raw = await requestRaw<unknown>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify(body) },
      { skipAuthRedirect: true }
    );
    return normalizeAuthResult(raw);
  },
  refreshSession: () => refreshAccessToken(),
  logout: () => {
    userAvatarCache.clear();
    const refreshToken = getRefreshToken();
    return requestRaw<void>(
      '/auth/logout',
      {
        method: 'POST',
        body: refreshToken ? JSON.stringify({ refreshToken, allDevices: false }) : undefined,
      },
      { skipAuthRedirect: true, skipRefreshRetry: true }
    );
  },
  forgotPassword: async (email: string) => {
    const raw = await requestRaw<unknown>(
      '/auth/forgot-password',
      { method: 'POST', body: JSON.stringify({ email }) },
      { skipAuthRedirect: true }
    );
    const unwrapped = unwrapSpringPayload<Record<string, unknown>>(raw);
    return {
      ok: Boolean(unwrapped?.ok ?? true),
      message: typeof unwrapped?.message === 'string' ? unwrapped.message : '',
    };
  },
  getMe: async () => {
    const raw = await requestRaw<unknown>('/users/me');
    const entity = normalizeEntityResult<unknown>(raw, ['user', 'admin', 'profile']);
    return { user: normalizeAuthUser(entity) };
  },

  // Dashboard (composed from real kallo-backend admin endpoints)
  getDashboard: async (timeframe: '7d' | '30d' | '90d' = '7d'): Promise<DashboardPayload> => {
    const days = timeframe === '90d' ? 90 : timeframe === '30d' ? 30 : 7;
    const [overviewRes, usersRes, pendingSubsRes, auditRes] = await Promise.allSettled([
      requestRaw<unknown>(`/admin/gamification/overview?days=${days}`),
      requestRaw<unknown>('/admin/users?page=0&size=5&sort=createdAt,desc'),
      requestRaw<unknown>('/admin/food-submissions?status=PENDING&page=0&size=1'),
      requestRaw<unknown>('/admin/audit-logs?page=0&size=5'),
    ]);

    const overview =
      overviewRes.status === 'fulfilled'
        ? normalizeGamificationOverview(overviewRes.value)
        : normalizeGamificationOverview({});
    const usersPaged =
      usersRes.status === 'fulfilled'
        ? normalizePagedResult<unknown>(usersRes.value, 1, 5)
        : { items: [], total: 0, page: 1, pageSize: 5, totalPages: 1, raw: {} };
    const pendingPaged =
      pendingSubsRes.status === 'fulfilled'
        ? normalizePagedResult<FoodSubmission>(pendingSubsRes.value, 1, 1)
        : { items: [], total: 0, page: 1, pageSize: 1, totalPages: 1, raw: {} };
    const auditPaged =
      auditRes.status === 'fulfilled'
        ? normalizePagedResult<unknown>(auditRes.value, 1, 5)
        : { items: [], total: 0, page: 1, pageSize: 5, totalPages: 1, raw: {} };

    const totalUsersCount = usersPaged.total;
    const pendingReviewCount = pendingPaged.total;
    const rawRecentUsers = usersPaged.items;
    const recentUsers = await hydrateMissingUserAvatars(
      rawRecentUsers,
      rawRecentUsers.map(normalizeKalloUser)
    );

    return {
      timeframe,
      kpis: {
        totalUsers: totalUsersCount.toLocaleString(),
        activeToday: '0',
        mealLogs: overview.badges.awardedInPeriod.toLocaleString(),
        newPending: pendingReviewCount,
        growthUsers: '+0%',
        growthActive: '+0%',
        growthLogs: '+0%',
        totalUsersCount,
        pendingReviewCount,
      },
      lineLabels: overview.badgeAwardsByDay.map((d) => d.date),
      lineValues: overview.badgeAwardsByDay.map((d) => d.count),
      barLabels: [],
      barValues: [],
      pendingReviewCount,
      recentUsers,
      recentAuditLogs: auditPaged.items.map(normalizeAdminAuditLogItem),
      auditLogsTotal: auditPaged.total,
    };
  },

  // Users
  listUsers: async (params?: {
    search?: string;
    role?: string;
    status?: string;
    page?: number;
    pageSize?: number;
    includeAvatars?: boolean;
  }): Promise<UsersListResponse> => {
    const qs = new URLSearchParams();
    if (params?.search?.trim()) qs.set('q', params.search.trim());
    const role = normalizeEnumFilter(params?.role);
    if (role) qs.set('role', role);
    const status = normalizeUserStatusFilter(params?.status);
    if (status) qs.set('status', status);
    qs.set('page', String(toZeroBasedPage(params?.page)));
    qs.set('size', String(params?.pageSize ?? 50));
    const query = qs.toString();
    const raw = await requestRaw<unknown>(`/admin/users${query ? `?${query}` : ''}`);
    const paged = normalizePagedResult<unknown>(raw, params?.page ?? 1, params?.pageSize ?? 50);
    const normalizedItems = paged.items.map(normalizeKalloUser);
    const items =
      params?.includeAvatars !== false && normalizedItems.length <= 25
        ? await hydrateMissingUserAvatars(paged.items, normalizedItems)
        : normalizedItems;
    return {
      items,
      total: paged.total,
      page: extractZeroBasedPage(paged.raw, params?.page ?? 1),
      pageSize: paged.pageSize,
      totalPages: paged.totalPages,
      stats: paged.raw.stats as UsersListResponse['stats'] | undefined,
    };
  },
  getUsersStats: async (): Promise<NonNullable<UsersListResponse['stats']>> => {
    const [allRaw, activeRaw, lockedRaw, adminRaw] = await Promise.all([
      requestRaw<unknown>('/admin/users?page=0&size=1'),
      requestRaw<unknown>('/admin/users?status=ACTIVE&page=0&size=1'),
      requestRaw<unknown>('/admin/users?status=DISABLED&page=0&size=1'),
      requestRaw<unknown>('/admin/users?role=ADMIN&page=0&size=1'),
    ]);
    return {
      totalUsers: normalizePagedResult<unknown>(allRaw, 1, 1).total,
      activeUsers: normalizePagedResult<unknown>(activeRaw, 1, 1).total,
      lockedCount: normalizePagedResult<unknown>(lockedRaw, 1, 1).total,
      adminCount: normalizePagedResult<unknown>(adminRaw, 1, 1).total,
    };
  },
  getUser: async (id: string) => {
    const encodedId = normalizeIdForPath(id);
    const raw = await requestRaw<unknown>(`/admin/users/${encodedId}`);
    const entity = normalizeEntityResult<Record<string, unknown>>(raw, ['user', 'item']);
    const user = normalizeKalloUser(entity);
    if (user.id) {
      userAvatarCache.set(user.id, { avatar: user.avatar, fetchedAt: Date.now() });
    }
    const hasEmbeddedSessions =
      Array.isArray(entity?.sessions) || Array.isArray(entity?.activeSessions);
    if (!hasEmbeddedSessions) {
      try {
        const sessionsRaw = await requestRaw<unknown>(`/admin/users/${encodedId}/sessions`);
        user.sessions = normalizeListResult<unknown>(sessionsRaw).map(normalizeUserSession);
      } catch (err) {
        if (!(err instanceof ApiError && (err.status === 404 || err.status === 405))) {
          throw err;
        }
      }
    }
    return { user };
  },
  createUser: async (body: { name: string; email: string; password: string; role: UserRole; goal?: string }) => {
    const payload: Record<string, unknown> = {
      name: body.name,
      email: body.email,
      password: body.password,
      role: body.role,
    };
    if (body.goal && body.goal.trim()) {
      payload.goal = body.goal.trim();
    }
    const raw = await requestRaw<unknown>('/admin/users', { method: 'POST', body: JSON.stringify(payload) });
    return { user: normalizeKalloUser(normalizeEntityResult<unknown>(raw, ['user', 'item'])) };
  },
  toggleUserLock: async (id: string, status?: UserStatus) => {
    const encodedId = normalizeIdForPath(id);
    let nextBackendStatus: 'ACTIVE' | 'DISABLED';
    if (status) {
      nextBackendStatus = status === 'locked' ? 'DISABLED' : 'ACTIVE';
    } else {
      const current = await requestRaw<unknown>(`/admin/users/${encodedId}`);
      const entity = normalizeEntityResult<Record<string, unknown>>(current, ['user', 'item']);
      const currentStatus = String(entity?.status ?? 'ACTIVE').toUpperCase();
      nextBackendStatus = currentStatus === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    }
    const raw = await requestRaw<unknown>(`/admin/users/${encodedId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextBackendStatus, reason: 'Updated by admin console' }),
    });
    return { user: normalizeKalloUser(normalizeEntityResult<unknown>(raw, ['user', 'item'])) };
  },
  assignUserRole: async (id: string, role: UserRole) => {
    const raw = await requestRaw<unknown>(`/admin/users/${normalizeIdForPath(id)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role, reason: 'Updated by admin console' }),
    });
    return { user: normalizeKalloUser(normalizeEntityResult<unknown>(raw, ['user', 'item'])) };
  },
  revokeAllSessions: async (id: string) => {
    const encodedId = normalizeIdForPath(id);
    await requestRaw<unknown>(`/admin/users/${encodedId}/sessions/revoke-all`, { method: 'POST' });
    return kalloApi.getUser(id);
  },
  revokeSingleSession: async (id: string, sessionId: string) => {
    const encodedId = normalizeIdForPath(id);
    await requestRaw<unknown>(
      `/admin/users/${encodedId}/sessions/${encodeURIComponent(sessionId)}`,
      { method: 'DELETE' }
    );
    return kalloApi.getUser(id);
  },
  listUserAuditLogs: async (userId: string, page = 1, size = 10) => {
    const cleanId = userId.trim().replace(/^#/, '');
    const qs = new URLSearchParams({
      targetType: 'USER',
      targetId: cleanId,
      page: String(toZeroBasedPage(page)),
      size: String(size),
    });
    const raw = await requestRaw<unknown>(`/admin/audit-logs?${qs.toString()}`);
    const paged = normalizePagedResult<unknown>(raw, page, size);
    const normalized = paged.items.map(normalizeAdminAuditLogItem);
    const targetLower = cleanId.toLowerCase();
    const matchesTarget = (item: AdminAuditLogItem) =>
      item.targetType === 'USER' &&
      (item.targetId ?? '').trim().replace(/^#/, '').toLowerCase() === targetLower;
    const allMatch = normalized.every(matchesTarget);

    if (allMatch) {
      return {
        items: normalized,
        total: paged.total,
        page: extractZeroBasedPage(paged.raw, page),
        pageSize: paged.pageSize,
        totalPages: paged.totalPages,
      };
    }

    const filtered = normalized.filter(matchesTarget);
    const total = filtered.length;
    return {
      items: filtered,
      total,
      page: 1,
      pageSize: Math.max(1, size),
      totalPages: Math.max(1, Math.ceil(total / Math.max(1, size))),
    };
  },

  // Foods
  listFoods: async (params?: {
    search?: string;
    category?: string;
    source?: string;
    showHidden?: boolean;
    hasImage?: boolean;
    page?: number;
    pageSize?: number;
  }): Promise<FoodsListResponse> => {
    const qs = new URLSearchParams();
    if (params?.search?.trim()) qs.set('q', params.search.trim());
    const category = normalizeEnumFilter(params?.category);
    if (category) qs.set('category', category);
    const rawSource = normalizeEnumFilter(params?.source);
    const source = rawSource === 'BARCODE' ? 'OFF' : rawSource;
    if (source === 'SYSTEM' || source === 'OFF') qs.set('source', source);
    qs.set('visibility', params?.showHidden ? 'ALL' : 'ACTIVE');
    if (typeof params?.hasImage === 'boolean') qs.set('hasImage', String(params.hasImage));
    qs.set('page', String(toZeroBasedPage(params?.page)));
    qs.set('size', String(params?.pageSize ?? 50));
    const query = qs.toString();
    const raw = await requestRaw<unknown>(`/admin/foods${query ? `?${query}` : ''}`);
    const paged = normalizePagedResult<unknown>(raw, params?.page ?? 1, params?.pageSize ?? 50);
    return {
      items: paged.items.map(normalizeFoodItem),
      total: paged.total,
      page: extractZeroBasedPage(paged.raw, params?.page ?? 1),
      pageSize: paged.pageSize,
      totalPages: paged.totalPages,
      categories: Array.isArray(paged.raw.categories) ? (paged.raw.categories as string[]) : undefined,
      pendingReviewCount:
        typeof paged.raw.pendingReviewCount === 'number' ? paged.raw.pendingReviewCount : undefined,
    };
  },
  getFood: async (id: string) => {
    const raw = await requestRaw<unknown>(`/admin/foods/${normalizeIdForPath(id)}`);
    return { food: normalizeFoodItem(normalizeEntityResult<unknown>(raw, ['food', 'item'])) };
  },
  createFood: async (
    food: Partial<FoodItem> & { asDraft?: boolean },
    options?: { imageUrl?: string | null }
  ) => {
    const payload = buildAdminFoodPayload(food, {
      includeVersion: false,
      ...(options && 'imageUrl' in options ? { imageUrl: options.imageUrl } : {}),
    });
    const raw = await requestRaw<unknown>('/admin/foods', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return { food: normalizeFoodItem(normalizeEntityResult<unknown>(raw, ['food', 'item'])) };
  },
  updateFood: async (
    id: string,
    food: Partial<FoodItem> & { asDraft?: boolean },
    options?: { imageUrl?: string | null }
  ) => {
    const encodedId = normalizeIdForPath(id);
    let version = typeof food.version === 'number' ? food.version : undefined;
    if (version === undefined) {
      const current = await requestRaw<unknown>(`/admin/foods/${encodedId}`);
      const entity = normalizeEntityResult<Record<string, unknown>>(current, ['food', 'item']);
      version = typeof entity?.version === 'number' ? entity.version : 0;
    }
    const payload = buildAdminFoodPayload(
      { ...food, version },
      {
        includeVersion: true,
        ...(options && 'imageUrl' in options ? { imageUrl: options.imageUrl } : {}),
      }
    );
    const raw = await requestRaw<unknown>(`/admin/foods/${encodedId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return { food: normalizeFoodItem(normalizeEntityResult<unknown>(raw, ['food', 'item'])) };
  },
  uploadFoodImage: async (id: string, file: File): Promise<{ food: FoodItem }> => {
    const formData = new FormData();
    formData.append('file', file);
    const raw = await requestRaw<unknown>(`/admin/foods/${normalizeIdForPath(id)}/image`, {
      method: 'POST',
      body: formData,
    });
    return { food: normalizeFoodItem(normalizeEntityResult<unknown>(raw, ['food', 'item'])) };
  },
  deleteFoodImage: async (id: string): Promise<void> => {
    await requestRaw<void>(`/admin/foods/${normalizeIdForPath(id)}/image`, {
      method: 'DELETE',
    });
  },
  getSubmission: async (id: string): Promise<{ submission: FoodSubmission }> => {
    const raw = await requestRaw<unknown>(`/admin/food-submissions/${normalizeIdForPath(id)}`);
    return {
      submission: normalizeFoodSubmission(normalizeEntityResult<unknown>(raw, ['submission', 'item'])),
    };
  },
  toggleFoodVisibility: async (id: string, hidden?: boolean) => {
    const encodedId = normalizeIdForPath(id);
    let shouldHide: boolean;
    if (hidden !== undefined) {
      shouldHide = hidden;
    } else {
      const current = await requestRaw<unknown>(`/admin/foods/${encodedId}`);
      const entity = normalizeEntityResult<Record<string, unknown>>(current, ['food', 'item']);
      const isCurrentlyHidden =
        Boolean(entity?.hidden) ||
        Boolean(entity?.deletedAt) ||
        String(entity?.visibility ?? '').toUpperCase() === 'HIDDEN';
      shouldHide = !isCurrentlyHidden;
    }
    const raw = shouldHide
      ? await requestRaw<unknown>(`/admin/foods/${encodedId}/hide`, {
          method: 'POST',
          body: JSON.stringify({ reason: 'Hidden by admin console' }),
        })
      : await requestRaw<unknown>(`/admin/foods/${encodedId}/restore`, {
          method: 'POST',
        });
    return { food: normalizeFoodItem(normalizeEntityResult<unknown>(raw, ['food', 'item'])) };
  },
  importFoods: async (items: Array<Record<string, unknown>>) => {
    const raw = await requestRaw<unknown>('/admin/foods/import', {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
    const unwrapped = unwrapSpringPayload<unknown>(raw);
    if (Array.isArray(unwrapped)) {
      return {
        created: unwrapped.map(normalizeFoodItem),
        errors: [] as Array<{ index: number; message: string }>,
      };
    }
    const obj = (unwrapped ?? {}) as {
      created?: unknown[];
      items?: unknown[];
      errors?: Array<{ index: number; message: string }>;
    };
    return {
      created: (obj.created ?? obj.items ?? []).map(normalizeFoodItem),
      errors: obj.errors ?? [],
    };
  },
  listSubmissions: async (status?: string) => {
    const qs = new URLSearchParams();
    const normalizedStatus = normalizeEnumFilter(status) ?? 'PENDING';
    qs.set('status', normalizedStatus);
    qs.set('page', '0');
    qs.set('size', '50');
    const raw = await requestRaw<unknown>(`/admin/food-submissions?${qs.toString()}`);
    return { items: normalizeListResult<unknown>(raw).map(normalizeFoodSubmission) };
  },
  approveSubmission: async (id: string, rewardCoin: boolean, food?: Partial<FoodItem>) => {
    const raw = await requestRaw<unknown>(`/admin/food-submissions/${normalizeIdForPath(id)}/approve`, {
      method: 'POST',
      body: JSON.stringify({ rewardCoin, food }),
    });
    const payload = unwrapSpringPayload<Record<string, unknown>>(raw) ?? {};
    return {
      submission: normalizeFoodSubmission(payload.submission ?? { id, status: 'approved' }),
      food: normalizeFoodItem(payload.food ?? payload),
    };
  },
  rejectSubmission: async (id: string, reason: string) => {
    const raw = await requestRaw<unknown>(`/admin/food-submissions/${normalizeIdForPath(id)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    return { submission: normalizeFoodSubmission(normalizeEntityResult<unknown>(raw, ['submission', 'item'])) };
  },

  // Ingredients
  listIngredients: async (params?: {
    q?: string;
    allergen?: 'ALL' | 'allergen' | 'safe';
    status?: 'ALL' | 'active' | 'inactive';
    page?: number;
    size?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.q?.trim()) qs.set('q', params.q.trim());
    if (params?.allergen === 'allergen') qs.set('allergen', 'true');
    if (params?.allergen === 'safe') qs.set('allergen', 'false');
    if (params?.status === 'active') qs.set('active', 'true');
    if (params?.status === 'inactive') qs.set('active', 'false');
    const page = params?.page ?? 1;
    const size = params?.size ?? 100;
    qs.set('page', String(toZeroBasedPage(page)));
    qs.set('size', String(size));
    const raw = await requestRaw<unknown>(`/admin/ingredients?${qs.toString()}`);
    const paged = normalizePagedResult<unknown>(raw, page, size);
    return {
      items: paged.items.map(normalizeIngredientItem),
      total: paged.total,
      page: extractZeroBasedPage(paged.raw, page),
      pageSize: paged.pageSize,
      totalPages: paged.totalPages,
    };
  },
  createIngredient: async (item: Partial<IngredientItem>) => {
    const payload = buildIngredientPayload(item, { includeVersion: false });
    const raw = await requestRaw<unknown>('/admin/ingredients', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return { item: normalizeIngredientItem(normalizeEntityResult<unknown>(raw, ['item', 'ingredient'])) };
  },
  updateIngredient: async (id: string, item: Partial<IngredientItem>) => {
    const payload = buildIngredientPayload(item, { includeVersion: true });
    const raw = await requestRaw<unknown>(`/admin/ingredients/${normalizeIdForPath(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return { item: normalizeIngredientItem(normalizeEntityResult<unknown>(raw, ['item', 'ingredient'])) };
  },
  toggleIngredient: async (id: string) => {
    const encodedId = normalizeIdForPath(id);
    const current = await requestRaw<unknown>(`/admin/ingredients/${encodedId}`);
    const entity = normalizeEntityResult<Record<string, unknown>>(current, ['item', 'ingredient']);
    const action = entity?.active === false || entity?.isActive === false ? 'activate' : 'deactivate';
    const raw = await requestRaw<unknown>(`/admin/ingredients/${encodedId}/${action}`, {
      method: 'POST',
      body: JSON.stringify({ reason: 'Updated by admin console' }),
    });
    return { item: normalizeIngredientItem(normalizeEntityResult<unknown>(raw, ['item', 'ingredient'])) };
  },

  // Activity Types
  listActivities: async (params?: {
    q?: string;
    category?: 'all' | ActivityCategory;
    status?: 'all' | 'active' | 'inactive';
    sort?: string;
    page?: number;
    size?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.q?.trim()) qs.set('q', params.q.trim());
    const category = toBackendActivityCategory(params?.category);
    if (category) qs.set('category', category);
    if (params?.status === 'active') qs.set('active', 'true');
    if (params?.status === 'inactive') qs.set('active', 'false');
    qs.set('sort', params?.sort?.trim() || 'sortOrder,asc');
    const page = params?.page ?? 1;
    const size = params?.size ?? 100;
    qs.set('page', String(toZeroBasedPage(page)));
    qs.set('size', String(size));
    const raw = await requestRaw<unknown>(`/admin/activity-types?${qs.toString()}`);
    const paged = normalizePagedResult<unknown>(raw, page, size);
    return {
      items: paged.items.map(normalizeActivityTypeItem),
      total: paged.total,
      page: extractZeroBasedPage(paged.raw, page),
      pageSize: paged.pageSize,
      totalPages: paged.totalPages,
    };
  },
  getActivity: async (code: string): Promise<{ item: ActivityTypeItem }> => {
    const raw = await requestRaw<unknown>(`/admin/activity-types/${normalizeIdForPath(code)}`);
    return {
      item: normalizeActivityTypeItem(normalizeEntityResult<unknown>(raw, ['item', 'activityType'])),
    };
  },
  createActivity: async (
    item: Partial<ActivityTypeItem>,
    options?: { imageUrl?: string | null }
  ) => {
    const payload = buildCreateActivityTypePayload(item, options);
    const raw = await requestRaw<unknown>('/admin/activity-types', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return { item: normalizeActivityTypeItem(normalizeEntityResult<unknown>(raw, ['item', 'activityType'])) };
  },
  updateActivity: async (
    code: string,
    item: Partial<ActivityTypeItem>,
    options?: { imageUrl?: string | null; reason?: string; confirmLargeChange?: boolean }
  ) => {
    const encodedCode = normalizeIdForPath(code);
    let version = typeof item.version === 'number' ? item.version : undefined;
    if (version === undefined) {
      const current = await requestRaw<unknown>(`/admin/activity-types/${encodedCode}`);
      const entity = normalizeEntityResult<Record<string, unknown>>(current, ['item', 'activityType']);
      version = typeof entity?.version === 'number' ? entity.version : 0;
    }
    const payload = buildUpdateActivityTypePayload(item, {
      version,
      ...(options && 'imageUrl' in options ? { imageUrl: options.imageUrl } : {}),
      reason: options?.reason,
      confirmLargeChange: options?.confirmLargeChange,
    });
    const raw = await requestRaw<unknown>(`/admin/activity-types/${encodedCode}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return { item: normalizeActivityTypeItem(normalizeEntityResult<unknown>(raw, ['item', 'activityType'])) };
  },
  uploadActivityImage: async (code: string, file: File): Promise<{ item: ActivityTypeItem }> => {
    const formData = new FormData();
    formData.append('file', file);
    const raw = await requestRaw<unknown>(`/admin/activity-types/${normalizeIdForPath(code)}/image`, {
      method: 'POST',
      body: formData,
    });
    return { item: normalizeActivityTypeItem(normalizeEntityResult<unknown>(raw, ['item', 'activityType'])) };
  },
  deleteActivityImage: async (code: string): Promise<void> => {
    await requestRaw<void>(`/admin/activity-types/${normalizeIdForPath(code)}/image`, {
      method: 'DELETE',
    });
  },
  toggleActivity: async (id: string) => {
    const encodedId = normalizeIdForPath(id);
    const current = await requestRaw<unknown>(`/admin/activity-types/${encodedId}`);
    const entity = normalizeEntityResult<Record<string, unknown>>(current, ['item', 'activityType']);
    const action = entity?.active === false ? 'activate' : 'deactivate';
    const raw = await requestRaw<unknown>(`/admin/activity-types/${encodedId}/${action}`, {
      method: 'POST',
      body: JSON.stringify({ reason: 'Updated by admin console' }),
    });
    return { item: normalizeActivityTypeItem(normalizeEntityResult<unknown>(raw, ['item', 'activityType'])) };
  },

  // Chronic Conditions
  listConditions: async (params?: {
    q?: string;
    status?: 'all' | 'active' | 'inactive';
    page?: number;
    size?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.q?.trim()) qs.set('q', params.q.trim());
    if (params?.status === 'active') qs.set('active', 'true');
    if (params?.status === 'inactive') qs.set('active', 'false');
    qs.set('includeUsage', 'true');
    const page = params?.page ?? 1;
    const size = params?.size ?? 100;
    qs.set('page', String(toZeroBasedPage(page)));
    qs.set('size', String(size));
    const raw = await requestRaw<unknown>(`/admin/chronic-conditions?${qs.toString()}`);
    const paged = normalizePagedResult<unknown>(raw, page, size);
    return {
      items: paged.items.map(normalizeChronicConditionItem),
      total: paged.total,
      page: extractZeroBasedPage(paged.raw, page),
      pageSize: paged.pageSize,
      totalPages: paged.totalPages,
    };
  },
  createCondition: async (item: Partial<ChronicConditionItem>) => {
    const payload = {
      code: (item.code ?? '').trim().toUpperCase(),
      name: (item.name ?? '').trim(),
      description: (item.description ?? '').trim(),
      active: item.active ?? true,
    };
    const raw = await requestRaw<unknown>('/admin/chronic-conditions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return { item: normalizeChronicConditionItem(normalizeEntityResult<unknown>(raw, ['item', 'condition'])) };
  },
  updateCondition: async (id: string, item: Partial<ChronicConditionItem>) => {
    const payload: Record<string, unknown> = {
      code: (item.code ?? '').trim().toUpperCase(),
      name: (item.name ?? '').trim(),
      description: (item.description ?? '').trim(),
      active: item.active ?? true,
    };
    if (typeof item.version === 'number') {
      payload.version = item.version;
    }
    const raw = await requestRaw<unknown>(`/admin/chronic-conditions/${normalizeIdForPath(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return { item: normalizeChronicConditionItem(normalizeEntityResult<unknown>(raw, ['item', 'condition'])) };
  },
  toggleCondition: async (id: string) => {
    const encodedId = normalizeIdForPath(id);
    const current = await requestRaw<unknown>(`/admin/chronic-conditions/${encodedId}`);
    const entity = normalizeEntityResult<Record<string, unknown>>(current, ['item', 'condition']);
    const action = entity?.active === false ? 'activate' : 'deactivate';
    const raw = await requestRaw<unknown>(`/admin/chronic-conditions/${encodedId}/${action}`, {
      method: 'POST',
      body: JSON.stringify({ reason: 'Updated by admin console' }),
    });
    return { item: normalizeChronicConditionItem(normalizeEntityResult<unknown>(raw, ['item', 'condition'])) };
  },

  // Badges
  listBadges: async (params?: {
    q?: string;
    ruleType?: 'ALL' | BadgeRuleType;
    status?: 'ALL' | 'active' | 'inactive';
    sort?: string;
    page?: number;
    size?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.q?.trim()) qs.set('q', params.q.trim());
    const ruleType = normalizeEnumFilter(params?.ruleType);
    if (ruleType) qs.set('ruleType', ruleType);
    if (params?.status === 'active') qs.set('active', 'true');
    if (params?.status === 'inactive') qs.set('active', 'false');
    qs.set('includeStats', 'true');
    qs.set('sort', params?.sort?.trim() || 'sortOrder,asc');
    const page = params?.page ?? 1;
    const size = params?.size ?? 100;
    qs.set('page', String(toZeroBasedPage(page)));
    qs.set('size', String(size));
    const raw = await requestRaw<unknown>(`/admin/badges?${qs.toString()}`);
    const paged = normalizePagedResult<unknown>(raw, page, size);
    return {
      items: paged.items.map(normalizeBadgeItem),
      total: paged.total,
      page: extractZeroBasedPage(paged.raw, page),
      pageSize: paged.pageSize,
      totalPages: paged.totalPages,
    };
  },
  createBadge: async (item: Partial<BadgeItem>) => {
    const ruleType = item.ruleType ?? 'STREAK_DAYS';
    const payload = {
      name: item.name ?? '',
      description: item.description ?? '',
      ruleType,
      threshold: ruleType === 'FIRST_LOG' ? 1 : (item.threshold ?? 1),
      points: item.kPoints ?? 0,
      active: item.active ?? true,
      sortOrder: item.displayOrder ?? 0,
    };
    const raw = await requestRaw<unknown>('/admin/badges', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return { item: normalizeBadgeItem(normalizeEntityResult<unknown>(raw, ['item', 'badge'])) };
  },
  updateBadge: async (id: string, item: Partial<BadgeItem>) => {
    const encodedId = normalizeIdForPath(id);
    let version = typeof item.version === 'number' ? item.version : undefined;
    if (version === undefined) {
      const current = await requestRaw<unknown>(`/admin/badges/${encodedId}`);
      const entity = normalizeEntityResult<Record<string, unknown>>(current, ['item', 'badge']);
      version = typeof entity?.version === 'number' ? entity.version : 0;
    }
    const ruleType = item.ruleType ?? 'STREAK_DAYS';
    const payload = {
      version,
      name: item.name ?? '',
      description: item.description ?? '',
      ruleType,
      threshold: ruleType === 'FIRST_LOG' ? 1 : (item.threshold ?? 1),
      points: item.kPoints ?? 0,
      active: item.active ?? true,
      sortOrder: item.displayOrder ?? 0,
      reason: 'Updated by admin console',
    };
    const raw = await requestRaw<unknown>(`/admin/badges/${encodedId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return { item: normalizeBadgeItem(normalizeEntityResult<unknown>(raw, ['item', 'badge'])) };
  },
  toggleBadge: async (id: string) => {
    const encodedId = normalizeIdForPath(id);
    const current = await requestRaw<unknown>(`/admin/badges/${encodedId}`);
    const entity = normalizeEntityResult<Record<string, unknown>>(current, ['item', 'badge']);
    const action = entity?.active === false ? 'activate' : 'deactivate';
    const version = typeof entity?.version === 'number' ? entity.version : 0;
    const raw = await requestRaw<unknown>(`/admin/badges/${encodedId}/${action}`, {
      method: 'POST',
      body: JSON.stringify({ version, reason: 'Updated by admin console' }),
    });
    return { item: normalizeBadgeItem(normalizeEntityResult<unknown>(raw, ['item', 'badge'])) };
  },
  getBadgeStats: async (id: string, days = 30): Promise<AdminBadgeStats> => {
    const raw = await requestRaw<unknown>(
      `/admin/badges/${normalizeIdForPath(id)}/stats?days=${encodeURIComponent(String(days))}`
    );
    return normalizeAdminBadgeStats(raw);
  },
  listBadgeRecipients: async (
    id: string,
    params?: { q?: string; from?: string; to?: string; page?: number; size?: number }
  ) => {
    const qs = new URLSearchParams();
    if (params?.q?.trim()) qs.set('q', params.q.trim());
    if (params?.from?.trim()) qs.set('from', params.from.trim());
    if (params?.to?.trim()) qs.set('to', params.to.trim());
    qs.set('page', String(toZeroBasedPage(params?.page)));
    qs.set('size', String(params?.size ?? 10));
    const raw = await requestRaw<unknown>(
      `/admin/badges/${normalizeIdForPath(id)}/recipients?${qs.toString()}`
    );
    const paged = normalizePagedResult<unknown>(raw, params?.page ?? 1, params?.size ?? 10);
    return {
      items: paged.items.map(normalizeAdminBadgeRecipient),
      total: paged.total,
      page: extractZeroBasedPage(paged.raw, params?.page ?? 1),
      pageSize: paged.pageSize,
      totalPages: paged.totalPages,
    };
  },

  // User Gamification State & Adjustments
  getUserGameState: async (userId: string): Promise<AdminUserGameState> => {
    const raw = await requestRaw<unknown>(`/admin/users/${normalizeIdForPath(userId)}/game`);
    return normalizeAdminUserGameState(raw);
  },
  listUserPointTransactions: async (userId: string, page = 1, size = 10) => {
    const qs = new URLSearchParams({
      page: String(toZeroBasedPage(page)),
      size: String(size),
    });
    const raw = await requestRaw<unknown>(
      `/admin/users/${normalizeIdForPath(userId)}/game/point-transactions?${qs.toString()}`
    );
    const paged = normalizePagedResult<unknown>(raw, page, size);
    return {
      items: paged.items.map(normalizeAdminPointTransaction),
      total: paged.total,
      page: extractZeroBasedPage(paged.raw, page),
      pageSize: paged.pageSize,
      totalPages: paged.totalPages,
    };
  },
  listUserGameAdjustments: async (userId: string, page = 1, size = 10) => {
    const qs = new URLSearchParams({
      page: String(toZeroBasedPage(page)),
      size: String(size),
    });
    const raw = await requestRaw<unknown>(
      `/admin/users/${normalizeIdForPath(userId)}/game/adjustments?${qs.toString()}`
    );
    const paged = normalizePagedResult<unknown>(raw, page, size);
    return {
      items: paged.items.map(normalizeAdminGameAdjustment),
      total: paged.total,
      page: extractZeroBasedPage(paged.raw, page),
      pageSize: paged.pageSize,
      totalPages: paged.totalPages,
    };
  },
  adjustUserPoints: async (
    userId: string,
    body: { clientRequestId: string; delta: number; reason: string }
  ): Promise<AdminPointsAdjustmentResult> => {
    const raw = await requestRaw<unknown>(
      `/admin/users/${normalizeIdForPath(userId)}/game/points-adjustments`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
    return normalizeAdminPointsAdjustmentResult(raw);
  },
  previewUserStreak: async (
    userId: string,
    body: { op: StreakAdjustmentOp; from: string; to: string; resetLongest?: boolean }
  ): Promise<AdminStreakAdjustmentResult> => {
    const raw = await requestRaw<unknown>(
      `/admin/users/${normalizeIdForPath(userId)}/game/streak-adjustments/preview`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
    return normalizeAdminStreakAdjustmentResult(raw);
  },
  adjustUserStreak: async (
    userId: string,
    body: {
      clientRequestId: string;
      op: StreakAdjustmentOp;
      from: string;
      to: string;
      resetLongest?: boolean;
      reason: string;
    }
  ): Promise<AdminStreakAdjustmentResult> => {
    const raw = await requestRaw<unknown>(
      `/admin/users/${normalizeIdForPath(userId)}/game/streak-adjustments`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
    return normalizeAdminStreakAdjustmentResult(raw);
  },

  // Push Notification Campaigns & Audience
  getNotificationAudienceOptions: async (): Promise<AdminNotificationAudienceOptions> => {
    const raw = await requestRaw<unknown>('/admin/notifications/audience-options');
    return normalizeNotificationAudienceOptions(raw);
  },
  estimateNotificationAudience: async (
    filter: Partial<NotificationAudienceFilter>
  ): Promise<AdminNotificationAudienceEstimate> => {
    const body = {
      platforms: filter.platforms ?? [],
      appVersions: filter.appVersions ?? [],
      goals: filter.goals ?? [],
    };
    const raw = await requestRaw<unknown>('/admin/notifications/campaigns/estimate', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return normalizeNotificationAudienceEstimate(raw);
  },
  listCampaigns: async (params?: {
    q?: string;
    status?: PushCampaignStatus | 'ALL';
    templateId?: string;
    from?: string;
    to?: string;
    sort?: string;
    page?: number;
    size?: number;
  }): Promise<NotificationCampaignsListResponse> => {
    const qs = new URLSearchParams();
    if (params?.q?.trim()) qs.set('q', params.q.trim());
    const status = normalizeEnumFilter(params?.status);
    if (status) qs.set('status', status);
    if (params?.templateId?.trim()) qs.set('templateId', params.templateId.trim());
    if (params?.from?.trim()) qs.set('from', params.from.trim());
    if (params?.to?.trim()) qs.set('to', params.to.trim());
    if (params?.sort?.trim()) qs.set('sort', params.sort.trim());
    qs.set('page', String(toZeroBasedPage(params?.page)));
    qs.set('size', String(params?.size ?? 20));
    const raw = await requestRaw<unknown>(`/admin/notifications/campaigns?${qs.toString()}`);
    const paged = normalizePagedResult<unknown>(raw, params?.page ?? 1, params?.size ?? 20);
    return {
      items: paged.items.map(normalizePushCampaignItem),
      total: paged.total,
      page: extractZeroBasedPage(paged.raw, params?.page ?? 1),
      pageSize: paged.pageSize,
      totalPages: paged.totalPages,
    };
  },
  getCampaign: async (id: string): Promise<{ item: PushCampaignItem }> => {
    const raw = await requestRaw<unknown>(`/admin/notifications/campaigns/${normalizeIdForPath(id)}`);
    return {
      item: normalizePushCampaignItem(normalizeEntityResult<unknown>(raw, ['item', 'campaign'])),
    };
  },
  createCampaign: async (payload: CreateCampaignPayload): Promise<{ item: PushCampaignItem }> => {
    const raw = await requestRaw<unknown>('/admin/notifications/campaigns', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return {
      item: normalizePushCampaignItem(normalizeEntityResult<unknown>(raw, ['item', 'campaign'])),
    };
  },
  updateCampaign: async (
    id: string,
    payload: UpdateCampaignPayload
  ): Promise<{ item: PushCampaignItem }> => {
    const raw = await requestRaw<unknown>(`/admin/notifications/campaigns/${normalizeIdForPath(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return {
      item: normalizePushCampaignItem(normalizeEntityResult<unknown>(raw, ['item', 'campaign'])),
    };
  },
  scheduleCampaign: async (
    id: string,
    payload: ScheduleCampaignPayload
  ): Promise<{ item: PushCampaignItem }> => {
    const raw = await requestRaw<unknown>(
      `/admin/notifications/campaigns/${normalizeIdForPath(id)}/schedule`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return {
      item: normalizePushCampaignItem(normalizeEntityResult<unknown>(raw, ['item', 'campaign'])),
    };
  },
  sendCampaignNow: async (
    id: string,
    payload: SendCampaignPayload
  ): Promise<{ item: PushCampaignItem }> => {
    const raw = await requestRaw<unknown>(
      `/admin/notifications/campaigns/${normalizeIdForPath(id)}/send`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return {
      item: normalizePushCampaignItem(normalizeEntityResult<unknown>(raw, ['item', 'campaign'])),
    };
  },
  cancelCampaign: async (
    id: string,
    payload: VersionedReasonPayload
  ): Promise<{ item: PushCampaignItem }> => {
    const raw = await requestRaw<unknown>(
      `/admin/notifications/campaigns/${normalizeIdForPath(id)}/cancel`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return {
      item: normalizePushCampaignItem(normalizeEntityResult<unknown>(raw, ['item', 'campaign'])),
    };
  },

  // Admin Notification Templates
  listNotificationTemplates: async (params?: {
    q?: string;
    active?: boolean | 'ALL';
    sort?: string;
    page?: number;
    size?: number;
  }): Promise<NotificationTemplatesListResponse> => {
    const qs = new URLSearchParams();
    if (params?.q?.trim()) qs.set('q', params.q.trim());
    if (typeof params?.active === 'boolean') qs.set('active', String(params.active));
    if (params?.sort?.trim()) qs.set('sort', params.sort.trim());
    qs.set('page', String(toZeroBasedPage(params?.page)));
    qs.set('size', String(params?.size ?? 20));
    const raw = await requestRaw<unknown>(`/admin/notifications/templates?${qs.toString()}`);
    const paged = normalizePagedResult<unknown>(raw, params?.page ?? 1, params?.size ?? 20);
    return {
      items: paged.items.map(normalizeAdminNotificationTemplate),
      total: paged.total,
      page: extractZeroBasedPage(paged.raw, params?.page ?? 1),
      pageSize: paged.pageSize,
      totalPages: paged.totalPages,
    };
  },
  getNotificationTemplate: async (id: string): Promise<{ item: AdminNotificationTemplate }> => {
    const raw = await requestRaw<unknown>(`/admin/notifications/templates/${normalizeIdForPath(id)}`);
    return {
      item: normalizeAdminNotificationTemplate(
        normalizeEntityResult<unknown>(raw, ['item', 'template'])
      ),
    };
  },
  createNotificationTemplate: async (
    payload: CreateTemplatePayload
  ): Promise<{ item: AdminNotificationTemplate }> => {
    const raw = await requestRaw<unknown>('/admin/notifications/templates', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return {
      item: normalizeAdminNotificationTemplate(
        normalizeEntityResult<unknown>(raw, ['item', 'template'])
      ),
    };
  },
  updateNotificationTemplate: async (
    id: string,
    payload: UpdateTemplatePayload
  ): Promise<{ item: AdminNotificationTemplate }> => {
    const raw = await requestRaw<unknown>(
      `/admin/notifications/templates/${normalizeIdForPath(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    );
    return {
      item: normalizeAdminNotificationTemplate(
        normalizeEntityResult<unknown>(raw, ['item', 'template'])
      ),
    };
  },
  activateNotificationTemplate: async (
    id: string,
    payload: VersionedReasonPayload
  ): Promise<{ item: AdminNotificationTemplate }> => {
    const raw = await requestRaw<unknown>(
      `/admin/notifications/templates/${normalizeIdForPath(id)}/activate`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return {
      item: normalizeAdminNotificationTemplate(
        normalizeEntityResult<unknown>(raw, ['item', 'template'])
      ),
    };
  },
  deactivateNotificationTemplate: async (
    id: string,
    payload: VersionedReasonPayload
  ): Promise<{ item: AdminNotificationTemplate }> => {
    const raw = await requestRaw<unknown>(
      `/admin/notifications/templates/${normalizeIdForPath(id)}/deactivate`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return {
      item: normalizeAdminNotificationTemplate(
        normalizeEntityResult<unknown>(raw, ['item', 'template'])
      ),
    };
  },

  // Admin Bell Notifications
  listAdminNotifications: async (params?: {
    cursor?: string;
    limit?: number;
    unreadOnly?: boolean;
  }): Promise<NotificationPageResult> => {
    const qs = new URLSearchParams();
    if (params?.cursor) qs.set('cursor', params.cursor);
    qs.set('limit', String(params?.limit ?? 20));
    if (params?.unreadOnly !== undefined) qs.set('unreadOnly', String(params.unreadOnly));
    const raw = await requestRaw<unknown>(`/notifications?${qs.toString()}`);
    return normalizeNotificationPage(raw);
  },
  getUnreadNotificationsCount: async (): Promise<{ count: number }> => {
    const raw = await requestRaw<unknown>('/notifications/unread-count');
    const payload = unwrapSpringPayload<Record<string, unknown>>(raw);
    const count = Number(payload?.count ?? 0);
    return { count: Number.isFinite(count) && count >= 0 ? Math.trunc(count) : 0 };
  },
  markAllAdminNotificationsRead: async (): Promise<void> => {
    await requestRaw<void>('/notifications/read-all', { method: 'PUT' });
  },
  markAdminNotificationRead: async (id: string): Promise<void> => {
    await requestRaw<void>(`/notifications/${normalizeIdForPath(id)}/read`, {
      method: 'PUT',
    });
  },
  deleteAdminNotification: async (id: string): Promise<void> => {
    await requestRaw<void>(`/notifications/${normalizeIdForPath(id)}`, {
      method: 'DELETE',
    });
  },
};
