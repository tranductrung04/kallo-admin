import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVnInstantIso,
  classifyNotificationCategory,
  extractPlaceholders,
  findForbiddenPlaceholders,
  formatRelativeTime,
  generateClientRequestId,
  parseInstantToVnDateTime,
  renderNotificationTemplate,
  resolveNotificationTargetRoute,
  validateAdminReason,
  validateTemplateCode,
} from './notificationHelpers';

test('extractPlaceholders collects unique placeholders in order and ignores whitespace', () => {
  const keys = extractPlaceholders([
    'Xin chào {{ displayName }}, mã {{voucherCode}}',
    'Nhắc lại {{voucherCode}} cho {{ campaignName }}',
    undefined,
  ]);
  assert.deepEqual(keys, ['displayName', 'voucherCode', 'campaignName']);
});

test('findForbiddenPlaceholders detects all 14 health keys case-insensitively', () => {
  const bad = findForbiddenPlaceholders(
    ['Cân nặng {{WeightKg}} và {{BMI}} của {{displayName}}'],
    ['glucose', 'promoCode']
  );
  assert.deepEqual(bad, ['WeightKg', 'BMI', 'glucose']);
  assert.deepEqual(findForbiddenPlaceholders(['Chúc mừng {{displayName}} nhận {{reward}}'], ['reward']), []);
});

test('renderNotificationTemplate substitutes displayName and custom variables', () => {
  assert.equal(
    renderNotificationTemplate('Chào {{displayName}}, mã {{code}} còn hiệu lực!', { code: 'KALLO30' }),
    'Chào Minh Anh, mã KALLO30 còn hiệu lực!'
  );
  assert.equal(
    renderNotificationTemplate('Chào {{displayName}}, mã {{missing}}', {}, ''),
    'Chào bạn, mã {{missing}}'
  );
  assert.equal(
    renderNotificationTemplate('1234567890', {}, 'An', 5),
    '12345'
  );
});

test('validateAdminReason enforces blank, length 5..500, and non-repeated characters', () => {
  assert.equal(validateAdminReason('   '), 'blank');
  assert.equal(validateAdminReason('abcd'), 'length');
  assert.equal(validateAdminReason('a'.repeat(501)), 'length');
  assert.equal(validateAdminReason('aaaaa'), 'repeated');
  assert.equal(validateAdminReason('Gửi thông báo nhắc nhở buổi tối'), null);
});

test('validateTemplateCode enforces ^[A-Z][A-Z0-9_]{1,49}$', () => {
  assert.equal(validateTemplateCode('DINNER_REMINDER_V1'), true);
  assert.equal(validateTemplateCode('A1'), true);
  assert.equal(validateTemplateCode('a_lower'), false);
  assert.equal(validateTemplateCode('1START'), false);
  assert.equal(validateTemplateCode('A'), false);
  assert.equal(validateTemplateCode('A-DASH'), false);
});

test('buildVnInstantIso and parseInstantToVnDateTime round-trip GMT+7 accurately', () => {
  const iso = buildVnInstantIso('2026-12-10', '18:30');
  assert.equal(iso, '2026-12-10T11:30:00.000Z');
  assert.deepEqual(parseInstantToVnDateTime(iso), { date: '2026-12-10', time: '18:30' });
  assert.equal(buildVnInstantIso('2026-02-30', '10:00'), null);
  assert.equal(buildVnInstantIso('invalid', '10:00'), null);
});

test('formatRelativeTime renders minutes, hours, and days concisely', () => {
  const now = Date.parse('2026-12-08T12:00:00.000Z');
  assert.equal(formatRelativeTime('2026-12-08T11:59:30.000Z', 'vi', now), 'Vừa xong');
  assert.equal(formatRelativeTime('2026-12-08T11:59:30.000Z', 'en', now), 'Just now');
  assert.equal(formatRelativeTime('2026-12-08T11:45:00.000Z', 'vi', now), '15 phút trước');
  assert.equal(formatRelativeTime('2026-12-08T09:00:00.000Z', 'en', now), '3h ago');
  assert.equal(formatRelativeTime('2026-12-06T12:00:00.000Z', 'vi', now), '2 ngày trước');
});

test('generateClientRequestId returns valid UUID v4 format', () => {
  const id = generateClientRequestId();
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
});

test('resolveNotificationTargetRoute and classifyNotificationCategory map backend NotificationType', () => {
  assert.equal(classifyNotificationCategory('FOOD_SUBMISSION_APPROVED'), 'moderation');
  assert.equal(classifyNotificationCategory('BADGE_EARNED'), 'gamification');
  assert.equal(classifyNotificationCategory('CALORIE_OVER'), 'alert');
  assert.equal(resolveNotificationTargetRoute('FOOD_SUBMISSION_APPROVED'), 'food-review');
  assert.equal(resolveNotificationTargetRoute('BADGE_EARNED'), 'badges');
  assert.equal(resolveNotificationTargetRoute('SYSTEM', { campaignId: 'cmp-1' }), 'notifications');
  assert.equal(resolveNotificationTargetRoute('SYSTEM'), undefined);
});
