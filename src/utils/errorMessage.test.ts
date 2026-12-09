import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '../api/client';
import { formatDisplayError, isGenericTechnicalError } from './errorMessage';
import { translate } from './i18n';

const tVi = (key: Parameters<typeof translate>[1], params?: Record<string, string | number>) =>
  translate('vi', key, params);

test('isGenericTechnicalError identifies raw HTTP, fetch, and Spring technical phrases', () => {
  assert.equal(isGenericTechnicalError('HTTP 500'), true);
  assert.equal(isGenericTechnicalError('Internal Server Error'), true);
  assert.equal(isGenericTechnicalError('Bad credentials'), true);
  assert.equal(isGenericTechnicalError('No static resource api/auth/login.'), true);
  assert.equal(isGenericTechnicalError('<!DOCTYPE html><html></html>'), true);
  assert.equal(isGenericTechnicalError('Tài khoản đang bị tạm khóa.'), false);
});

test('formatDisplayError maps network and gateway errors to clear user-facing Vietnamese text without tech jargon', () => {
  const netMsg = formatDisplayError(new ApiError(0, 'NETWORK_ERROR'), tVi);
  assert.equal(netMsg.includes('VITE_API'), false);
  assert.equal(netMsg.includes('CORS'), false);
  assert.equal(netMsg.includes('Spring Boot'), false);
  assert.equal(netMsg, tVi('err.network'));

  assert.equal(formatDisplayError(new ApiError(502, 'Bad Gateway'), tVi), tVi('err.serviceUnavailable'));
  assert.equal(formatDisplayError(new ApiError(500, 'Internal Server Error'), tVi), tVi('err.server'));
});

test('formatDisplayError maps 401 appropriately for login vs authenticated session and preserves custom messages', () => {
  assert.equal(
    formatDisplayError(new ApiError(401, 'Unauthorized'), tVi, { isLogin: true }),
    tVi('err.loginUnauthorized')
  );
  assert.equal(
    formatDisplayError(new ApiError(401, 'Bad credentials'), tVi, { isLogin: true }),
    tVi('err.loginUnauthorized')
  );
  assert.equal(
    formatDisplayError(new ApiError(401, 'Mật khẩu không đúng.'), tVi, { isLogin: true }),
    'Mật khẩu không đúng.'
  );
  assert.equal(
    formatDisplayError(new ApiError(401, 'Unauthorized'), tVi, { isLogin: false }),
    tVi('err.sessionExpired')
  );
});

test('formatDisplayError maps 403, 404, 409, 413, 422, 423, 429 cleanly', () => {
  assert.equal(formatDisplayError(new ApiError(403, 'Forbidden'), tVi), tVi('err.forbidden'));
  assert.equal(formatDisplayError(new ApiError(423, 'HTTP 423'), tVi), tVi('err.locked'));
  assert.equal(formatDisplayError(new ApiError(404, 'Not Found'), tVi), tVi('err.notFound'));
  assert.equal(formatDisplayError(new ApiError(409, 'Conflict'), tVi), tVi('err.conflict'));
  assert.equal(formatDisplayError(new ApiError(413, 'Payload is too large'), tVi), tVi('err.payloadTooLarge'));
  assert.equal(formatDisplayError(new ApiError(422, 'HTTP 422'), tVi), tVi('err.validation'));
  assert.equal(formatDisplayError(new ApiError(429, 'Too Many Requests'), tVi), tVi('err.tooManyRequests'));
});
