import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildApiUrl,
  extractSpringErrorMessage,
  normalizeAdminAuditLogItem,
  normalizeAuthResult,
  normalizeBadgeItem,
  normalizeEntityResult,
  normalizeGamificationOverview,
  normalizeListResult,
  normalizePagedResult,
  unwrapSpringPayload,
} from './springAdapter';
import {
  BADGE_ICON_BY_RULE_TYPE,
  getBadgeIconPresetByRuleType,
} from '../constants/badgeIcons';

test('buildApiUrl joins base URLs and endpoint paths without duplicate slashes', () => {
  assert.equal(buildApiUrl('/api', '/auth/login'), '/api/auth/login');
  assert.equal(buildApiUrl('http://127.0.0.1:8080/api/', 'foods'), 'http://127.0.0.1:8080/api/foods');
  assert.equal(buildApiUrl(undefined, '/users'), '/users');
});

test('unwrapSpringPayload unwraps ApiResponse<T> envelopes cleanly', () => {
  const wrapped = { success: true, code: 200, data: { id: 'F-1', name: 'Phở bò' } };
  assert.deepEqual(unwrapSpringPayload(wrapped), { id: 'F-1', name: 'Phở bò' });

  const direct = { id: 'F-1', name: 'Phở bò', data: 'custom-field' };
  assert.deepEqual(unwrapSpringPayload(direct), direct);
});

test('extractSpringErrorMessage parses Spring Boot ProblemDetail and field validation errors', () => {
  assert.equal(
    extractSpringErrorMessage({ detail: 'Tài khoản quản trị đang bị khóa.' }, 403),
    'Tài khoản quản trị đang bị khóa.'
  );
  assert.equal(
    extractSpringErrorMessage({ error: 'Bad Request', message: 'Mật khẩu không đúng' }, 400),
    'Mật khẩu không đúng'
  );
  assert.equal(
    extractSpringErrorMessage({ errors: [{ field: 'email', defaultMessage: 'Email không hợp lệ' }] }, 400),
    'Email không hợp lệ'
  );
  assert.equal(extractSpringErrorMessage({}, 500), 'HTTP 500');
});

test('normalizeAuthResult supports token, accessToken, and ApiResponse wrappers', () => {
  const res = normalizeAuthResult({
    success: true,
    data: {
      accessToken: 'jwt-123',
      user: { id: 'KAL-1001', name: 'Nguyễn Minh Tuấn', email: 'tuan@kallo.vn', role: 'ADMIN', status: 'active' },
    },
  });
  assert.equal(res.token, 'jwt-123');
  assert.equal(res.user.initials, 'NT');
  assert.equal(res.user.role, 'ADMIN');

  const springRes = normalizeAuthResult({
    success: true,
    data: {
      accessToken: 'jwt-456',
      refreshToken: 'ref-789',
      tokenType: 'Bearer',
      expiresIn: 900,
      user: {
        id: 'e0ff8a09-3348-4c2d-a3f7-e57e6a067dbc',
        email: 'admin@kallo.tech',
        displayName: 'Admin',
        role: 'ADMIN',
        emailVerified: true,
      },
      profileCompleted: false,
    },
  });
  assert.equal(springRes.token, 'jwt-456');
  assert.equal(springRes.user.name, 'Admin');
  assert.equal(springRes.user.email, 'admin@kallo.tech');
  assert.equal(springRes.user.role, 'ADMIN');
});

test('normalizePagedResult adapts Spring Data Page<T> 0-based index to 1-based UI page', () => {
  const paged = normalizePagedResult<{ id: string }>(
    {
      data: {
        content: [{ id: 'U1' }, { id: 'U2' }],
        totalElements: 25,
        totalPages: 3,
        number: 1,
        size: 10,
      },
    },
    1,
    10
  );
  assert.equal(paged.items.length, 2);
  assert.equal(paged.total, 25);
  assert.equal(paged.page, 2);
  assert.equal(paged.pageSize, 10);
  assert.equal(paged.totalPages, 3);
});

test('normalizeListResult and normalizeEntityResult support direct DTOs and wrapped responses', () => {
  assert.deepEqual(normalizeListResult([{ id: '1' }]), [{ id: '1' }]);
  assert.deepEqual(normalizeListResult({ content: [{ id: '2' }] }), [{ id: '2' }]);
  assert.deepEqual(normalizeEntityResult({ food: { id: 'FD-1' } }, ['food', 'item']), { id: 'FD-1' });
  assert.deepEqual(normalizeEntityResult({ id: 'FD-2', name: 'Cơm tấm' }, ['food', 'item']), {
    id: 'FD-2',
    name: 'Cơm tấm',
  });
});

test('getBadgeIconPresetByRuleType maps all 11 rule types 1-to-1 and falls back to trophy', () => {
  const entries = Object.entries(BADGE_ICON_BY_RULE_TYPE);
  assert.equal(entries.length, 11);
  for (const [ruleType, expectedKey] of entries) {
    assert.equal(getBadgeIconPresetByRuleType(ruleType).key, expectedKey);
  }
  assert.equal(getBadgeIconPresetByRuleType('UNKNOWN_RULE').key, 'trophy');
  assert.equal(getBadgeIconPresetByRuleType(null).key, 'trophy');
});

test('normalizeBadgeItem parses AdminBadgeResponse without code or iconKey', () => {
  const badge = normalizeBadgeItem({
    id: 'bdg-1',
    name: 'Uống đủ nước 7 ngày',
    description: 'Hoàn thành mục tiêu nước 7 ngày',
    ruleType: 'WATER_GOAL_DAYS',
    threshold: 7,
    points: 50,
    sortOrder: 3,
    earnedCount: 12,
    active: true,
    locked: true,
    version: 2,
  });

  assert.deepEqual(badge, {
    id: 'bdg-1',
    name: 'Uống đủ nước 7 ngày',
    description: 'Hoàn thành mục tiêu nước 7 ngày',
    ruleType: 'WATER_GOAL_DAYS',
    ruleLabel: 'Ngày đạt mục tiêu nước',
    threshold: 7,
    kPoints: 50,
    displayOrder: 3,
    earnedCount: 12,
    active: true,
    locked: true,
    version: 2,
  });
  assert.equal('iconKey' in badge, false);
  assert.equal('iconBg' in badge, false);
  assert.equal('iconColor' in badge, false);
  assert.equal('code' in badge, false);
});

test('normalizeGamificationOverview parses AdminGameOverviewResponse and handles empty payloads', () => {
  const parsed = normalizeGamificationOverview({
    success: true,
    data: {
      asOf: '2026-12-05T14:00:00Z',
      badges: {
        total: 13,
        active: 11,
        awardedTotal: 240,
        awardedInPeriod: 32,
      },
      topBadges: [
        { id: 'b-1', name: 'Khởi đầu mới', earnedCount: 85 },
        { id: 'b-2', name: 'Chuỗi 7 ngày', earnedCount: 42 },
      ],
      badgeAwardsByDay: [
        { date: '2026-12-04', count: 5 },
        { date: '2026-12-05', count: 8 },
      ],
    },
  });

  assert.deepEqual(parsed, {
    asOf: '2026-12-05T14:00:00Z',
    badges: {
      total: 13,
      active: 11,
      awardedTotal: 240,
      awardedInPeriod: 32,
    },
    topBadges: [
      { id: 'b-1', name: 'Khởi đầu mới', earnedCount: 85 },
      { id: 'b-2', name: 'Chuỗi 7 ngày', earnedCount: 42 },
    ],
    badgeAwardsByDay: [
      { date: '2026-12-04', count: 5 },
      { date: '2026-12-05', count: 8 },
    ],
  });

  const empty = normalizeGamificationOverview({});
  assert.deepEqual(empty, {
    asOf: undefined,
    badges: { total: 0, active: 0, awardedTotal: 0, awardedInPeriod: 0 },
    topBadges: [],
    badgeAwardsByDay: [],
  });
});

test('normalizeAdminAuditLogItem classifies action tones and handles nullable fields', () => {
  const created = normalizeAdminAuditLogItem({
    id: 'log-1',
    actorId: 'admin-1',
    action: 'BADGE_CREATED',
    targetType: 'BADGE',
    targetId: 'bdg-1',
    targetKey: 'Khởi đầu mới',
    reason: null,
    ipAddress: '127.0.0.1',
    createdAt: '2026-12-05T14:30:00Z',
  });
  assert.deepEqual(created, {
    id: 'log-1',
    actorId: 'admin-1',
    action: 'BADGE_CREATED',
    actionTone: 'success',
    targetType: 'BADGE',
    targetId: 'bdg-1',
    targetKey: 'Khởi đầu mới',
    reason: undefined,
    ipAddress: '127.0.0.1',
    createdAt: '2026-12-05T14:30:00Z',
  });

  assert.equal(normalizeAdminAuditLogItem({ action: 'USER_DISABLED' }).actionTone, 'danger');
  assert.equal(normalizeAdminAuditLogItem({ action: 'BADGE_STATUS_CHANGED' }).actionTone, 'warning');
  assert.equal(normalizeAdminAuditLogItem({ action: 'FOOD_UPDATED' }).actionTone, 'info');
});
