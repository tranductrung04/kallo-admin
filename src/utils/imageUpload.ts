export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const ACCEPTED_IMAGE_INPUT = 'image/jpeg,image/png,.jpg,.jpeg,.png';

export type ImageFileValidationError = 'empty' | 'unsupported_type' | 'too_large';

export const IMAGE_VALIDATION_ERROR_KEYS: Record<
  ImageFileValidationError,
  { title: 'image.errEmptyTitle' | 'image.errTypeTitle' | 'image.errSizeTitle'; desc: 'image.errEmptyDesc' | 'image.errTypeDesc' | 'image.errSizeDesc' }
> = {
  empty: { title: 'image.errEmptyTitle', desc: 'image.errEmptyDesc' },
  unsupported_type: { title: 'image.errTypeTitle', desc: 'image.errTypeDesc' },
  too_large: { title: 'image.errSizeTitle', desc: 'image.errSizeDesc' },
};

const SUPPORTED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const SUPPORTED_EXTENSIONS = ['.jpg', '.jpeg', '.png'];

/**
 * Validates a selected image file against backend constraints (non-empty, <= 2MB, JPEG or PNG).
 */
export function validateImageFile(
  file: Pick<File, 'size' | 'type' | 'name'>
): ImageFileValidationError | null {
  if (!file || file.size <= 0) {
    return 'empty';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'too_large';
  }

  const normalizedType = (file.type ?? '').trim().toLowerCase();
  if (normalizedType) {
    return SUPPORTED_MIME_TYPES.has(normalizedType) ? null : 'unsupported_type';
  }

  const normalizedName = (file.name ?? '').trim().toLowerCase();
  const hasSupportedExt = SUPPORTED_EXTENSIONS.some((ext) => normalizedName.endsWith(ext));
  return hasSupportedExt ? null : 'unsupported_type';
}

/**
 * Validates that an image URL string is either empty/blank or an HTTP/HTTPS URL with a non-empty host.
 * Rejects `data:`, `blob:`, `javascript:`, relative paths, and malformed URLs.
 */
export function isValidHttpImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol !== 'http:' && protocol !== 'https:') {
      return false;
    }
    return Boolean(parsed.hostname && parsed.hostname.trim());
  } catch {
    return false;
  }
}

/**
 * Returns a trimmed HTTP/HTTPS URL for JSON request payloads, or null when empty or non-HTTP(S)
 * (such as `data:` or `blob:` URLs, which the backend rejects with 400 VALIDATION_ERROR).
 */
export function sanitizeExternalImageUrlForJson(value?: string | null): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  return isValidHttpImageUrl(trimmed) ? trimmed : null;
}
