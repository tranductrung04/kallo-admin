import { ApiError } from '../api/client';
import { TranslationKey } from './i18n';

export type TranslateFn = (key: TranslationKey, params?: Record<string, string | number>) => string;

const TECHNICAL_PATTERNS: RegExp[] = [
  /^HTTP \d{3}$/i,
  /^NETWORK_ERROR$/i,
  /^Failed to fetch$/i,
  /^NetworkError/i,
  /^Load failed$/i,
  /^Internal Server Error$/i,
  /^Bad Gateway$/i,
  /^Service Unavailable$/i,
  /^Gateway Timeout$/i,
  /^Unauthorized$/i,
  /^Forbidden$/i,
  /^Not Found$/i,
  /^Bad Request$/i,
  /^Conflict$/i,
  /^Unprocessable Entity$/i,
  /^Too Many Requests$/i,
  /^Payload Too Large$/i,
  /^Payload is too large$/i,
  /^No message available$/i,
  /^No static resource\b/i,
  /^Bad credentials$/i,
  /^Full authentication is required/i,
  /^Access Denied$/i,
];

export function isGenericTechnicalError(message: string | undefined | null): boolean {
  const trimmed = (message ?? '').trim();
  if (!trimmed) return true;
  if (/^<!doctype\b/i.test(trimmed) || /^<html\b/i.test(trimmed)) return true;
  return TECHNICAL_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function formatDisplayError(
  err: unknown,
  t: TranslateFn,
  options: { isLogin?: boolean } = {}
): string {
  if (err instanceof ApiError) {
    const rawMsg = err.message?.trim() ?? '';
    const hasCustomMessage = !isGenericTechnicalError(rawMsg);

    if (err.status === 0 || rawMsg === 'NETWORK_ERROR') {
      return t('err.network');
    }

    if (err.status === 401) {
      if (options.isLogin) {
        return hasCustomMessage ? rawMsg : t('err.loginUnauthorized');
      }
      return hasCustomMessage ? rawMsg : t('err.sessionExpired');
    }

    if (err.status === 403) {
      return hasCustomMessage ? rawMsg : t('err.forbidden');
    }

    if (err.status === 423) {
      return hasCustomMessage ? rawMsg : t('err.locked');
    }

    if (err.status === 404) {
      return hasCustomMessage ? rawMsg : t('err.notFound');
    }

    if (err.status === 400 || err.status === 422) {
      return hasCustomMessage ? rawMsg : t('err.validation');
    }

    if (err.status === 409) {
      return hasCustomMessage ? rawMsg : t('err.conflict');
    }

    if (err.status === 429) {
      return hasCustomMessage ? rawMsg : t('err.tooManyRequests');
    }

    if (err.status === 413) {
      return hasCustomMessage ? rawMsg : t('err.payloadTooLarge');
    }

    if (err.status === 502 || err.status === 503 || err.status === 504) {
      return hasCustomMessage ? rawMsg : t('err.serviceUnavailable');
    }

    if (err.status >= 500) {
      return hasCustomMessage ? rawMsg : t('err.server');
    }

    if (hasCustomMessage) {
      return rawMsg;
    }

    return options.isLogin ? t('login.errGeneric') : t('err.unknown');
  }

  if (err instanceof Error) {
    const msg = err.message?.trim() ?? '';
    if (!isGenericTechnicalError(msg)) {
      return msg;
    }
    if (/fetch|network/i.test(msg)) {
      return t('err.network');
    }
  }

  return options.isLogin ? t('login.errGeneric') : t('err.unknown');
}
