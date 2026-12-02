import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ApiError,
  AuthUserProfile,
  DashboardPayload,
  getAuthToken,
  kalloApi,
  setAuthToken,
  setOnUnauthorized,
  UsersListResponse,
} from './api/client';
import { AdminLayout } from './components/AdminLayout';
import { LoginView } from './components/LoginView';
import { ToastMessage, ToastStack } from './components/Toast';
import { useI18n } from './contexts/LanguageContext';
import { formatDisplayError } from './utils/errorMessage';
import {
  ActivityTypeItem,
  BadgeItem,
  ChallengeItem,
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
  getPathForRoute,
  getSubmissionApprovePath,
  getUserDetailPath,
  normalizeEntityId,
  resolveRouteIdFromPathname,
} from './utils/routes';
import {
  applyThemeToDocument,
  getNextTheme,
  resolveInitialTheme,
  THEME_STORAGE_KEY,
  ThemeMode,
} from './utils/theme';
import { ActivitiesView } from './views/ActivitiesView';
import { BadgesView } from './views/BadgesView';
import { ChallengesView } from './views/ChallengesView';
import { ConditionsView } from './views/ConditionsView';
import { DashboardView } from './views/DashboardView';
import { FoodFormView } from './views/FoodFormView';
import { FoodImportView } from './views/FoodImportView';
import { FoodReviewView } from './views/FoodReviewView';
import { FoodsView } from './views/FoodsView';
import { IngredientsView } from './views/IngredientsView';
import { NotificationCreateView } from './views/NotificationCreateView';
import { NotificationsView } from './views/NotificationsView';
import { UserDetailView } from './views/UserDetailView';
import { CreateUserInput, UsersView } from './views/UsersView';

interface UserDetailRouteProps {
  users: KalloUser[];
  onBack: () => void;
  onConfirmLockToggle: (userId: string) => void;
  onAssignRole: (userId: string, role: UserRole) => void;
  onRevokeAllSessions: (userId: string) => void;
  onRevokeSingleSession: (userId: string, sessionId: string) => void;
  onToggleTwoFactor: (userId: string) => void;
  onNotify: (type: ToastMessage['type'], title: string, description?: string) => void;
}

function UserDetailRoute({
  users,
  onBack,
  onConfirmLockToggle,
  onAssignRole,
  onRevokeAllSessions,
  onRevokeSingleSession,
  onToggleTwoFactor,
  onNotify,
}: UserDetailRouteProps) {
  const { userId } = useParams<{ userId: string }>();
  const matchedInState = users.find((u) => normalizeEntityId(u.id) === normalizeEntityId(userId ?? ''));
  const [fetchedUser, setFetchedUser] = useState<KalloUser | null>(null);
  const [loading, setLoading] = useState(!matchedInState);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!userId) return;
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
  }, [userId, matchedInState]);

  const targetUser = matchedInState ?? fetchedUser;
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
      onBack={onBack}
      onConfirmLockToggle={onConfirmLockToggle}
      onAssignRole={onAssignRole}
      onRevokeAllSessions={onRevokeAllSessions}
      onRevokeSingleSession={onRevokeSingleSession}
      onToggleTwoFactor={onToggleTwoFactor}
      onNotify={onNotify}
    />
  );
}

interface FoodEditRouteProps {
  foods: FoodItem[];
  ingredients: IngredientItem[];
  onCancel: () => void;
  onSave: (food: FoodItem, asDraft: boolean) => void;
}

function FoodEditRoute({ foods, ingredients, onCancel, onSave }: FoodEditRouteProps) {
  const { foodId } = useParams<{ foodId: string }>();
  const matchedInState = foods.find((f) => normalizeEntityId(f.id) === normalizeEntityId(foodId ?? ''));
  const [fetchedFood, setFetchedFood] = useState<FoodItem | null>(null);
  const [loading, setLoading] = useState(!matchedInState);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!foodId) return;
    setLoading(!matchedInState);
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
  }, [foodId, matchedInState]);

  const targetFood = matchedInState ?? fetchedFood;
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
      onSave={onSave}
    />
  );
}

interface SubmissionApproveRouteProps {
  submissions: FoodSubmission[];
  ingredients: IngredientItem[];
  onCancel: () => void;
  onSave: (food: FoodItem, asDraft: boolean, submissionId: string) => void;
}

function SubmissionApproveRoute({
  submissions,
  ingredients,
  onCancel,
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
      onCancel={onCancel}
      onSave={(food, asDraft) => onSave(food, asDraft, sub.id)}
    />
  );
}

export default function App() {
  const { lang, t, numberLocale } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();

  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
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
  const [challenges, setChallenges] = useState<ChallengeItem[]>([]);
  const [activities, setActivities] = useState<ActivityTypeItem[]>([]);
  const [conditions, setConditions] = useState<ChronicConditionItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [pushCampaigns, setPushCampaigns] = useState<PushCampaignItem[]>([]);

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

  // Clear local auth session cleanly on 401 and inform the user
  useEffect(() => {
    setOnUnauthorized(() => {
      const hadToken = Boolean(getAuthToken());
      setAuthToken(null);
      setAuthUser(null);
      if (hadToken) {
        notify('warning', t('err.sessionExpiredTitle'), t('err.sessionExpired'));
      }
      navigate('/login', { replace: true });
    });
    return () => setOnUnauthorized(null);
  }, [navigate, notify, t]);

  // Hydrate all resources once authenticated
  const hydrateAll = useCallback(async () => {
    const results = await Promise.allSettled([
      kalloApi.getDashboard('7d'),
      kalloApi.listUsers({ page: 1, pageSize: 50 }),
      kalloApi.listFoods({ page: 1, pageSize: 50, showHidden: true }),
      kalloApi.listSubmissions(),
      kalloApi.listIngredients(),
      kalloApi.listActivities(),
      kalloApi.listConditions(),
      kalloApi.listBadges(),
      kalloApi.listChallenges(),
      kalloApi.listCampaigns(),
      kalloApi.listAdminNotifications(),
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
      chlRes,
      pushRes,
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
      setUsersStats(usersRes.value.stats);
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
    if (chlRes.status === 'fulfilled') setChallenges(chlRes.value.items);
    if (pushRes.status === 'fulfilled') setPushCampaigns(pushRes.value.items);
    if (adminNotifRes.status === 'fulfilled') setNotifications(adminNotifRes.value.items);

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
  }, [notify, t]);

  useEffect(() => {
    if (authUser) {
      void hydrateAll();
    }
  }, [authUser, hydrateAll]);

  const pendingReviewCount = useMemo(
    () => Math.max(serverPendingReviewCount, submissions.filter((s) => s.status === 'pending').length),
    [serverPendingReviewCount, submissions]
  );

  const handleLoginSuccess = useCallback(
    (token: string, user: AuthUserProfile) => {
      setAuthToken(token);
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
    setAuthToken(null);
    setAuthUser(null);
    setUsers([]);
    setFoods([]);
    setDashboardData(null);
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
        setUsersStats(res.stats);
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
        notify('success', t('toast.userAdded', { name: res.user.name }), `${res.user.id} · ${res.user.role}`);
        return true;
      } catch (err) {
        showApiError(err);
        return false;
      }
    },
    [notify, showApiError, t]
  );

  const handleToggleUserLock = useCallback(
    async (userId: string) => {
      try {
        const res = await kalloApi.toggleUserLock(userId);
        const updated = res.user;
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
        notify(
          updated.status === 'locked' ? 'warning' : 'success',
          updated.status === 'locked'
            ? t('toast.userLocked', { name: updated.name })
            : t('toast.userUnlocked', { name: updated.name }),
          updated.status === 'locked' ? t('toast.userLockedDesc') : t('toast.userUnlockedDesc')
        );
      } catch (err) {
        showApiError(err);
      }
    },
    [notify, showApiError, t]
  );

  const handleAssignRole = useCallback(
    async (userId: string, role: UserRole) => {
      try {
        const res = await kalloApi.assignUserRole(userId, role);
        const updated = res.user;
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
        notify('success', t('toast.roleUpdated'), t('toast.roleUpdatedDesc', { role }));
      } catch (err) {
        showApiError(err);
      }
    },
    [notify, showApiError, t]
  );

  const handleRevokeAllSessions = useCallback(
    async (userId: string) => {
      try {
        const res = await kalloApi.revokeAllSessions(userId);
        setUsers((prev) => prev.map((u) => (u.id === res.user.id ? res.user : u)));
        notify('warning', t('toast.sessionsRevoked'), t('toast.sessionsRevokedDesc'));
      } catch (err) {
        showApiError(err);
      }
    },
    [notify, showApiError, t]
  );

  const handleRevokeSingleSession = useCallback(
    async (userId: string, sessionId: string) => {
      try {
        const res = await kalloApi.revokeSingleSession(userId, sessionId);
        setUsers((prev) => prev.map((u) => (u.id === res.user.id ? res.user : u)));
        notify('info', t('toast.sessionRevoked'), t('toast.sessionRevokedDesc'));
      } catch (err) {
        showApiError(err);
      }
    },
    [notify, showApiError, t]
  );

  const handleToggleTwoFactor = useCallback(
    async (userId: string) => {
      try {
        const res = await kalloApi.toggleTwoFactor(userId);
        const updated = res.user;
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
        notify(
          'info',
          updated.twoFactorEnabled ? t('toast.twoFaOn') : t('toast.twoFaOff'),
          t('toast.twoFaAccount', { name: updated.name })
        );
      } catch (err) {
        showApiError(err);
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

  const handleSaveFood = useCallback(
    async (food: FoodItem, asDraft: boolean, submissionId?: string) => {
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
            const res = await kalloApi.updateFood(food.id, { ...food, asDraft });
            saved = res.food;
          } else {
            const res = await kalloApi.createFood({ ...food, asDraft });
            saved = res.food;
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
      onMarkAllRead={async () => {
        try {
          const res = await kalloApi.markAllAdminNotificationsRead();
          setNotifications(res.items);
          notify('info', t('toast.allRead'));
        } catch (err) {
          showApiError(err);
        }
      }}
      onMarkRead={async (id) => {
        try {
          const res = await kalloApi.markAdminNotificationRead(id);
          setNotifications((prev) => prev.map((n) => (n.id === id ? res.item : n)));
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
      featuredChallenge={dashboardData?.featuredChallenge ?? challenges[0]}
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
      onSaveActivity={async (item, isNew) => {
        try {
          const res = isNew
            ? await kalloApi.createActivity(item)
            : await kalloApi.updateActivity(item.id, item);
          setActivities((prev) =>
            isNew ? [res.item, ...prev] : prev.map((a) => (a.id === res.item.id ? res.item : a))
          );
          notify(
            'success',
            isNew ? t('toast.actAdded', { name: res.item.name }) : t('toast.actUpdated', { name: res.item.name })
          );
        } catch (err) {
          showApiError(err);
        }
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

  const notificationCreateElement = (
    <NotificationCreateView
      onBack={() => navigate(getPathForRoute('notifications'))}
      onSaveCampaign={async (campaign, mode) => {
        try {
          const res = await kalloApi.createCampaign({ ...campaign, mode });
          setPushCampaigns((prev) => [res.item, ...prev]);
          navigate(getPathForRoute('notifications'));
          if (mode === 'send') {
            notify(
              'success',
              t('toast.pushSentNow', { count: res.item.recipientsCount.toLocaleString(numberLocale) }),
              res.item.title
            );
          } else if (mode === 'schedule') {
            notify(
              'success',
              t('toast.pushScheduled', { time: res.item.timeDisplay }),
              t('toast.pushScheduledDesc', { count: res.item.recipientsCount.toLocaleString(numberLocale) })
            );
          } else {
            notify('info', t('toast.pushDraftSaved'), t('toast.pushDraftSavedDesc', { id: res.item.id }));
          }
        } catch (err) {
          showApiError(err);
        }
      }}
      onNotify={notify}
    />
  );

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
                onBack={() => navigate(getPathForRoute('users'))}
                onConfirmLockToggle={handleToggleUserLock}
                onAssignRole={handleAssignRole}
                onRevokeAllSessions={handleRevokeAllSessions}
                onRevokeSingleSession={handleRevokeSingleSession}
                onToggleTwoFactor={handleToggleTwoFactor}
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
                onSave={(food, asDraft) => handleSaveFood(food, asDraft)}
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
                onSave={(food, asDraft, subId) => handleSaveFood(food, asDraft, subId)}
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
                onSave={(food, asDraft) => handleSaveFood(food, asDraft)}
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
                onSave={(food, asDraft) => handleSaveFood(food, asDraft)}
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
                  } catch (err) {
                    showApiError(err);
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

          <Route
            path="/challenges"
            element={
              <ChallengesView
                challenges={challenges}
                onSaveChallenge={async (challenge, isNew) => {
                  try {
                    const res = isNew
                      ? await kalloApi.createChallenge(challenge)
                      : await kalloApi.updateChallenge(challenge.id, challenge);
                    setChallenges((prev) =>
                      isNew ? [res.item, ...prev] : prev.map((c) => (c.id === res.item.id ? res.item : c))
                    );
                    notify(
                      'success',
                      isNew
                        ? t('toast.challengeAdded', { name: res.item.name })
                        : t('toast.challengeUpdated', { name: res.item.name })
                    );
                  } catch (err) {
                    showApiError(err);
                  }
                }}
                onToggleActive={async (id) => {
                  try {
                    const res = await kalloApi.toggleChallenge(id);
                    setChallenges((prev) => prev.map((c) => (c.id === res.item.id ? res.item : c)));
                    notify('info', t('toast.challengeToggled'));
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
                campaigns={pushCampaigns}
                onCreateNew={() => navigate(getPathForRoute('notification-create'))}
                onCancelSchedule={async (id) => {
                  try {
                    const res = await kalloApi.cancelSchedule(id);
                    setPushCampaigns((prev) => prev.map((c) => (c.id === res.item.id ? res.item : c)));
                    notify('warning', t('toast.pushCancelled'), t('toast.pushCancelledDesc', { id }));
                  } catch (err) {
                    showApiError(err);
                  }
                }}
                onRetryFailed={async (id) => {
                  try {
                    const res = await kalloApi.retryFailed(id);
                    setPushCampaigns((prev) => prev.map((c) => (c.id === res.item.id ? res.item : c)));
                    notify('success', t('toast.pushRetried'), t('toast.pushRetriedDesc', { id }));
                  } catch (err) {
                    showApiError(err);
                  }
                }}
                onDuplicateCampaign={async (campaign) => {
                  try {
                    const res = await kalloApi.duplicateCampaign(campaign.id);
                    setPushCampaigns((prev) => [res.item, ...prev]);
                    notify('info', t('toast.pushDuplicated'), t('toast.pushDuplicatedDesc', { id: res.item.id }));
                  } catch (err) {
                    showApiError(err);
                  }
                }}
                onDeleteCampaign={async (id) => {
                  try {
                    await kalloApi.deleteCampaign(id);
                    setPushCampaigns((prev) => prev.filter((c) => c.id !== id));
                    notify('warning', t('toast.pushDeleted'), t('toast.pushDeletedDesc', { id }));
                  } catch (err) {
                    showApiError(err);
                  }
                }}
                onCheckGateway={() => kalloApi.checkGateway()}
                onNotify={notify}
              />
            }
          />

          <Route path="/notifications/create" element={notificationCreateElement} />
          <Route path="/notifications/new" element={notificationCreateElement} />

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
