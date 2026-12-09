import { FoodItem, FoodSubmission, RouteId } from '../types/kallo';

export const ROUTE_PATHS: Record<RouteId, string> = {
  dashboard: '/',
  users: '/users',
  'user-detail': '/users/:userId',
  foods: '/foods',
  'food-form': '/foods/new',
  'food-import': '/foods/import',
  'food-review': '/foods/review',
  ingredients: '/ingredients',
  activities: '/activities',
  conditions: '/conditions',
  badges: '/badges',
  notifications: '/notifications',
  'notification-create': '/notifications/create',
  login: '/login',
};

export const VIEWPORT_FIT_ROUTES: ReadonlySet<RouteId> = new Set([
  'users',
  'foods',
  'ingredients',
  'activities',
  'conditions',
  'badges',
  'notifications',
]);

export function isViewportFitRoute(route: RouteId): boolean {
  return VIEWPORT_FIT_ROUTES.has(route);
}

export function normalizeEntityId(rawId: string): string {
  return decodeURIComponent(rawId).trim().replace(/^#/, '').toUpperCase();
}

export function getPathForRoute(route: RouteId): string {
  return ROUTE_PATHS[route] ?? '/';
}

export function getUserDetailPath(userId: string): string {
  return `/users/${encodeURIComponent(normalizeEntityId(userId))}`;
}

export function getFoodEditPath(foodId: string): string {
  return `/foods/${encodeURIComponent(normalizeEntityId(foodId))}/edit`;
}

export function getSubmissionApprovePath(submissionId: string): string {
  return `/foods/review/${encodeURIComponent(normalizeEntityId(submissionId))}/approve`;
}

export function getNotificationCampaignEditPath(campaignId: string): string {
  return `/notifications/${encodeURIComponent(campaignId.trim())}/edit`;
}

export function resolveRouteIdFromPathname(pathname: string): RouteId {
  const clean = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');

  if (clean === '/' || clean === '/dashboard') return 'dashboard';
  if (clean === '/login') return 'login';
  if (clean === '/users') return 'users';
  if (clean.startsWith('/users/')) return 'user-detail';
  if (clean === '/foods') return 'foods';
  if (clean === '/foods/new') return 'food-form';
  if (clean === '/foods/import') return 'food-import';
  if (clean === '/foods/review') return 'food-review';
  if (/^\/foods\/review\/[^/]+\/approve$/i.test(clean)) return 'food-form';
  if (/^\/foods\/[^/]+(\/edit)?$/i.test(clean)) return 'food-form';
  if (clean === '/ingredients') return 'ingredients';
  if (clean === '/activities' || clean === '/activity-types') return 'activities';
  if (clean === '/conditions' || clean === '/chronic-conditions') return 'conditions';
  if (clean === '/badges') return 'badges';
  if (clean === '/notifications') return 'notifications';
  if (clean === '/notifications/create' || clean === '/notifications/new') return 'notification-create';
  if (/^\/notifications\/[^/]+\/edit$/i.test(clean)) return 'notification-create';

  return 'dashboard';
}

export function buildFoodDraftFromSubmission(sub: FoodSubmission): FoodItem {
  const factor = 100 / Math.max(1, sub.portionGrams);
  return {
    id: `#FOD-${Math.floor(1000 + Math.random() * 8999)}`,
    name: sub.foodName,
    category: sub.category.split('/')[0].trim(),
    source: 'user',
    image: sub.image,
    portionLabel: sub.portionLabel,
    portionGrams: sub.portionGrams,
    kcalPer100g: Math.round(sub.kcal * factor),
    proteinPer100g: Number((sub.protein * factor).toFixed(1)),
    carbPer100g: Number((sub.carb * factor).toFixed(1)),
    fatPer100g: Number((sub.fat * factor).toFixed(1)),
    fiberPer100g: Number((sub.fiber * factor).toFixed(1)),
    sodiumPer100g: Math.round(sub.sodium * factor),
    meals: ['Trưa', 'Tối'],
    allergens: [],
    ingredients: [],
    hidden: false,
    isDraft: true,
    updatedAt: '20/05/2025',
  };
}
