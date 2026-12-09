import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminFoodPayload,
  buildApiUrl,
  buildCreateActivityTypePayload,
  buildIngredientPayload,
  buildUpdateActivityTypePayload,
  extractSpringErrorMessage,
  fromBackendMealTypes,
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
  normalizeBadgeItem,
  normalizeChronicConditionItem,
  normalizeEntityResult,
  normalizeFoodItem,
  normalizeFoodSubmission,
  normalizeGamificationOverview,
  normalizeIngredientItem,
  normalizeKalloUser,
  normalizeListResult,
  normalizeNotificationAudienceEstimate,
  normalizeNotificationAudienceOptions,
  normalizeNotificationItem,
  normalizeNotificationPage,
  normalizePagedResult,
  normalizePushCampaignItem,
  normalizeUserSession,
  toBackendActivityCategory,
  toBackendFoodCategory,
  toBackendMealTypes,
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
  assert.equal(springRes.refreshToken, 'ref-789');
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

test('normalizeAdminBadgeStats and normalizeAdminBadgeRecipient parse AdminGameStatsController payloads', () => {
  const stats = normalizeAdminBadgeStats({
    success: true,
    data: {
      badgeId: 'bdg-1',
      asOf: '2026-12-05T14:00:00Z',
      earnedCount: 25,
      earnedInPeriod: 6,
      activeUsers: 100,
      holderRate: 0.25,
      firstEarnedAt: '2026-11-10T08:00:00Z',
      lastEarnedAt: null,
      pointsAwarded: 750,
      earnedByDay: [{ date: '2026-12-05', count: 2 }],
    },
  });

  assert.deepEqual(stats, {
    badgeId: 'bdg-1',
    asOf: '2026-12-05T14:00:00Z',
    earnedCount: 25,
    earnedInPeriod: 6,
    activeUsers: 100,
    holderRate: 0.25,
    firstEarnedAt: '2026-11-10T08:00:00Z',
    lastEarnedAt: undefined,
    pointsAwarded: 750,
    earnedByDay: [{ date: '2026-12-05', count: 2 }],
  });

  const recipient = normalizeAdminBadgeRecipient({
    userId: 'usr-1',
    displayName: 'Nguyễn An',
    email: 'an@kallo.tech',
    earnedAt: '2026-12-05T10:15:00Z',
  });
  assert.deepEqual(recipient, {
    userId: 'usr-1',
    displayName: 'Nguyễn An',
    email: 'an@kallo.tech',
    earnedAt: '2026-12-05T10:15:00Z',
  });
});

test('normalizeAdminUserGameState and adjustment normalizers preserve signed deltas and badge refs', () => {
  const state = normalizeAdminUserGameState({
    success: true,
    data: {
      userId: 'usr-1',
      points: { allTime: 180 },
      streak: {
        current: 5,
        longest: 12,
        lastCompletedDate: '2026-12-05',
        todayCompleted: true,
        atRisk: false,
        overrides: [{ date: '2026-12-03', kind: 'GRANT' }],
      },
      badgesEarned: 4,
      recentAdjustments: [
        {
          id: 'adj-1',
          userId: 'usr-1',
          actorId: 'adm-1',
          kind: 'POINTS',
          pointsDelta: -20,
          resetLongest: false,
          reason: 'Điều chỉnh thử nghiệm',
          clientRequestId: 'req-1',
          beforeState: { allTime: 200 },
          afterState: { allTime: 180 },
          createdAt: '2026-12-05T12:00:00Z',
        },
      ],
    },
  });

  assert.equal(state.points.allTime, 180);
  assert.equal(state.streak.overrides[0]?.kind, 'GRANT');
  assert.equal(state.recentAdjustments[0]?.pointsDelta, -20);

  const tx = normalizeAdminPointTransaction({
    id: 'tx-1',
    points: -50,
    sourceType: 'ADMIN_ADJUSTMENT',
    sourceId: 'adj-1',
    occurredAt: '2026-12-05T12:00:00Z',
  });
  assert.equal(tx.points, -50);
  assert.equal(tx.sourceType, 'ADMIN_ADJUSTMENT');

  const ptsRes = normalizeAdminPointsAdjustmentResult({
    success: true,
    data: {
      adjustmentId: 'adj-1',
      kind: 'POINTS',
      delta: -20,
      before: { allTime: 200 },
      after: { allTime: 180 },
      replayed: false,
      createdAt: '2026-12-05T12:00:00Z',
    },
  });
  assert.equal(ptsRes.delta, -20);
  assert.equal(ptsRes.after.allTime, 180);

  const streakPreview = normalizeAdminStreakAdjustmentResult({
    success: true,
    data: {
      changed: true,
      before: { current: 4, longest: 6, lastCompletedDate: '2026-12-04' },
      after: { current: 7, longest: 7, lastCompletedDate: '2026-12-05' },
      badgesWouldBeGranted: [{ id: 'bdg-7', name: 'Chuỗi 7 ngày' }],
      replayed: false,
    },
  });
  assert.equal(streakPreview.changed, true);
  assert.deepEqual(streakPreview.badgesWouldBeGranted, [{ id: 'bdg-7', name: 'Chuỗi 7 ngày' }]);
  assert.deepEqual(streakPreview.badgesGranted, []);
});

test('normalizeChronicConditionItem maps only DB fields without fabricated UI defaults', () => {
  const item = normalizeChronicConditionItem({
    id: 'cond-1',
    code: 'HYPERTENSION',
    name: 'Tăng huyết áp',
    description: 'Hạn chế muối natri trong khẩu phần hằng ngày',
    userCount: 42,
    active: true,
    version: 3,
    hasMenuRules: true,
    menuRuleEffect: 'Giới hạn Natri < 1500mg',
  });

  assert.deepEqual(item, {
    id: 'cond-1',
    code: 'HYPERTENSION',
    name: 'Tăng huyết áp',
    description: 'Hạn chế muối natri trong khẩu phần hằng ngày',
    affectedUsers: 42,
    active: true,
    version: 3,
  });

  const rawRecord = item as unknown as Record<string, unknown>;
  for (const forbiddenKey of [
    'badgeText',
    'badgeTone',
    'secondaryBadge',
    'highlightText',
    'highlightIcon',
    'highlightTone',
    'sodiumLimitMg',
  ]) {
    assert.equal(forbiddenKey in rawRecord, false, `Unexpected fabricated field ${forbiddenKey}`);
  }

  const minimal = normalizeChronicConditionItem({
    id: 'cond-2',
    code: 'GOUT',
    name: 'Gout',
    active: false,
  });
  assert.equal(minimal.description, '');
  assert.equal(minimal.affectedUsers, 0);
  assert.equal(minimal.active, false);
  assert.equal(minimal.version, undefined);
});

test('normalizePushCampaignItem maps AdminNotificationCampaignResponse accurately without fabricated fields', () => {
  const listItem = normalizePushCampaignItem({
    id: 'cmp-1',
    clientRequestId: 'req-1',
    templateId: 'tpl-1',
    name: 'Nhắc bữa tối',
    status: 'PARTIAL_FAILED',
    audienceFilter: {
      scope: 'SEGMENT',
      platforms: ['IOS'],
      appVersions: ['2.6.0'],
      goals: ['LOSE_WEIGHT'],
    },
    variables: { offer: '30%' },
    titleVi: 'Ghi nhận bữa tối',
    bodyVi: 'Đừng quên chụp ảnh món ăn',
    deepLink: 'app://ai-camera',
    estimatedUsers: 120,
    targetedUsers: 118,
    deliveredInApp: 115,
    pushDispatched: 90,
    suppressedCount: 3,
    duplicateCount: 0,
    failedCount: 2,
    livePushedCount: null,
    liveReadCount: null,
    liveDeletedCount: null,
    replayed: false,
    version: 3,
    createdAt: '2026-12-08T10:00:00Z',
    updatedAt: '2026-12-08T10:05:00Z',
  });

  assert.equal(listItem.status, 'PARTIAL_FAILED');
  assert.equal(listItem.audienceFilter.scope, 'SEGMENT');
  assert.deepEqual(listItem.audienceFilter.platforms, ['IOS']);
  assert.deepEqual(listItem.audienceFilter.goals, ['LOSE_WEIGHT']);
  assert.deepEqual(listItem.variables, { offer: '30%' });
  assert.equal(listItem.livePushedCount, null);
  assert.equal(listItem.liveReadCount, null);
  assert.equal(listItem.version, 3);
  assert.equal('audienceLabel' in (listItem as unknown as Record<string, unknown>), false);

  const detailItem = normalizePushCampaignItem({
    id: 'cmp-2',
    name: 'Hoàn tất',
    status: 'COMPLETED',
    audienceFilter: {},
    titleVi: 'Tiêu đề',
    bodyVi: 'Nội dung',
    livePushedCount: 80,
    liveReadCount: 42,
    liveDeletedCount: 4,
    version: 1,
  });
  assert.equal(detailItem.audienceFilter.scope, 'ALL');
  assert.equal(detailItem.livePushedCount, 80);
  assert.equal(detailItem.liveReadCount, 42);
  assert.equal(detailItem.liveDeletedCount, 4);
});

test('normalizeAdminNotificationTemplate, audience options, and estimate parse backend payloads', () => {
  const tpl = normalizeAdminNotificationTemplate({
    id: 'tpl-1',
    code: 'DINNER_AI',
    name: 'Nhắc bữa tối',
    titleVi: 'Xin chào {{displayName}}',
    bodyVi: 'Ghi nhật ký cùng Kallo',
    active: true,
    version: 2,
    createdAt: '2026-12-08T08:00:00Z',
    updatedAt: '2026-12-08T09:00:00Z',
  });
  assert.equal(tpl.code, 'DINNER_AI');
  assert.equal(tpl.version, 2);
  assert.equal(tpl.active, true);

  const opts = normalizeNotificationAudienceOptions({
    success: true,
    data: {
      platforms: ['ANDROID', 'IOS'],
      appVersions: ['2.5.0', '2.6.0'],
      goals: ['LOSE_WEIGHT', 'MAINTAIN_WEIGHT', 'GAIN_WEIGHT'],
      broadcastEnabled: true,
      largeAudienceConfirmationThreshold: 500,
    },
  });
  assert.equal(opts.broadcastEnabled, true);
  assert.equal(opts.largeAudienceConfirmationThreshold, 500);
  assert.deepEqual(opts.appVersions, ['2.5.0', '2.6.0']);

  const estimate = normalizeNotificationAudienceEstimate({
    success: true,
    data: {
      estimatedUsers: 650,
      estimatedPushDevices: 820,
      requiresConfirmation: true,
      byPlatform: { ANDROID: 500, IOS: 320 },
      byGoal: { LOSE_WEIGHT: 400 },
    },
  });
  assert.equal(estimate.estimatedUsers, 650);
  assert.equal(estimate.requiresConfirmation, true);
  assert.equal(estimate.byPlatform.IOS, 320);
  assert.equal(estimate.byGoal.GAIN_WEIGHT, 0);
});

test('normalizeNotificationItem and normalizeNotificationPage map NotificationPageResponse', () => {
  const page = normalizeNotificationPage({
    success: true,
    data: {
      items: [
        {
          id: 'notif-1',
          type: 'FOOD_SUBMISSION_APPROVED',
          title: 'Món ăn mới cần kiểm tra',
          body: 'Người dùng vừa gửi Phở gà',
          data: { submissionId: 'sub-1' },
          read: false,
          createdAt: '2026-12-08T11:30:00Z',
        },
      ],
      nextCursor: 'Y3Vyc29yLTE',
      unreadCount: 3,
    },
  });

  assert.equal(page.unreadCount, 3);
  assert.equal(page.nextCursor, 'Y3Vyc29yLTE');
  assert.equal(page.items.length, 1);
  assert.equal(page.items[0].message, 'Người dùng vừa gửi Phở gà');
  assert.equal(page.items[0].category, 'moderation');
  assert.equal(page.items[0].targetRoute, 'food-review');

  const fallback = normalizeNotificationItem({ id: 'n2', type: 'UNKNOWN', title: 'Hi', body: 'Test' });
  assert.equal(fallback.type, 'SYSTEM');
  assert.equal(fallback.category, 'system');
});

test('normalizeKalloUser maps backend fields without fabricating mock defaults', () => {
  const fullUser = normalizeKalloUser({
    id: 'usr-100',
    displayName: 'Nguyễn Minh An',
    email: 'minhan@example.com',
    emailVerified: true,
    googleLinked: true,
    role: 'ADMIN',
    status: 'DISABLED',
    createdAt: '2026-12-01T08:30:00Z',
    lastLoginAt: '2026-12-08T14:15:00Z',
    profile: {
      goalType: 'LOSE_WEIGHT',
      tdee: 1850,
    },
    allTimePoints: 420,
    sessions: [
      {
        sessionId: 'ses-1',
        deviceName: 'iPhone 16 Pro',
        platform: 'iOS 19',
        ipAddress: '203.0.113.10',
        lastUsedAt: '2026-12-08T14:15:00Z',
        isCurrent: true,
      },
    ],
  });

  assert.equal(fullUser.id, 'usr-100');
  assert.equal(fullUser.name, 'Nguyễn Minh An');
  assert.equal(fullUser.provider, 'google');
  assert.equal(fullUser.verified, true);
  assert.equal(fullUser.role, 'ADMIN');
  assert.equal(fullUser.status, 'locked');
  assert.equal(fullUser.goal, 'LOSE_WEIGHT');
  assert.equal(fullUser.tdee, 1850);
  assert.equal(fullUser.kPoints, 420);
  assert.equal(fullUser.createdAt, '2026-12-01');
  assert.equal(fullUser.lastLogin, '2026-12-08');
  assert.equal(fullUser.sessions.length, 1);
  assert.equal(fullUser.sessions[0].device, 'iPhone 16 Pro');
  assert.equal(fullUser.sessions[0].icon, 'smartphone');
  assert.equal(fullUser.sessions[0].current, true);

  // Verify no fabricated defaults when optional fields are absent
  const minimalUser = normalizeKalloUser({
    id: 'usr-101',
    email: 'bare@example.com',
    status: 'ACTIVE',
    role: 'USER',
    createdAt: '2026-12-02T10:00:00Z',
  });

  assert.equal(minimalUser.name, 'bare@example.com');
  assert.equal(minimalUser.provider, 'email');
  assert.equal(minimalUser.verified, false);
  assert.equal(minimalUser.status, 'active');
  assert.equal(minimalUser.createdAt, '2026-12-02');
  assert.equal(minimalUser.lastLogin, undefined);
  assert.equal(minimalUser.goal, undefined);
  assert.equal(minimalUser.tdee, undefined);
  assert.equal(minimalUser.kPoints, undefined);
  assert.deepEqual(minimalUser.sessions, []);
  assert.equal('avatarBg' in minimalUser, false);
  assert.equal('avatarText' in minimalUser, false);
  assert.equal('phone' in minimalUser, false);
  assert.equal('securityLevel' in minimalUser, false);
  assert.equal('twoFactorEnabled' in minimalUser, false);
  assert.equal('auditLogs' in minimalUser, false);
});

test('normalizeUserSession maps backend session DTOs without fake strings', () => {
  const session = normalizeUserSession({
    id: 'ses-99',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)',
    ipAddress: '10.0.0.5',
    createdAt: '2026-12-07T09:00:00Z',
    expiresAt: '2026-12-14T09:00:00Z',
  });

  assert.equal(session.id, 'ses-99');
  assert.equal(session.device, 'Mozilla/5.0 (Macintosh; Intel Mac OS X)');
  assert.equal(session.icon, 'laptop');
  assert.equal(session.os, undefined);
  assert.equal(session.location, undefined);
  assert.equal(session.ip, '10.0.0.5');
  assert.equal(session.createdAt, '2026-12-07T09:00:00Z');
  assert.equal(session.lastActive, undefined);
  assert.equal(session.expiresAt, '2026-12-14T09:00:00Z');
  assert.equal(session.current, false);

  const emptySession = normalizeUserSession({ id: 'ses-empty' });
  assert.equal(emptySession.device, '');
  assert.equal(emptySession.icon, 'devices');
  assert.equal(emptySession.location, undefined);
  assert.equal(emptySession.ip, undefined);
});

test('toBackendActivityCategory maps Vietnamese labels and backend enums cleanly', () => {
  assert.equal(toBackendActivityCategory('Đi bộ'), 'WALKING');
  assert.equal(toBackendActivityCategory('Chạy'), 'RUNNING');
  assert.equal(toBackendActivityCategory('Đạp xe'), 'CYCLING');
  assert.equal(toBackendActivityCategory('Bơi'), 'SWIMMING');
  assert.equal(toBackendActivityCategory('Gym'), 'GYM');
  assert.equal(toBackendActivityCategory('Thân và tâm'), 'MIND_BODY');
  assert.equal(toBackendActivityCategory('Thể thao'), 'SPORT');
  assert.equal(toBackendActivityCategory('CARDIO'), 'CARDIO');
  assert.equal(toBackendActivityCategory('all'), undefined);
  assert.equal(toBackendActivityCategory('ALL'), undefined);
  assert.equal(toBackendActivityCategory(''), undefined);
  assert.equal(toBackendActivityCategory(undefined), undefined);
});

test('extractSpringErrorMessage parses kallo-backend ApiResponseError nested error object and details', () => {
  assert.equal(
    extractSpringErrorMessage(
      {
        success: false,
        data: null,
        error: { code: 'UNSUPPORTED_IMAGE_TYPE', message: 'Only JPEG and PNG image formats are supported' },
      },
      400
    ),
    'Only JPEG and PNG image formats are supported'
  );
  assert.equal(
    extractSpringErrorMessage(
      {
        success: false,
        data: null,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: { imageUrl: 'must be HTTP(S)' },
        },
      },
      400
    ),
    'imageUrl: must be HTTP(S)'
  );
});

test('normalizeFoodItem, normalizeFoodSubmission, and normalizeActivityTypeItem preserve imageUrl and version', () => {
  const food = normalizeFoodItem({
    id: 'food-1',
    name: 'Phở bò',
    category: 'NOODLE',
    source: 'SYSTEM',
    nutritionMode: 'MANUAL',
    defaultServingName: '1 tô',
    defaultServingGrams: 500,
    caloriesPer100g: 90,
    proteinPer100g: 6.5,
    carbsPer100g: 11,
    fatPer100g: 2.1,
    sugarPer100g: 1.2,
    fiberPer100g: 0.8,
    suitableMealTypes: ['BREAKFAST', 'LUNCH'],
    referencePriceVnd: 55000,
    imageUrl: 'http://localhost:9000/kallo/foods/system/food-1/abc.jpg?X-Amz-Signature=xyz',
    isVerified: true,
    hidden: false,
    version: 4,
    ingredients: [
      { ingredientId: 'ing-1', ingredientName: 'Bánh phở', quantityGrams: 200, caloriesPer100g: 110 },
    ],
    updatedAt: '2026-12-09T10:00:00Z',
  });

  assert.equal(food.version, 4);
  assert.equal(food.sugarPer100g, 1.2);
  assert.equal(food.nutritionMode, 'MANUAL');
  assert.equal(food.isVerified, true);
  assert.deepEqual(food.meals, ['Sáng', 'Trưa']);
  assert.equal(food.image, 'http://localhost:9000/kallo/foods/system/food-1/abc.jpg?X-Amz-Signature=xyz');
  assert.equal(food.ingredients[0]?.name, 'Bánh phở');
  assert.equal(food.ingredients[0]?.grams, 200);

  const sub = normalizeFoodSubmission({
    id: 'sub-1',
    userId: 'u-1',
    userDisplayName: 'Minh',
    status: 'PENDING',
    snapshot: {
      name: 'Bún riêu',
      category: 'NOODLE',
      defaultServingName: '1 tô',
      defaultServingGrams: 450,
      caloriesPer100g: 105,
      proteinPer100g: 7,
      carbsPer100g: 12,
      fatPer100g: 3,
      imageUrl: 'foods/u-1/f-1/raw.jpg',
      resolvedImageUrl: 'http://localhost:9000/kallo/foods/u-1/f-1/raw.jpg?sig=1',
      ingredients: [{ name: 'Bún tươi' }, { name: 'Cua đồng' }],
    },
    createdAt: '2026-12-09T09:00:00Z',
  });

  assert.equal(sub.foodName, 'Bún riêu');
  assert.equal(sub.image, 'http://localhost:9000/kallo/foods/u-1/f-1/raw.jpg?sig=1');
  assert.deepEqual(sub.ingredients, ['Bún tươi', 'Cua đồng']);

  const act = normalizeActivityTypeItem({
    code: 'RUN_8KMH',
    nameVi: 'Chạy bộ 8 km/h',
    category: 'RUNNING',
    metLight: 6.0,
    metModerate: 8.3,
    metVigorous: 11.0,
    hasDistance: true,
    sortOrder: 2,
    active: true,
    imageUrl: 'http://localhost:9000/kallo/activities/system/run_8kmh/seed.jpg?sig=1',
    core: true,
    usageCount: 18,
    version: 3,
  });

  assert.equal(act.version, 3);
  assert.equal(act.core, true);
  assert.equal(act.usageCount, 18);
  assert.equal(act.gpsMode, 'gps');
  assert.equal(act.image, 'http://localhost:9000/kallo/activities/system/run_8kmh/seed.jpg?sig=1');
});

test('food and activity payload builders map enums, strip data/blob URLs, and preserve empty string clear signal', () => {
  assert.equal(toBackendFoodCategory('Món nước'), 'NOODLE');
  assert.equal(toBackendFoodCategory('SEAFOOD'), 'SEAFOOD');
  assert.deepEqual(toBackendMealTypes(['Sáng', 'Tối']), ['BREAKFAST', 'DINNER']);
  assert.deepEqual(fromBackendMealTypes(['BREAKFAST', 'SNACK']), ['Sáng', 'Bữa phụ']);

  const createFood = buildAdminFoodPayload({
    name: 'Phở gà',
    category: 'Món nước',
    portionLabel: '1 tô',
    portionGrams: 400,
    kcalPer100g: 95,
    proteinPer100g: 8,
    carbPer100g: 10,
    fatPer100g: 2.5,
    sugarPer100g: 1,
    fiberPer100g: 0.5,
    meals: ['Sáng'],
    image: 'data:image/png;base64,iVBORw0KGgo=',
    version: 2,
  });
  assert.equal(createFood.category, 'NOODLE');
  assert.deepEqual(createFood.suitableMealTypes, ['BREAKFAST']);
  assert.equal(createFood.imageUrl, null);
  assert.equal('version' in createFood, false);

  const clearFoodImage = buildAdminFoodPayload(
    { name: 'Phở gà', category: 'NOODLE', portionLabel: '1 tô', portionGrams: 400, version: 5 },
    { includeVersion: true, imageUrl: '' }
  );
  assert.equal(clearFoodImage.version, 5);
  assert.equal(clearFoodImage.imageUrl, '');

  const createAct = buildCreateActivityTypePayload({
    code: 'pilates_flow',
    name: 'Pilates',
    category: 'Thân và tâm',
    metLight: 0,
    metModerate: 3.55,
    metVigorous: 5.0,
    gpsMode: 'none',
    displayOrder: 15,
    image: 'blob:http://localhost:3000/123',
  });
  assert.equal(createAct.code, 'PILATES_FLOW');
  assert.equal(createAct.category, 'MIND_BODY');
  assert.equal(createAct.metLight, null);
  assert.equal(createAct.metModerate, 3.6);
  assert.equal(createAct.hasDistance, false);
  assert.equal(createAct.imageUrl, null);

  const updateAct = buildUpdateActivityTypePayload(
    {
      name: 'Chạy bộ',
      category: 'Chạy',
      metLight: 6,
      metModerate: 8.3,
      metVigorous: 11,
      gpsMode: 'gps',
      displayOrder: 2,
    },
    { version: 7, imageUrl: 'https://cdn.example.com/run.png' }
  );
  assert.equal(updateAct.version, 7);
  assert.equal(updateAct.imageUrl, 'https://cdn.example.com/run.png');

  const clearAct = buildUpdateActivityTypePayload(
    { name: 'Chạy bộ', category: 'Chạy', metModerate: 8.3, gpsMode: 'gps', displayOrder: 2 },
    { version: 8, imageUrl: '' }
  );
  assert.equal(clearAct.imageUrl, '');
});

test('normalizeIngredientItem and buildIngredientPayload map real backend fields without mock defaults', () => {
  const full = normalizeIngredientItem({
    id: 'ing-1',
    code: 'FISH',
    name: 'Cá các loại',
    caloriesPer100g: 206,
    proteinPer100g: 22,
    carbsPer100g: 0,
    fatPer100g: 12,
    fiberPer100g: 0,
    sodiumPer100g: 61,
    isAllergen: true,
    active: true,
    usageCount: 14,
    version: 3,
  });

  assert.deepEqual(full, {
    id: 'ing-1',
    code: 'FISH',
    name: 'Cá các loại',
    kcal: 206,
    protein: 22,
    carb: 0,
    fat: 12,
    fiber: 0,
    sodium: 61,
    isAllergen: true,
    active: true,
    usedInDishes: 14,
    version: 3,
  });

  const fullRecord = full as unknown as Record<string, unknown>;
  for (const forbiddenKey of ['group', 'unit', 'allergens']) {
    assert.equal(forbiddenKey in fullRecord, false, `Unexpected mock field ${forbiddenKey}`);
  }

  const minimal = normalizeIngredientItem({
    id: 'ing-2',
    code: 'FISH',
    name: 'Cá các loại',
  });
  assert.equal(minimal.code, 'FISH');
  assert.equal(minimal.name, 'Cá các loại');
  assert.equal(minimal.kcal, 0);
  assert.equal(minimal.isAllergen, false);
  assert.equal(minimal.active, true);
  assert.equal(minimal.usedInDishes, 0);
  assert.equal(minimal.version, undefined);
  assert.equal('group' in (minimal as unknown as Record<string, unknown>), false);
  assert.equal('unit' in (minimal as unknown as Record<string, unknown>), false);

  const createPayload = buildIngredientPayload({
    code: '  salmon_fillet ',
    name: '  Cá hồi Na Uy  ',
    kcal: 208,
    protein: 20,
    carb: 0,
    fat: 13,
    fiber: 0,
    sodium: 59,
    isAllergen: true,
    active: true,
    version: 2,
  });
  assert.deepEqual(createPayload, {
    code: 'SALMON_FILLET',
    name: 'Cá hồi Na Uy',
    caloriesPer100g: 208,
    proteinPer100g: 20,
    carbsPer100g: 0,
    fatPer100g: 13,
    fiberPer100g: 0,
    sodiumPer100g: 59,
    isAllergen: true,
    active: true,
  });
  assert.equal('version' in createPayload, false);

  const updatePayload = buildIngredientPayload(
    {
      code: 'FISH',
      name: 'Cá các loại',
      kcal: 206,
      protein: 22,
      carb: 0,
      fat: 12,
      fiber: 0,
      sodium: 61,
      isAllergen: true,
      active: false,
      version: 5,
    },
    { includeVersion: true }
  );
  assert.equal(updatePayload.version, 5);
  assert.equal(updatePayload.active, false);
});
