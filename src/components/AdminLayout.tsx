import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
} from 'lucide-react';
import { KALLO_ASSETS } from '../constants/assets';
import { useI18n } from '../contexts/LanguageContext';
import { FoodItem, IngredientItem, KalloUser, NotificationItem, RouteId } from '../types/kallo';
import { translateDomainLabel } from '../utils/i18n';
import { formatShortId } from '../utils/formatId';
import { getPathForRoute, isViewportFitRoute } from '../utils/routes';
import { ThemeMode } from '../utils/theme';
import { AdminNotificationBell } from './AdminNotificationBell';
import { AppIcon } from './AppIcon';
import { LanguageToggle } from './LanguageToggle';
import { SafeImage } from './SafeImage';

interface AdminLayoutProps {
  activeRoute: RouteId;
  onNavigate: (route: RouteId) => void;
  onOpenUserDetail: (userId: string) => void;
  onEditFood: (foodId: string) => void;
  pendingReviewCount: number;
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  notificationsNextCursor: string | null;
  notificationsLoading: boolean;
  notificationsLoadingMore: boolean;
  notificationsUnreadOnly: boolean;
  onOpenNotifications: () => void;
  onRefreshNotifications: () => void;
  onToggleNotificationsUnreadOnly: (unreadOnly: boolean) => void;
  onLoadMoreNotifications: () => void;
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
  onDeleteNotification: (id: string) => void;
  users: KalloUser[];
  foods: FoodItem[];
  ingredients: IngredientItem[];
  adminEmail: string;
  adminName?: string;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

interface NavItemConfig {
  id: RouteId;
  label: string;
  icon: string;
  badge?: number;
  matchRoutes?: RouteId[];
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  activeRoute,
  onNavigate,
  onOpenUserDetail,
  onEditFood,
  pendingReviewCount,
  notifications,
  unreadNotificationCount,
  notificationsNextCursor,
  notificationsLoading,
  notificationsLoadingMore,
  notificationsUnreadOnly,
  onOpenNotifications,
  onRefreshNotifications,
  onToggleNotificationsUnreadOnly,
  onLoadMoreNotifications,
  onMarkAllRead,
  onMarkRead,
  onDeleteNotification,
  users,
  foods,
  ingredients,
  adminEmail,
  adminName: providedAdminName,
  theme,
  onToggleTheme,
  onLogout,
  children,
}) => {
  const { lang, t } = useI18n();
  const location = useLocation();
  const fitViewport = isViewportFitRoute(activeRoute);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('kallo_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const adminMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem('kallo_sidebar_collapsed', String(sidebarCollapsed));
    } catch {
      // ignore storage errors
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    if (!adminMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (adminMenuRef.current && !adminMenuRef.current.contains(e.target as Node)) {
        setAdminMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [adminMenuOpen]);

  const adminName = useMemo(() => {
    if (providedAdminName?.trim()) return providedAdminName.trim();
    const localPart = adminEmail.split('@')[0] || 'Admin';
    return localPart
      .split(/[._-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }, [adminEmail, providedAdminName]);

  const adminInitials = useMemo(() => {
    const parts = adminName.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    return adminName.slice(0, 2).toUpperCase() || 'AD';
  }, [adminName]);

  const navGroups: { title?: string; items: NavItemConfig[] }[] = [
    {
      items: [
        { id: 'dashboard', label: t('nav.dashboard'), icon: 'dashboard' },
        { id: 'users', label: t('nav.users'), icon: 'group', matchRoutes: ['users', 'user-detail'] },
      ],
    },
    {
      title: t('nav.nutritionGroup'),
      items: [
        {
          id: 'foods',
          label: t('nav.foods'),
          icon: 'restaurant_menu',
          badge: pendingReviewCount,
          matchRoutes: ['foods', 'food-form', 'food-import', 'food-review'],
        },
        { id: 'ingredients', label: t('nav.ingredients'), icon: 'grocery' },
      ],
    },
    {
      title: t('nav.healthGroup'),
      items: [
        { id: 'activities', label: t('nav.activities'), icon: 'directions_run' },
        { id: 'conditions', label: t('nav.conditions'), icon: 'medical_information' },
      ],
    },
    {
      title: t('nav.gamificationGroup'),
      items: [
        { id: 'badges', label: t('nav.badges'), icon: 'military_tech' },
      ],
    },
  ];

  const breadcrumbTrail = useMemo((): { label: string; route?: RouteId }[] => {
    switch (activeRoute) {
      case 'dashboard':
        return [{ label: t('brand.title'), route: 'dashboard' }, { label: t('nav.dashboard') }];
      case 'users':
        return [{ label: t('breadcrumb.admin'), route: 'dashboard' }, { label: t('nav.users') }];
      case 'user-detail':
        return [
          { label: t('breadcrumb.admin'), route: 'dashboard' },
          { label: t('nav.users'), route: 'users' },
          { label: t('breadcrumb.userDetail') },
        ];
      case 'foods':
        return [{ label: t('nav.nutritionGroup'), route: 'dashboard' }, { label: t('nav.foods') }];
      case 'food-form':
        return [
          { label: t('nav.nutritionGroup'), route: 'dashboard' },
          { label: t('nav.foods'), route: 'foods' },
          { label: t('breadcrumb.foodForm') },
        ];
      case 'food-import':
        return [
          { label: t('nav.nutritionGroup'), route: 'dashboard' },
          { label: t('nav.foods'), route: 'foods' },
          { label: t('breadcrumb.foodImport') },
        ];
      case 'food-review':
        return [
          { label: t('nav.nutritionGroup'), route: 'dashboard' },
          { label: t('nav.foods'), route: 'foods' },
          { label: t('breadcrumb.foodReview') },
        ];
      case 'ingredients':
        return [{ label: t('nav.nutritionGroup'), route: 'foods' }, { label: t('nav.ingredients') }];
      case 'activities':
        return [{ label: t('nav.healthGroup'), route: 'dashboard' }, { label: t('nav.activities') }];
      case 'conditions':
        return [{ label: t('nav.healthGroup'), route: 'activities' }, { label: t('nav.conditions') }];
      case 'badges':
        return [{ label: t('nav.gamificationGroup'), route: 'dashboard' }, { label: t('nav.badges') }];
      case 'notifications':
        return [{ label: t('breadcrumb.system'), route: 'dashboard' }, { label: t('nav.notifications') }];
      case 'notification-create':
        return [
          { label: t('breadcrumb.system'), route: 'dashboard' },
          { label: t('nav.notifications'), route: 'notifications' },
          {
            label: /\/edit$/i.test(location.pathname)
              ? t('breadcrumb.notificationEdit')
              : t('breadcrumb.notificationCreate'),
          },
        ];
      default:
        return [{ label: t('brand.title') }];
    }
  }, [activeRoute, location.pathname, t]);

  const quickResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { users: [], foods: [], ingredients: [] };
    return {
      users: users
        .filter(
          (u) =>
            (u.name ?? '').toLowerCase().includes(q) ||
            (u.id ?? '').toLowerCase().includes(q) ||
            (u.email ?? '').toLowerCase().includes(q)
        )
        .slice(0, 3),
      foods: foods
        .filter((f) => (f.name ?? '').toLowerCase().includes(q) || (f.id ?? '').toLowerCase().includes(q))
        .slice(0, 3),
      ingredients: ingredients
        .filter(
          (i) =>
            (i.name ?? '').toLowerCase().includes(q) ||
            (i.code ?? '').toLowerCase().includes(q) ||
            (i.id ?? '').toLowerCase().includes(q)
        )
        .slice(0, 3),
    };
  }, [searchQuery, users, foods, ingredients]);

  const hasQuickResults =
    quickResults.users.length > 0 || quickResults.foods.length > 0 || quickResults.ingredients.length > 0;

  const isNavItemActive = (item: NavItemConfig) => {
    if (item.matchRoutes) return item.matchRoutes.includes(activeRoute);
    return activeRoute === item.id;
  };

  const renderSidebarContent = (collapsed = false) => (
    <div className="flex flex-col h-full bg-surface-container-lowest border-r border-outline-variant/35">
      {/* Brand Header */}
      <div
        className={`h-[60px] flex items-center border-b border-outline-variant/30 shrink-0 transition-all ${
          collapsed ? 'justify-center px-2' : 'px-5 gap-3'
        }`}
      >
        <Link
          to={getPathForRoute('dashboard')}
          onClick={() => setMobileMenuOpen(false)}
          title={collapsed ? 'Kallo Admin' : undefined}
          className={`flex items-center text-left group cursor-pointer ${
            collapsed ? 'justify-center' : 'gap-3'
          }`}
        >
          <div className="w-9 h-9 rounded-xl overflow-hidden shadow-sm shadow-primary/20 flex items-center justify-center shrink-0">
            <SafeImage
              src={KALLO_ASSETS.logo}
              alt="Kallo Admin"
              className="w-full h-full object-cover"
              fallbackIcon="nutrition"
              fallbackClassName="bg-primary text-white"
            />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-[16px] font-extrabold text-on-surface tracking-tight leading-none group-hover:text-primary dark:group-hover:text-primary-fixed-dim transition-colors truncate">
                Kallo Admin
              </p>
              <p className="text-[11px] font-semibold text-on-surface-variant mt-1 truncate">
                Clinical Console v2.6
              </p>
            </div>
          )}
        </Link>
      </div>

      {/* Navigation Groups */}
      <nav className={`flex-1 overflow-y-auto py-4 space-y-5 ${collapsed ? 'px-2.5' : 'px-3.5'}`}>
        {navGroups.map((group, idx) => (
          <div key={idx} className="space-y-1">
            {group.title &&
              (collapsed ? (
                <div className="mx-2 my-1.5 border-t border-outline-variant/30" />
              ) : (
                <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-outline">
                  {group.title}
                </p>
              ))}
            {group.items.map((item) => {
              const active = isNavItemActive(item);
              const hasBadge = typeof item.badge === 'number' && item.badge > 0;
              return (
                <Link
                  key={item.id}
                  to={getPathForRoute(item.id)}
                  title={collapsed ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`relative w-full flex items-center rounded-xl text-[13.5px] font-semibold transition-all cursor-pointer ${
                    collapsed ? 'justify-center px-0 py-2.5' : 'justify-between gap-3 px-3.5 py-2.5'
                  } ${
                    active
                      ? 'bg-gradient-to-r from-primary to-primary-container text-white shadow-sm shadow-primary/20'
                      : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                  }`}
                >
                  <span className={`flex items-center min-w-0 ${collapsed ? 'justify-center' : 'gap-3'}`}>
                    <AppIcon name={item.icon} className="w-5 h-5" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {hasBadge &&
                    (collapsed ? (
                      <span
                        className={`absolute top-1 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-bold flex items-center justify-center tabular-nums ${
                          active ? 'bg-white text-[#6232c6]' : 'bg-tertiary text-on-tertiary'
                        }`}
                      >
                        {item.badge}
                      </span>
                    ) : (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                          active ? 'bg-white/20 text-white' : 'bg-tertiary-fixed text-tertiary'
                        }`}
                      >
                        {item.badge}
                      </span>
                    ))}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom Notifications */}
      <div className={`border-t border-outline-variant/30 space-y-2 shrink-0 ${collapsed ? 'p-2.5' : 'p-3.5'}`}>
        <Link
          to={getPathForRoute('notifications')}
          title={collapsed ? t('nav.notifications') : undefined}
          aria-current={activeRoute === 'notifications' || activeRoute === 'notification-create' ? 'page' : undefined}
          onClick={() => setMobileMenuOpen(false)}
          className={`relative w-full flex items-center rounded-xl text-[13.5px] font-semibold transition-all cursor-pointer ${
            collapsed ? 'justify-center px-0 py-2.5' : 'justify-between gap-3 px-3.5 py-2.5'
          } ${
            activeRoute === 'notifications' || activeRoute === 'notification-create'
              ? 'bg-gradient-to-r from-primary to-primary-container text-white shadow-sm'
              : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
          }`}
        >
          <span className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'}`}>
            <Bell className="w-5 h-5 shrink-0" />
            {!collapsed && <span>{t('nav.notifications')}</span>}
          </span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen bg-surface text-on-surface ${fitViewport ? 'lg:h-screen lg:overflow-hidden' : ''}`}>
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden lg:block fixed inset-y-0 left-0 z-30 transition-all duration-200 ease-in-out ${
          sidebarCollapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/55 dark:bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-[270px] max-w-[82vw] h-full z-10 shadow-2xl">
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content Wrapper */}
      <div
        className={`flex flex-col min-h-screen transition-all duration-200 ease-in-out ${
          fitViewport ? 'lg:h-full lg:min-h-0 lg:overflow-hidden' : ''
        } ${
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[260px]'
        }`}
      >
        {/* Top Fixed Header */}
        <header className="sticky top-0 z-20 h-[60px] shrink-0 bg-surface-container-lowest/90 backdrop-blur-md border-b border-outline-variant/35 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-on-surface-variant hover:bg-surface-container"
              aria-label={t('header.openMenu')}
            >
              <Menu className="w-[22px] h-[22px]" />
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              className="hidden lg:inline-flex p-2 rounded-xl text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer shrink-0"
              aria-label={sidebarCollapsed ? t('header.expandSidebar') : t('header.collapseSidebar')}
              title={sidebarCollapsed ? t('header.expandSidebar') : t('header.collapseSidebar')}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-5 h-5" />
              ) : (
                <PanelLeftClose className="w-5 h-5" />
              )}
            </button>

            <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-[13px] min-w-0">
              {breadcrumbTrail.map((crumb, index) => {
                const isLast = index === breadcrumbTrail.length - 1;
                return (
                  <React.Fragment key={crumb.label}>
                    {index > 0 && (
                      <ChevronRight className="w-4 h-4 text-outline shrink-0" />
                    )}
                    {!isLast && crumb.route ? (
                      <Link
                        to={getPathForRoute(crumb.route)}
                        className="font-medium text-on-surface-variant hover:text-primary dark:hover:text-primary-fixed-dim hover:underline transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span
                        aria-current={isLast ? 'page' : undefined}
                        className={
                          isLast
                            ? 'font-bold text-on-surface truncate'
                            : 'font-medium text-on-surface-variant whitespace-nowrap shrink-0'
                        }
                      >
                        {crumb.label}
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* Global Quick Search */}
            <div className="relative hidden md:block w-72">
              <Search className="w-[18px] h-[18px] text-outline absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('header.searchPlaceholder')}
                className="w-full h-9.5 pl-9.5 pr-3 rounded-xl bg-surface-container-low border border-outline-variant/40 text-[13px] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary focus:bg-surface-container-lowest transition-all"
              />

              {searchFocused && searchQuery.trim() && (
                <div className="absolute right-0 left-0 top-11 rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-xl p-2 z-40 space-y-1">
                  {!hasQuickResults ? (
                    <p className="text-xs text-on-surface-variant px-3 py-2.5">{t('header.searchEmpty')}</p>
                  ) : (
                    <>
                      {quickResults.users.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onMouseDown={() => {
                            onOpenUserDetail(u.id);
                            setSearchQuery('');
                          }}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-surface-container-low text-left"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-on-surface truncate">{u.name}</p>
                            <p className="text-[11px] text-on-surface-variant truncate">{u.email}</p>
                          </div>
                          <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-primary-fixed text-primary dark:text-primary-fixed-dim shrink-0" title={u.id}>
                            {formatShortId(u.id)}
                          </span>
                        </button>
                      ))}
                      {quickResults.foods.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onMouseDown={() => {
                            onEditFood(f.id);
                            setSearchQuery('');
                          }}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-surface-container-low text-left"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-on-surface truncate">
                              {lang === 'en' && f.englishName ? f.englishName : f.name}
                            </p>
                            <p className="text-[11px] text-on-surface-variant truncate">
                              {translateDomainLabel(f.category, lang)}
                            </p>
                          </div>
                          <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 shrink-0" title={f.id}>
                            {formatShortId(f.id)}
                          </span>
                        </button>
                      ))}
                      {quickResults.ingredients.map((i) => (
                        <button
                          key={i.id}
                          type="button"
                          onMouseDown={() => {
                            onNavigate('ingredients');
                            setSearchQuery('');
                          }}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-surface-container-low text-left"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-on-surface truncate">{i.name}</p>
                            <p className="text-[11px] font-mono text-on-surface-variant truncate">
                              {i.code || '—'}
                            </p>
                          </div>
                          <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 shrink-0" title={i.id}>
                            {formatShortId(i.id)}
                          </span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Language Switcher */}
            <LanguageToggle size="sm" />

            {/* Theme Switcher */}
            <button
              type="button"
              onClick={onToggleTheme}
              data-testid="theme-toggle"
              aria-label={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
              title={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
              className="w-9 h-9 rounded-xl border border-outline-variant/50 bg-surface-container-low hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-[18px] h-[18px] text-amber-400" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>

            {/* Quick Moderation Shortcut */}
            <button
              type="button"
              onClick={() => onNavigate('food-review')}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-tertiary-fixed/70 hover:bg-tertiary-fixed text-tertiary text-xs font-bold transition-colors"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span className="tabular-nums">{t('header.pendingReview', { count: pendingReviewCount })}</span>
            </button>

            {/* Admin Notification Bell */}
            <AdminNotificationBell
              notifications={notifications}
              unreadCount={unreadNotificationCount}
              nextCursor={notificationsNextCursor}
              loading={notificationsLoading}
              loadingMore={notificationsLoadingMore}
              unreadOnly={notificationsUnreadOnly}
              onOpen={onOpenNotifications}
              onRefresh={onRefreshNotifications}
              onFilterChange={onToggleNotificationsUnreadOnly}
              onLoadMore={onLoadMoreNotifications}
              onMarkRead={onMarkRead}
              onMarkAllRead={onMarkAllRead}
              onDelete={onDeleteNotification}
              onNavigate={onNavigate}
            />

            {/* Admin Profile & Logout */}
            <div className="relative" ref={adminMenuRef}>
              <button
                type="button"
                onClick={() => setAdminMenuOpen((prev) => !prev)}
                aria-expanded={adminMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-full hover:bg-surface-container-low border border-transparent hover:border-outline-variant/40 transition-all cursor-pointer"
              >
                <div className="w-9 h-9 rounded-full overflow-hidden ring-2 ring-primary/20 bg-primary text-white shrink-0 shadow-xs flex items-center justify-center text-xs font-extrabold select-none">
                  {adminInitials}
                </div>
                <div className="hidden sm:block text-left leading-tight max-w-[170px]">
                  <p className="text-[13px] font-bold text-on-surface truncate">{adminName}</p>
                  <p className="text-[11px] font-medium text-on-surface-variant truncate">{adminEmail}</p>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-on-surface-variant shrink-0 transition-transform duration-150 ${
                    adminMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {adminMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-12 w-56 rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-xl p-1.5 z-40"
                >
                  <div className="sm:hidden px-3 py-2 border-b border-outline-variant/30 mb-1">
                    <p className="text-xs font-bold text-on-surface truncate">{adminName}</p>
                    <p className="text-[11px] text-on-surface-variant truncate">{adminEmail}</p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAdminMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-error dark:text-red-400 hover:bg-error-container/30 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>{t('header.logout')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main
          className={
            fitViewport
              ? 'flex-1 min-h-0 flex flex-col p-4 sm:px-5 lg:px-6 lg:py-4 max-w-[1600px] w-full mx-auto lg:overflow-hidden'
              : 'flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto'
          }
        >
          {children}
        </main>
      </div>
    </div>
  );
};
