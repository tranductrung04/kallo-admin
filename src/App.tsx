import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ApiError,
  AuthUserProfile,
  clearAuthTokens,
  DashboardPayload,
  getAuthToken,
  getRefreshToken,
  kalloApi,
  setAuthToken,
  setOnUnauthorized,
  setRefreshToken,
  UsersListResponse,
} from './api/client';
import { AdminLayout } from './components/AdminLayout';
import { LoginView } from './components/LoginView';
import { ToastMessage, ToastStack } from './components/Toast';
import { useI18n } from './contexts/LanguageContext';
import { formatDisplayError } from './utils/errorMessage';
import {
  ActivityTypeItem,
  AdminNotificationAudienceOptions,
  AdminNotificationTemplate,
  BadgeItem,
  CampaignSendMode,
  ChronicConditionItem,
  FoodItem,
  FoodSubmission,
  ImportFoodRow,
  IngredientItem,
  KalloUser,
  NotificationItem,
  PushCampaignItem,
  RouteId,
  UserRole,
} from './types/kallo';
import {
  buildFoodDraftFromSubmission,
  getFoodEditPath,
  getNotificationCampaignEditPath,
  getPathForRoute,
  getSubmissionApprovePath,
  getUserDetailPath,
  normalizeEntityId,
  resolveRouteIdFromPathname,
} from './utils/routes';
import { formatDateTimeVn } from './utils/notificationHelpers';
import {
  applyThemeToDocument,
  getNextTheme,
  resolveInitialTheme,
  THEME_STORAGE_KEY,
  ThemeMode,
} from './utils/theme';
import { ActivitiesView } from './views/ActivitiesView';
import { BadgesView } from './views/BadgesView';
import { ConditionsView } from './views/ConditionsView';
import { DashboardView } from './views/DashboardView';
import { FoodFormView, SaveFoodOptions } from './views/FoodFormView';
import { FoodImportView } from './views/FoodImportView';
import { FoodReviewView } from './views/FoodReviewView';
import { FoodsView } from './views/FoodsView';
import { IngredientsView } from './views/IngredientsView';
import { NotificationCreateView } from './views/NotificationCreateView';
import { NotificationsView } from './views/NotificationsView';
import { NotFoundView } from './views/NotFoundView';
import { UserDetailView } from './views/UserDetailView';
import { CreateUserInput, UsersView } from './views/UsersView';

interface UserDetailRouteProps {
  users: KalloUser[];
  currentAdminId?: string;
  onBack: () => void;
  onConfirmLockToggle: (userId: string) => Promise<KalloUser | null>;
  onAssignRole: (userId: string, role: UserRole) => Promise<KalloUser | null>;
  onRevokeAllSessions: (userId: string) => Promise<KalloUser | null>;
  onRevokeSingleSession: (userId: string, sessionId: string) => Promise<KalloUser | null>;
  onNotify: (type: ToastMessage['type'], title: string, description?: string) => void;
}

function UserDetailRoute({
  users,
  currentAdminId,
  onBack,
  onConfirmLockToggle,
  onAssignRole,
  onRevokeAllSessions,
  onRevokeSingleSession,
  onNotify,
}: UserDetailRouteProps) {
  const { userId } = useParams<{ userId: string }>();
  const matchedInState = users.find((u) => normalizeEntityId(u.id) === normalizeEntityId(userId ?? ''));
  const [fetchedUser, setFetchedUser] = useState<KalloUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [detailRevision, setDetailRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    if (!userId) return;
    setFetchedUser(null);
    setLoading(!matchedInState);
    setNotFound(false);
    kalloApi
      .getUser(userId)
      .then((res) => {
        if (!cancelled) {
          setFetchedUser(res.user);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
          if (!matchedInState) setNotFound(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const refreshDetail = useCallback(async () => {
    setDetailRevision((rev) => rev + 1);
    if (!userId) return;
    try {
      const res = await kalloApi.getUser(userId);
      setFetchedUser(res.user);
    } catch {
      // ignore background refresh error
    }
  }, [userId]);

  const targetUser = fetchedUser ?? matchedInState;
  if (loading && !targetUser) {
    return (
      <div className="p-8 text-center text-sm font-semibold text-on-surface-variant">
        Loading...
      </div>
    );
  }
  if (notFound || !targetUser) {
    return <Navigate to={getPathForRoute('users')} replace />;
  }
  return (
    <UserDetailView
      key={targetUser.id}
      user={targetUser}
      currentAdminId={currentAdminId}
      detailRevision={detailRevision}
      onBack={onBack}
      onConfirmLockToggle={async (id) => {
        const updated = await onConfirmLockToggle(id);
        if (updated) {
          setFetchedUser(updated);
          await refreshDetail();
        }
      }}
      onAssignRole={async (id, role) => {
        const updated = await onAssignRole(id, role);
        if (updated) {
          setFetchedUser(updated);
          await refreshDetail();
        }
      }}
      onRevokeAllSessions={async (id) => {
        const updated = await onRevokeAllSessions(id);
        if (updated) {
          setFetchedUser(updated);
          await refreshDetail();
        }
      }}
      onRevokeSingleSession={async (id, sessionId) => {
        const updated = await onRevokeSingleSession(id, sessionId);
        if (updated) {
          setFetchedUser(updated);
          await refreshDetail();
        }
      }}
      onNotify={onNotify}
    />
  );
}

interface FoodEditRouteProps {
  foods: FoodItem[];
  ingredients: IngredientItem[];
  onCancel: () => void;
  onImageChanged: (food: FoodItem) => void;
  onNotify: (type: ToastMessage['type'], title: string, description?: string) => void;
  onSave: (food: FoodItem, asDraft: boolean, options?: SaveFoodOptions) => Promise<void> | void;
}

function FoodEditRoute({
  foods,
  ingredients,
  onCancel,
  onImageChanged,
  onNotify,
  onSave,
}: FoodEditRouteProps) {
  const { foodId } = useParams<{ foodId: string }>();
  const matchedInState = foods.find((f) => normalizeEntityId(f.id) === normalizeEntityId(foodId ?? ''));
  const [fetchedFood, setFetchedFood] = useState<FoodItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!foodId) return;
    setFetchedFood(null);
    setLoading(true);
    setNotFound(false);
    kalloApi
      .getFood(foodId)
      .then((res) => {
        if (!cancelled) {
          setFetchedFood(res.food);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
          if (!matchedInState) setNotFound(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [foodId]);

  const targetFood = fetchedFood ?? (loading ? null : matchedInState);
  if (loading && !targetFood) {
    return (
      <div className="p-8 text-center text-sm font-semibold text-on-surface-variant">
        Loading...
      </div>
    );
  }
  if (notFound || !targetFood) {
    return <Navigate to={getPathForRoute('foods')} replace />;
  }
  return (
    <FoodFormView
      key={targetFood.id}
      editingFood={targetFood}
      availableIngredients={ingredients}
      onCancel={onCancel}
      onImageChanged={(updated) => {
        setFetchedFood(updated);
        onImageChanged(updated);
      }}
      onNotify={onNotify}
      onSave={onSave}
    />
  );
}

interface SubmissionApproveRouteProps {
  submissions: FoodSubmission[];
  ingredients: IngredientItem[];
  onCancel: () => void;
  onNotify: (type: ToastMessage['type'], title: string, description?: string) => void;
  onSave: (
    food: FoodItem,
    asDraft: boolean,
    submissionId: string,
    options?: SaveFoodOptions
  ) => Promise<void> | void;
}

function SubmissionApproveRoute({
  submissions,
  ingredients,
  onCancel,
  onNotify,
  onSave,
}: SubmissionApproveRouteProps) {
  const { submissionId } = useParams<{ submissionId: string }>();
  const sub = submissions.find((s) => normalizeEntityId(s.id) === normalizeEntityId(submissionId ?? ''));
  const draftFood = useMemo(() => (sub ? buildFoodDraftFromSubmission(sub) : null), [sub]);
  if (!sub || !draftFood) {
    return <Navigate to={getPathForRoute('food-review')} replace />;
  }
  return (
    <FoodFormView
      key={sub.id}
      editingFood={draftFood}
      availableIngredients={ingredients}
      isSubmissionDraft
      onCancel={onCancel}
      onNotify={onNotify}
      onSave={(food, asDraft, options) => onSave(food, asDraft, sub.id, options)}
    />
  );
}

interface NotificationCampaignEditRouteProps {
  audienceOptions: AdminNotificationAudienceOptions | null;
  templates: AdminNotificationTemplate[];
  onBack: () => void;
  onSaved: (campaign: PushCampaignItem, mode: CampaignSendMode | 'UPDATE') => void;
  onNotify: (type: ToastMessage['type'], title: string, description?: string) => void;
}

function NotificationCampaignEditRoute({
  audienceOptions,
  templates,
  onBack,
  onSaved,
  onNotify,
}: NotificationCampaignEditRouteProps) {
  const { campaignId } = useParams<{ campaignId: string }>();
  const [campaign, setCampaign] = useState<PushCampaignItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!campaignId) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    setNotFound(false);
    kalloApi
      .getCampaign(campaignId)
      .then((res) => {
        if (cancelled) return;
        const item = res.item;
        if (item.status !== 'DRAFT' && item.status !== 'SCHEDULED') {
          setNotFound(true);
        } else {
          setCampaign(item);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setNotFound(true);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [campaignId]);

  if (loading) {
    return (
      <div className="p-8 text-center text-sm font-semibold text-on-surface-variant">
        Loading...
      </div>
    );
  }
  if (notFound || !campaign) {
    return <Navigate to={getPathForRoute('notifications')} replace />;
  }
  return (
    <NotificationCreateView
      key={campaign.id}
      editingCampaign={campaign}
      audienceOptions={audienceOptions}
      templates={templates}
      onBack={onBack}
      onSaved={onSaved}
      onNotify={onNotify}
    />
  );
}

export default function App() {
  const { lang, t, numberLocale } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();

  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(() => Boolean(getRefreshToken()));
  const [dashboardData, setDashboardData] = useState<DashboardPayload | null>(null);
  const [users, setUsers] = useState<KalloUser[]>([]);
  const [usersTotal, setUsersTotal] = useState<number>(0);
  const [usersStats, setUsersStats] = useState<UsersListResponse['stats'] | undefined>(undefined);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [foodsTotal, setFoodsTotal] = useState<number>(0);
  const [foodCategories, setFoodCategories] = useState<string[]>([]);
  const [serverPendingReviewCount, setServerPendingReviewCount] = useState<number>(0);

  const [importRows, setImportRows] = useState<ImportFoodRow[]>([]);
  const [submissions, setSubmissions] = useState<FoodSubmission[]>([]);
  const [ingredients, setIngredients] = useState<IngredientItem[]>([]);
  const [badges, setBadges] = useState<BadgeItem[]>([]);
  const [activities, setActivities] = useState<ActivityTypeItem[]>([]);
  const [conditions, setConditions] = useState<ChronicConditionItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [notificationsNextCursor, setNotificationsNextCursor] = useState<string | null>(null);
  const [notificationsUnreadOnly, setNotificationsUnreadOnly] = useState(false);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsLoadingMore, setNotificationsLoadingMore] = useState(false);
  const [notificationAudienceOptions, setNotificationAudienceOptions] =
    useState<AdminNotificationAudienceOptions | null>(null);
  const [notificationTemplates, setNotificationTemplates] = useState<AdminNotificationTemplate[]>([]);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return resolveInitialTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
    } catch {
      return 'dark';
    }
  });

  const activeRoute = useMemo(() => resolveRouteIdFromPathname(location.pathname), [location.pathname]);

  const handleNavigate = useCallback(
    (nextRoute: RouteId) => {
      navigate(getPathForRoute(nextRoute));
    },
    [navigate]
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  useEffect(() => {
    applyThemeToDocument(theme, document.documentElement);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => getNextTheme(prev));
  }, []);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `tst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showApiError = useCallback(
    (err: unknown) => {
      notify('error', t('toast.apiError'), formatDisplayError(err, t));
    },
    [notify, t]
  );

  // Restore session on page reload (F5) when a refresh token exists
  useEffect(() => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      setAuthChecking(false);
      return;
    }
    let cancelled = false;
    kalloApi
      .refreshSession()
      .then((res) => {
        if (cancelled) return;
        if (res.user.role !== 'ADMIN') {
          clearAuthTokens();
          setAuthUser(null);
          return;
        }
        setAuthUser(res.user);
      })
      .catch(() => {
        if (cancelled) return;
        clearAuthTokens();
        setAuthUser(null);
      })
      .finally(() => {
        if (!cancelled) {
          setAuthChecking(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Clear local auth session cleanly on 401 and inform the user
  useEffect(() => {
    setOnUnauthorized(() => {
      const hadToken = Boolean(getAuthToken());
      clearAuthTokens();
      setAuthUser(null);
      if (hadToken) {
        notify('warning', t('err.sessionExpiredTitle'), t('err.sessionExpired'));
      }
      navigate('/login', { replace: true });
    });
    return () => setOnUnauthorized(null);
  }, [navigate, notify, t]);

  const refreshUsersStats = useCallback(async () => {
    try {
      const stats = await kalloApi.getUsersStats();
      setUsersStats(stats);
    } catch {
      // ignore background stats refresh error
    }
  }, []);

  // Hydrate all resources once authenticated
  const hydrateAll = useCallback(async () => {
    const results = await Promise.allSettled([
      kalloApi.getDashboard('7d'),
      kalloApi.listUsers({ page: 1, pageSize: 50, includeAvatars: false }),
      kalloApi.listFoods({ page: 1, pageSize: 50, showHidden: true }),
      kalloApi.listSubmissions(),
      kalloApi.listIngredients(),
      kalloApi.listActivities(),
      kalloApi.listConditions(),
      kalloApi.listBadges(),
      kalloApi.getNotificationAudienceOptions(),
      kalloApi.listNotificationTemplates({ page: 1, size: 100 }),
      kalloApi.listAdminNotifications({ limit: 20 }),
    ]);

    const [
      dashRes,
      usersRes,
      foodsRes,
      subsRes,
      ingRes,
      actRes,
      condRes,
      badgeRes,
      audienceOptRes,
      tplRes,
      adminNotifRes,
    ] = results;

    if (dashRes.status === 'fulfilled') {
      setDashboardData(dashRes.value);
      const pendingCount = Number(
        dashRes.value?.pendingReviewCount ?? dashRes.value?.kpis?.pendingReviewCount ?? 0
      );
      setServerPendingReviewCount(Number.isFinite(pendingCount) ? pendingCount : 0);
    }
    if (usersRes.status === 'fulfilled') {
      setUsers(usersRes.value.items);
      setUsersTotal(usersRes.value.total);
      if (usersRes.value.stats) {
        setUsersStats(usersRes.value.stats);
      } else {
        void refreshUsersStats();
      }
    }
    if (foodsRes.status === 'fulfilled') {
      setFoods(foodsRes.value.items);
      setFoodsTotal(foodsRes.value.total);
      setFoodCategories(
        foodsRes.value.categories ??
          Array.from(new Set(foodsRes.value.items.map((f) => f.category).filter(Boolean)))
      );
    }
    if (subsRes.status === 'fulfilled') setSubmissions(subsRes.value.items);
    if (ingRes.status === 'fulfilled') setIngredients(ingRes.value.items);
    if (actRes.status === 'fulfilled') setActivities(actRes.value.items);
    if (condRes.status === 'fulfilled') setConditions(condRes.value.items);
    if (badgeRes.status === 'fulfilled') setBadges(badgeRes.value.items);
    if (audienceOptRes.status === 'fulfilled') {
      setNotificationAudienceOptions(audienceOptRes.value);
    }
    if (tplRes.status === 'fulfilled') {
      setNotificationTemplates(tplRes.value.items);
    }
    if (adminNotifRes.status === 'fulfilled') {
      setNotifications(adminNotifRes.value.items);
      setNotificationsNextCursor(adminNotifRes.value.nextCursor);
      setUnreadNotificationCount(adminNotifRes.value.unreadCount);
    }

    const failures = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (failures.length > 0) {
      const hasOnly401 = failures.every((f) => f.reason instanceof ApiError && f.reason.status === 401);
      if (!hasOnly401) {
        const firstNon401 =
          failures.find((f) => !(f.reason instanceof ApiError && f.reason.status === 401))?.reason ??
          failures[0].reason;
        const detail =
          failures.length === results.length
            ? formatDisplayError(firstNon401, t)
            : t('err.partialLoadDesc');
        const title =
          failures.length === results.length ? t('toast.apiError') : t('err.partialLoadTitle');
        notify('error', title, detail);
      }
    }
  }, [notify, refreshUsersStats, t]);

  useEffect(() => {
    if (authUser) {
      void hydrateAll();
    }
  }, [authUser, hydrateAll]);

  // 60s visibility-aware polling for admin unread notification badge
  useEffect(() => {
    if (!authUser) return;
    const pollUnread = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      kalloApi
        .getUnreadNotificationsCount()
        .then((res) => setUnreadNotificationCount(res.count))
        .catch(() => {
          // ignore silent background poll failures
        });
    };
    const intervalId = window.setInterval(pollUnread, 60_000);
    return () => window.clearInterval(intervalId);
  }, [authUser]);

  const fetchBellNotifications = useCallback(
    async (opts?: { unreadOnly?: boolean; append?: boolean; cursor?: string | null }) => {
      const targetUnread = opts?.unreadOnly ?? notificationsUnreadOnly;
      if (opts?.append) {
        setNotificationsLoadingMore(true);
      } else {
        setNotificationsLoading(true);
      }
      try {
        const res = await kalloApi.listAdminNotifications({
          limit: 20,
          unreadOnly: targetUnread,
          cursor: opts?.append && opts?.cursor ? opts.cursor : undefined,
        });
        setNotifications((prev) => (opts?.append ? [...prev, ...res.items] : res.items));
        setNotificationsNextCursor(res.nextCursor);
        setUnreadNotificationCount(res.unreadCount);
      } catch (err) {
        showApiError(err);
      } finally {
        setNotificationsLoading(false);
        setNotificationsLoadingMore(false);
      }
    },
    [notificationsUnreadOnly, showApiError]
  );

  const refreshNotificationTemplates = useCallback(async () => {
    try {
      const res = await kalloApi.listNotificationTemplates({ page: 1, size: 100 });
      setNotificationTemplates(res.items);
    } catch {
      // ignore background refresh error
    }
  }, []);

  const pendingReviewCount = useMemo(
    () => Math.max(serverPendingReviewCount, submissions.filter((s) => s.status === 'pending').length),
    [serverPendingReviewCount, submissions]
  );

  const handleLoginSuccess = useCallback(
    (token: string, user: AuthUserProfile, refreshToken?: string) => {
      setAuthToken(token);
      setRefreshToken(refreshToken ?? null);
      setAuthUser(user);
      navigate('/dashboard', { replace: true });
    },
    [navigate]
  );

  const handleLogout = useCallback(async () => {
    try {
      await kalloApi.logout();
    } catch {
      // ignore logout error
    }
    clearAuthTokens();
    setAuthUser(null);
    setUsers([]);
    setUsersTotal(0);
    setUsersStats(undefined);
    setFoods([]);
    setFoodsTotal(0);
    setDashboardData(null);
    setNotifications([]);
    setUnreadNotificationCount(0);
    setNotificationsNextCursor(null);
    setNotificationAudienceOptions(null);
    setNotificationTemplates([]);
    navigate('/login', { replace: true });
  }, [navigate]);

  const handleDashboardTimeframeChange = useCallback(
    async (tf: '7d' | '30d' | '90d') => {
      try {
        const res = await kalloApi.getDashboard(tf);
        setDashboardData(res);
      } catch (err) {
        showApiError(err);
      }
    },
    [showApiError]
  );

  const handleUsersQueryChange = useCallback(
    async (params: { search: string; role: string; status: string; page: number; pageSize: number }) => {
      if (!authUser) return;
      try {
        const res = await kalloApi.listUsers(params);
        setUsers(res.items);
        setUsersTotal(res.total);
        if (res.stats) {
          setUsersStats(res.stats);
        }
      } catch (err) {
        showApiError(err);
      }
    },
    [authUser, showApiError]
  );

  const handleFoodsQueryChange = useCallback(
    async (params: {
      search: string;
      category: string;
      source: string;
      showHidden: boolean;
      hasImage?: boolean;
      page: number;
      pageSize: number;
    }) => {
      if (!authUser) return;
      try {
        const res = await kalloApi.listFoods(params);
        setFoods(res.items);
        setFoodsTotal(res.total);
        if (res.categories) {
          setFoodCategories(res.categories);
        }
        if (typeof res.pendingReviewCount === 'number') {
          setServerPendingReviewCount(res.pendingReviewCount);
        }
      } catch (err) {
        showApiError(err);
      }
    },
    [authUser, showApiError]
  );

  const handleOpenUserDetail = useCallback(
    (userId: string) => {
      navigate(getUserDetailPath(userId));
    },
    [navigate]
  );

  const handleAddUser = useCallback(
    async (input: CreateUserInput): Promise<boolean> => {
      try {
        const res = await kalloApi.createUser(input);
        setUsers((prev) => [res.user, ...prev]);
        setUsersTotal((prev) => prev + 1);
        void refreshUsersStats();
        notify('success', t('toast.userAdded', { name: res.user.name }), `${res.user.id} · ${res.user.role}`);
        return true;
      } catch (err) {
        showApiError(err);
        return false;
      }
    },
    [notify, refreshUsersStats, showApiError, t]
  );

  const handleToggleUserLock = useCallback(
    async (userId: string): Promise<KalloUser | null> => {
      try {
        const res = await kalloApi.toggleUserLock(userId);
        const updated = res.user;
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
        void refreshUsersStats();
        notify(
          updated.status === 'locked' ? 'warning' : 'success',
          updated.status === 'locked'
            ? t('toast.userLocked', { name: updated.name })
            : t('toast.userUnlocked', { name: updated.name }),
          updated.status === 'locked' ? t('toast.userLockedDesc') : t('toast.userUnlockedDesc')
        );
        return updated;
      } catch (err) {
        showApiError(err);
        return null;
      }
    },
    [notify, refreshUsersStats, showApiError, t]
  );

  const handleAssignRole = useCallback(
    async (userId: string, role: UserRole): Promise<KalloUser | null> => {
      try {
        const res = await kalloApi.assignUserRole(userId, role);
        const updated = res.user;
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
        void refreshUsersStats();
        notify('success', t('toast.roleUpdated'), t('toast.roleUpdatedDesc', { role }));
        return updated;
      } catch (err) {
        showApiError(err);
        return null;
      }
    },
    [notify, refreshUsersStats, showApiError, t]
  );

  const handleRevokeAllSessions = useCallback(
    async (userId: string): Promise<KalloUser | null> => {
      try {
        const res = await kalloApi.revokeAllSessions(userId);
        setUsers((prev) => prev.map((u) => (u.id === res.user.id ? res.user : u)));
        notify('warning', t('toast.sessionsRevoked'), t('toast.sessionsRevokedDesc'));
        return res.user;
      } catch (err) {
        showApiError(err);
        return null;
      }
    },
    [notify, showApiError, t]
  );

  const handleRevokeSingleSession = useCallback(
    async (userId: string, sessionId: string): Promise<KalloUser | null> => {
      try {
        const res = await kalloApi.revokeSingleSession(userId, sessionId);
        setUsers((prev) => prev.map((u) => (u.id === res.user.id ? res.user : u)));
        notify('info', t('toast.sessionRevoked'), t('toast.sessionRevokedDesc'));
        return res.user;
      } catch (err) {
        showApiError(err);
        return null;
      }
    },
    [notify, showApiError, t]
  );

  const handleCreateFood = useCallback(() => {
    navigate(getPathForRoute('food-form'));
  }, [navigate]);

  const handleEditFood = useCallback(
    (foodId: string) => {
      navigate(getFoodEditPath(foodId));
    },
    [navigate]
  );

  const handleFoodImageChanged = useCallback((updatedFood: FoodItem) => {
    setFoods((prev) => prev.map((f) => (f.id === updatedFood.id ? updatedFood : f)));
  }, []);

  const handleSaveFood = useCallback(
    async (
      food: FoodItem,
      asDraft: boolean,
      submissionId?: string,
      options?: SaveFoodOptions
    ) => {
      try {
        let saved: FoodItem;
        if (submissionId) {
          const res = await kalloApi.approveSubmission(submissionId, false, {
            ...food,
            isDraft: asDraft,
          });
          saved = res.food;
          setSubmissions((prev) => prev.map((s) => (s.id === submissionId ? res.submission : s)));
          setServerPendingReviewCount((c) => Math.max(0, c - 1));
        } else {
          const exists = foods.some((f) => normalizeEntityId(f.id) === normalizeEntityId(food.id));
          if (exists) {
            const res = await kalloApi.updateFood(
              food.id,
              { ...food, asDraft },
              options && 'imageUrlOverride' in options ? { imageUrl: options.imageUrlOverride } : undefined
            );
            saved = res.food;
          } else {
            const res = await kalloApi.createFood(
              { ...food, asDraft },
              {
                imageUrl: options?.pendingImageFile ? null : options?.imageUrlOverride,
              }
            );
            saved = res.food;
            if (options?.pendingImageFile) {
              try {
                const uploaded = await kalloApi.uploadFoodImage(saved.id, options.pendingImageFile);
                saved = uploaded.food;
              } catch (uploadErr) {
                notify('warning', t('image.pendingUploadFailed'), formatDisplayError(uploadErr, t));
              }
            }
          }
        }
        setFoods((prev) => {
          const idx = prev.findIndex((f) => f.id === saved.id);
          if (idx !== -1) return prev.map((f) => (f.id === saved.id ? saved : f));
          return [saved, ...prev];
        });
        navigate(getPathForRoute('foods'));
        notify(
          'success',
          asDraft ? t('toast.foodDraftSaved', { name: saved.name }) : t('toast.foodSaved', { name: saved.name }),
          t('toast.foodSavedDesc', { id: saved.id, kcal: saved.kcalPer100g })
        );
      } catch (err) {
        showApiError(err);
      }
    },
    [foods, navigate, notify, showApiError, t]
  );

  const handleApproveSubmission = useCallback(
    async (submissionId: string, rewardCoin: boolean) => {
      try {
        const res = await kalloApi.approveSubmission(submissionId, rewardCoin);
        setSubmissions((prev) => prev.map((s) => (s.id === res.submission.id ? res.submission : s)));
        setFoods((prev) => [res.food, ...prev]);
        setServerPendingReviewCount((c) => Math.max(0, c - 1));
        notify(
          'success',
          t('toast.foodApproved', { name: res.submission.foodName }),
          rewardCoin
            ? t('toast.foodApprovedCoin', { submitter: res.submission.submitterName })
            : t('toast.foodApprovedPublished')
        );
      } catch (err) {
        showApiError(err);
      }
    },
    [notify, showApiError, t]
  );

  const handleRejectSubmission = useCallback(
    async (submissionId: string, reason: string) => {
      try {
        const res = await kalloApi.rejectSubmission(submissionId, reason);
        setSubmissions((prev) => prev.map((s) => (s.id === res.submission.id ? res.submission : s)));
        setServerPendingReviewCount((c) => Math.max(0, c - 1));
        notify('warning', t('toast.foodRejected'), t('toast.foodRejectedDesc', { reason }));
      } catch (err) {
        showApiError(err);
      }
    },
    [notify, showApiError, t]
  );

  const loginElement = authUser ? (
    <Navigate to="/dashboard" replace />
  ) : (
    <LoginView
      theme={theme}
      onToggleTheme={handleToggleTheme}
      onLoginSuccess={handleLoginSuccess}
      onNotify={notify}
    />
  );

  const protectedLayout = !authUser ? (
    <Navigate to="/login" replace />
  ) : (
    <AdminLayout
      activeRoute={activeRoute}
      onNavigate={handleNavigate}
      onOpenUserDetail={handleOpenUserDetail}
      onEditFood={handleEditFood}
      pendingReviewCount={pendingReviewCount}
      notifications={notifications}
      unreadNotificationCount={unreadNotificationCount}
      notificationsNextCursor={notificationsNextCursor}
      notificationsLoading={notificationsLoading}
      notificationsLoadingMore={notificationsLoadingMore}
      notificationsUnreadOnly={notificationsUnreadOnly}
      onOpenNotifications={() => {
        void fetchBellNotifications({ unreadOnly: notificationsUnreadOnly, append: false });
      }}
      onRefreshNotifications={() => {
        void fetchBellNotifications({ unreadOnly: notificationsUnreadOnly, append: false });
      }}
      onToggleNotificationsUnreadOnly={(nextUnreadOnly) => {
        setNotificationsUnreadOnly(nextUnreadOnly);
        void fetchBellNotifications({ unreadOnly: nextUnreadOnly, append: false });
      }}
      onLoadMoreNotifications={() => {
        if (notificationsNextCursor) {
          void fetchBellNotifications({
            unreadOnly: notificationsUnreadOnly,
            append: true,
            cursor: notificationsNextCursor,
          });
        }
      }}
      onMarkAllRead={async () => {
        try {
          await kalloApi.markAllAdminNotificationsRead();
          setNotifications((prev) =>
            notificationsUnreadOnly ? [] : prev.map((n) => ({ ...n, read: true }))
          );
          setUnreadNotificationCount(0);
          notify('info', t('toast.allRead'));
        } catch (err) {
          showApiError(err);
        }
      }}
      onMarkRead={async (id) => {
        const target = notifications.find((n) => n.id === id);
        if (!target || target.read) return;
        try {
          await kalloApi.markAdminNotificationRead(id);
          setNotifications((prev) =>
            notificationsUnreadOnly
              ? prev.filter((n) => n.id !== id)
              : prev.map((n) => (n.id === id ? { ...n, read: true } : n))
          );
          setUnreadNotificationCount((c) => Math.max(0, c - 1));
        } catch (err) {
          showApiError(err);
        }
      }}
      onDeleteNotification={async (id) => {
        const target = notifications.find((n) => n.id === id);
        try {
          await kalloApi.deleteAdminNotification(id);
          setNotifications((prev) => prev.filter((n) => n.id !== id));
          if (target && !target.read) {
            setUnreadNotificationCount((c) => Math.max(0, c - 1));
          }
          notify('info', t('toast.bellDeleted'));
        } catch (err) {
          showApiError(err);
        }
      }}
      users={users}
      foods={foods}
      ingredients={ingredients}
      adminEmail={authUser.email}
      adminName={authUser.name}
      onLogout={handleLogout}
      theme={theme}
      onToggleTheme={handleToggleTheme}
    >
      <Outlet />
    </AdminLayout>
  );

  const dashboardElement = (
    <DashboardView
      users={Array.isArray(dashboardData?.recentUsers) ? dashboardData.recentUsers : users}
      foods={foods}
      foodsTotal={foodsTotal}
      adminName={authUser?.name}
      pendingReviewCount={pendingReviewCount}
      serverData={dashboardData}
      onTimeframeChange={handleDashboardTimeframeChange}
      onNavigate={handleNavigate}
      onOpenUserDetail={handleOpenUserDetail}
      onToggleUserLock={handleToggleUserLock}
      onNotify={notify}
    />
  );

  const activitiesElement = (
    <ActivitiesView
      activities={activities}
      onSaveActivity={async (item, isNew, options) => {
        try {
          let savedItem: ActivityTypeItem;
          if (isNew) {
            const res = await kalloApi.createActivity(item, {
              imageUrl: options?.pendingImageFile ? null : options?.imageUrlOverride,
            });
            savedItem = res.item;
            if (options?.pendingImageFile) {
              try {
                const uploaded = await kalloApi.uploadActivityImage(
                  savedItem.code,
                  options.pendingImageFile
                );
                savedItem = uploaded.item;
              } catch (uploadErr) {
                notify('warning', t('image.pendingUploadFailed'), formatDisplayError(uploadErr, t));
              }
            }
          } else {
            const res = await kalloApi.updateActivity(
              item.code || item.id,
              item,
              options && 'imageUrlOverride' in options
                ? { imageUrl: options.imageUrlOverride }
                : undefined
            );
            savedItem = res.item;
          }
          setActivities((prev) =>
            isNew
              ? [savedItem, ...prev]
              : prev.map((a) =>
                  a.code === savedItem.code || a.id === savedItem.id ? savedItem : a
                )
          );
          notify(
            'success',
            isNew ? t('toast.actAdded', { name: savedItem.name }) : t('toast.actUpdated', { name: savedItem.name })
          );
          return true;
        } catch (err) {
          showApiError(err);
          return false;
        }
      }}
      onActivityImageChanged={(updatedItem) => {
        setActivities((prev) =>
          prev.map((a) =>
            a.code === updatedItem.code || a.id === updatedItem.id ? updatedItem : a
          )
        );
      }}
      onToggleActive={async (id) => {
        try {
          const res = await kalloApi.toggleActivity(id);
          setActivities((prev) => prev.map((a) => (a.id === res.item.id ? res.item : a)));
          notify('info', t('toast.actToggled'));
        } catch (err) {
          showApiError(err);
        }
      }}
      onNotify={notify}
    />
  );

  const conditionsElement = (
    <ConditionsView
      conditions={conditions}
      onSaveCondition={async (item, isNew) => {
        try {
          const res = isNew
            ? await kalloApi.createCondition(item)
            : await kalloApi.updateCondition(item.id, item);
          setConditions((prev) =>
            isNew ? [res.item, ...prev] : prev.map((c) => (c.id === res.item.id ? res.item : c))
          );
          notify(
            'success',
            isNew ? t('toast.condAdded', { name: res.item.name }) : t('toast.condUpdated', { name: res.item.name })
          );
        } catch (err) {
          showApiError(err);
        }
      }}
      onToggleActive={async (id) => {
        try {
          const res = await kalloApi.toggleCondition(id);
          setConditions((prev) => prev.map((c) => (c.id === res.item.id ? res.item : c)));
          notify('info', t('toast.condToggled'));
        } catch (err) {
          showApiError(err);
        }
      }}
      onNotify={notify}
    />
  );

  const handleCampaignSaved = useCallback(
    (campaign: PushCampaignItem, mode: CampaignSendMode | 'UPDATE') => {
      navigate(getPathForRoute('notifications'));
      if (mode === 'SEND_NOW') {
        notify('success', t('toast.pushSentQueued'), campaign.name);
      } else if (mode === 'SCHEDULE') {
        notify(
          'success',
          t('toast.pushScheduled', { time: formatDateTimeVn(campaign.scheduledAt, lang) }),
          t('toast.pushScheduledDesc', { count: campaign.estimatedUsers.toLocaleString(numberLocale) })
        );
      } else if (mode === 'UPDATE') {
        notify('success', t('toast.pushUpdated'), campaign.name);
      } else {
        notify('info', t('toast.pushDraftSaved'), campaign.name);
      }
    },
    [lang, navigate, notify, numberLocale, t]
  );

  const navState = (location.state as {
    cloneFrom?: PushCampaignItem;
    templateId?: string;
  } | null) ?? null;

  const notificationCreateElement = (
    <NotificationCreateView
      key={`${navState?.cloneFrom?.id ?? 'new'}-${navState?.templateId ?? 'none'}`}
      cloneSource={navState?.cloneFrom ?? null}
      initialTemplateId={navState?.templateId}
      audienceOptions={notificationAudienceOptions}
      templates={notificationTemplates}
      onBack={() => navigate(getPathForRoute('notifications'))}
      onSaved={handleCampaignSaved}
      onNotify={notify}
    />
  );

  if (authChecking) {
    return (
      <>
        <div className="min-h-screen bg-surface text-on-surface flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-xs font-semibold text-on-surface-variant">{t('login.submitting')}</p>
        </div>
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <>
      <Routes>
        <Route path="/login" element={loginElement} />

        <Route element={protectedLayout}>
          <Route path="/" element={dashboardElement} />
          <Route path="/dashboard" element={dashboardElement} />

          <Route
            path="/users"
            element={
              <UsersView
                users={users}
                serverTotal={usersTotal}
                serverStats={usersStats}
                onQueryChange={handleUsersQueryChange}
                onOpenUserDetail={handleOpenUserDetail}
                onAddUser={handleAddUser}
                onToggleUserLock={handleToggleUserLock}
                onAssignRole={handleAssignRole}
                onRevokeSessions={handleRevokeAllSessions}
                onNotify={notify}
              />
            }
          />
          <Route
            path="/users/:userId"
            element={
              <UserDetailRoute
                users={users}
                currentAdminId={authUser?.id}
                onBack={() => navigate(getPathForRoute('users'))}
                onConfirmLockToggle={handleToggleUserLock}
                onAssignRole={handleAssignRole}
                onRevokeAllSessions={handleRevokeAllSessions}
                onRevokeSingleSession={handleRevokeSingleSession}
                onNotify={notify}
              />
            }
          />

          <Route
            path="/foods"
            element={
              <FoodsView
                foods={foods}
                pendingReviewCount={pendingReviewCount}
                serverTotal={foodsTotal}
                serverCategories={foodCategories}
                onQueryChange={handleFoodsQueryChange}
                onNavigate={handleNavigate}
                onCreateFood={handleCreateFood}
                onEditFood={handleEditFood}
                onToggleHidden={async (id) => {
                  try {
                    const res = await kalloApi.toggleFoodVisibility(id);
                    setFoods((prev) => prev.map((f) => (f.id === res.food.id ? res.food : f)));
                    notify('info', t('toast.foodVisibility'));
                  } catch (err) {
                    showApiError(err);
                  }
                }}
              />
            }
          />
          <Route
            path="/foods/new"
            element={
              <FoodFormView
                key="new"
                editingFood={null}
                availableIngredients={ingredients}
                onCancel={() => navigate(getPathForRoute('foods'))}
                onNotify={notify}
                onSave={(food, asDraft, options) => handleSaveFood(food, asDraft, undefined, options)}
              />
            }
          />
          <Route
            path="/foods/import"
            element={
              <FoodImportView
                existingFoods={foods}
                rows={importRows}
                onUpdateRows={setImportRows}
                onImportValid={async (newFoods) => {
                  try {
                    const res = await kalloApi.importFoods(
                      newFoods as unknown as Array<Record<string, unknown>>
                    );
                    setFoods((prev) => [...res.created, ...prev]);
                    setFoodsTotal((prev) => prev + res.created.length);
                    setImportRows([]);
                    navigate(getPathForRoute('foods'));
                    notify(
                      'success',
                      t('toast.importSuccess', { count: res.created.length }),
                      t('toast.importSuccessDesc')
                    );
                  } catch (err) {
                    showApiError(err);
                  }
                }}
                onBack={() => navigate(getPathForRoute('foods'))}
                onNotify={notify}
              />
            }
          />
          <Route
            path="/foods/review"
            element={
              <FoodReviewView
                submissions={submissions}
                onApprove={handleApproveSubmission}
                onEditThenApprove={(sub) => navigate(getSubmissionApprovePath(sub.id))}
                onReject={handleRejectSubmission}
                onBack={() => navigate(getPathForRoute('foods'))}
              />
            }
          />
          <Route
            path="/foods/review/:submissionId/approve"
            element={
              <SubmissionApproveRoute
                submissions={submissions}
                ingredients={ingredients}
                onCancel={() => navigate(getPathForRoute('food-review'))}
                onNotify={notify}
                onSave={(food, asDraft, subId, options) =>
                  handleSaveFood(food, asDraft, subId, options)
                }
              />
            }
          />
          <Route
            path="/foods/:foodId/edit"
            element={
              <FoodEditRoute
                foods={foods}
                ingredients={ingredients}
                onCancel={() => navigate(getPathForRoute('foods'))}
                onImageChanged={handleFoodImageChanged}
                onNotify={notify}
                onSave={(food, asDraft, options) => handleSaveFood(food, asDraft, undefined, options)}
              />
            }
          />
          <Route
            path="/foods/:foodId"
            element={
              <FoodEditRoute
                foods={foods}
                ingredients={ingredients}
                onCancel={() => navigate(getPathForRoute('foods'))}
                onImageChanged={handleFoodImageChanged}
                onNotify={notify}
                onSave={(food, asDraft, options) => handleSaveFood(food, asDraft, undefined, options)}
              />
            }
          />

          <Route
            path="/ingredients"
            element={
              <IngredientsView
                ingredients={ingredients}
                onSaveIngredient={async (item, isNew) => {
                  try {
                    const res = isNew
                      ? await kalloApi.createIngredient(item)
                      : await kalloApi.updateIngredient(item.id, item);
                    setIngredients((prev) =>
                      isNew ? [res.item, ...prev] : prev.map((x) => (x.id === res.item.id ? res.item : x))
                    );
                    notify(
                      'success',
                      isNew
                        ? t('toast.ingAdded', { name: res.item.name })
                        : t('toast.ingUpdated', { name: res.item.name })
                    );
                    return true;
                  } catch (err) {
                    showApiError(err);
                    return false;
                  }
                }}
                onToggleActive={async (id) => {
                  try {
                    const res = await kalloApi.toggleIngredient(id);
                    setIngredients((prev) => prev.map((i) => (i.id === res.item.id ? res.item : i)));
                    notify('info', t('toast.ingToggled'));
                  } catch (err) {
                    showApiError(err);
                  }
                }}
                onNotify={notify}
              />
            }
          />

          <Route
            path="/badges"
            element={
              <BadgesView
                badges={badges}
                onOpenUserDetail={handleOpenUserDetail}
                onNotify={notify}
                onSaveBadge={async (badge, isNew) => {
                  try {
                    const res = isNew
                      ? await kalloApi.createBadge(badge)
                      : await kalloApi.updateBadge(badge.id, badge);
                    setBadges((prev) =>
                      isNew ? [...prev, res.item] : prev.map((b) => (b.id === res.item.id ? res.item : b))
                    );
                    notify(
                      'success',
                      isNew
                        ? t('toast.badgeAdded', { name: res.item.name })
                        : t('toast.badgeUpdated', { name: res.item.name })
                    );
                  } catch (err) {
                    showApiError(err);
                  }
                }}
                onToggleActive={async (id) => {
                  try {
                    const res = await kalloApi.toggleBadge(id);
                    setBadges((prev) => prev.map((b) => (b.id === res.item.id ? res.item : b)));
                    notify('info', t('toast.badgeToggled'));
                  } catch (err) {
                    showApiError(err);
                  }
                }}
              />
            }
          />

          <Route path="/activities" element={activitiesElement} />
          <Route path="/activity-types" element={activitiesElement} />

          <Route path="/conditions" element={conditionsElement} />
          <Route path="/chronic-conditions" element={conditionsElement} />

          <Route
            path="/notifications"
            element={
              <NotificationsView
                audienceOptions={notificationAudienceOptions}
                templates={notificationTemplates}
                onCreateCampaign={(opts) =>
                  navigate(getPathForRoute('notification-create'), {
                    state: opts
                      ? { cloneFrom: opts.cloneFrom, templateId: opts.templateId }
                      : undefined,
                  })
                }
                onEditCampaign={(campaign) =>
                  navigate(getNotificationCampaignEditPath(campaign.id))
                }
                onRefreshTemplates={refreshNotificationTemplates}
                onNotify={notify}
              />
            }
          />

          <Route path="/notifications/create" element={notificationCreateElement} />
          <Route path="/notifications/new" element={notificationCreateElement} />
          <Route
            path="/notifications/:campaignId/edit"
            element={
              <NotificationCampaignEditRoute
                audienceOptions={notificationAudienceOptions}
                templates={notificationTemplates}
                onBack={() => navigate(getPathForRoute('notifications'))}
                onSaved={handleCampaignSaved}
                onNotify={notify}
              />
            }
          />
        </Route>

        <Route path="*" element={<NotFoundView />} />
      </Routes>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
