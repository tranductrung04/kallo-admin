import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildApiUrl,
  extractSpringErrorMessage,
  normalizeAuthResult,
  normalizeEntityResult,
  normalizeListResult,
  normalizePagedResult,
  unwrapSpringPayload,
} from './springAdapter';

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
