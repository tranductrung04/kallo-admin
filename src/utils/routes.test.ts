import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getFoodEditPath,
  getNotificationCampaignEditPath,
  getPathForRoute,
  getSubmissionApprovePath,
  getUserDetailPath,
  isViewportFitRoute,
  normalizeEntityId,
  resolveRouteIdFromPathname,
  ROUTE_PATHS,
} from './routes';
import { RouteId } from '../types/kallo';

test('ROUTE_PATHS maps every RouteId to a valid leading-slash path', () => {
  const routes: RouteId[] = [
    'dashboard',
    'users',
    'user-detail',
    'foods',
    'food-form',
    'food-import',
    'food-review',
    'ingredients',
    'activities',
    'conditions',
    'badges',
    'notifications',
    'notification-create',
    'login',
  ];

  for (const r of routes) {
    const path = getPathForRoute(r);
    assert.ok(path.startsWith('/'), `Expected leading slash for ${r}`);
    assert.equal(path, ROUTE_PATHS[r]);
  }
});

test('normalizeEntityId strips leading hash and uppercases consistently', () => {
  assert.equal(normalizeEntityId('#KAL-4318'), 'KAL-4318');
  assert.equal(normalizeEntityId('kal-4318'), 'KAL-4318');
  assert.equal(normalizeEntityId('%23FOD-1001'), 'FOD-1001');
});

test('dynamic entity path builders omit raw hash fragments', () => {
  assert.equal(getUserDetailPath('#KAL-4318'), '/users/KAL-4318');
  assert.equal(getFoodEditPath('#FOD-1001'), '/foods/FOD-1001/edit');
  assert.equal(getSubmissionApprovePath('#SUB-4092'), '/foods/review/SUB-4092/approve');
  assert.equal(
    getNotificationCampaignEditPath('123e4567-e89b-12d3-a456-426614174000'),
    '/notifications/123e4567-e89b-12d3-a456-426614174000/edit'
  );
});

test('resolveRouteIdFromPathname resolves static, dynamic, trailing-slash, and unknown routes', () => {
  assert.equal(resolveRouteIdFromPathname('/'), 'dashboard');
  assert.equal(resolveRouteIdFromPathname('/dashboard'), 'dashboard');
  assert.equal(resolveRouteIdFromPathname('/login'), 'login');
  assert.equal(resolveRouteIdFromPathname('/users'), 'users');
  assert.equal(resolveRouteIdFromPathname('/users/'), 'users');
  assert.equal(resolveRouteIdFromPathname('/users/KAL-4318'), 'user-detail');
  assert.equal(resolveRouteIdFromPathname('/foods'), 'foods');
  assert.equal(resolveRouteIdFromPathname('/foods/new'), 'food-form');
  assert.equal(resolveRouteIdFromPathname('/foods/FOD-1001'), 'food-form');
  assert.equal(resolveRouteIdFromPathname('/foods/FOD-1001/edit'), 'food-form');
  assert.equal(resolveRouteIdFromPathname('/foods/import'), 'food-import');
  assert.equal(resolveRouteIdFromPathname('/foods/review'), 'food-review');
  assert.equal(resolveRouteIdFromPathname('/foods/review/SUB-4092/approve'), 'food-form');
  assert.equal(resolveRouteIdFromPathname('/ingredients'), 'ingredients');
  assert.equal(resolveRouteIdFromPathname('/activities'), 'activities');
  assert.equal(resolveRouteIdFromPathname('/activity-types'), 'activities');
  assert.equal(resolveRouteIdFromPathname('/conditions'), 'conditions');
  assert.equal(resolveRouteIdFromPathname('/chronic-conditions'), 'conditions');
  assert.equal(resolveRouteIdFromPathname('/badges'), 'badges');
  assert.equal(resolveRouteIdFromPathname('/challenges'), 'dashboard');
  assert.equal(resolveRouteIdFromPathname('/notifications'), 'notifications');
  assert.equal(resolveRouteIdFromPathname('/notifications/create'), 'notification-create');
  assert.equal(resolveRouteIdFromPathname('/notifications/new'), 'notification-create');
  assert.equal(
    resolveRouteIdFromPathname('/notifications/123e4567-e89b-12d3-a456-426614174000/edit'),
    'notification-create'
  );
  assert.equal(resolveRouteIdFromPathname('/unknown/page'), 'dashboard');
});

test('isViewportFitRoute enables single-viewport layout only for management list routes', () => {
  const fitRoutes: RouteId[] = [
    'users',
    'foods',
    'ingredients',
    'activities',
    'conditions',
    'badges',
    'notifications',
  ];
  const nonFitRoutes: RouteId[] = [
    'dashboard',
    'user-detail',
    'food-form',
    'food-import',
    'food-review',
    'notification-create',
    'login',
  ];

  for (const r of fitRoutes) {
    assert.equal(isViewportFitRoute(r), true, `Expected ${r} to be viewport-fit`);
  }
  for (const r of nonFitRoutes) {
    assert.equal(isViewportFitRoute(r), false, `Expected ${r} not to be viewport-fit`);
  }
});
