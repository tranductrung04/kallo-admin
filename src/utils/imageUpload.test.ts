import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidHttpImageUrl,
  MAX_IMAGE_BYTES,
  sanitizeExternalImageUrlForJson,
  validateImageFile,
} from './imageUpload';

test('validateImageFile accepts valid JPEG and PNG files up to 2MB', () => {
  assert.equal(validateImageFile({ name: 'pho.jpg', type: 'image/jpeg', size: 1024 }), null);
  assert.equal(validateImageFile({ name: 'pho.jpeg', type: 'image/jpg', size: MAX_IMAGE_BYTES }), null);
  assert.equal(validateImageFile({ name: 'run.PNG', type: 'IMAGE/PNG', size: 512000 }), null);
});

test('validateImageFile falls back to file extension when MIME type is empty', () => {
  assert.equal(validateImageFile({ name: 'dish.jpg', type: '', size: 2048 }), null);
  assert.equal(validateImageFile({ name: 'dish.jpeg', type: '', size: 2048 }), null);
  assert.equal(validateImageFile({ name: 'dish.png', type: '', size: 2048 }), null);
  assert.equal(validateImageFile({ name: 'dish.webp', type: '', size: 2048 }), 'unsupported_type');
});

test('validateImageFile rejects empty, oversized, and unsupported image types', () => {
  assert.equal(validateImageFile({ name: 'empty.jpg', type: 'image/jpeg', size: 0 }), 'empty');
  assert.equal(
    validateImageFile({ name: 'huge.png', type: 'image/png', size: MAX_IMAGE_BYTES + 1 }),
    'too_large'
  );
  assert.equal(validateImageFile({ name: 'photo.webp', type: 'image/webp', size: 1024 }), 'unsupported_type');
  assert.equal(validateImageFile({ name: 'anim.gif', type: 'image/gif', size: 1024 }), 'unsupported_type');
  assert.equal(validateImageFile({ name: 'vector.svg', type: 'image/svg+xml', size: 1024 }), 'unsupported_type');
});

test('isValidHttpImageUrl allows empty or HTTP/HTTPS URLs and rejects data/blob/relative URLs', () => {
  assert.equal(isValidHttpImageUrl(''), true);
  assert.equal(isValidHttpImageUrl('   '), true);
  assert.equal(isValidHttpImageUrl('https://cdn.example.com/foods/pho.jpg?x=1'), true);
  assert.equal(isValidHttpImageUrl('http://localhost:9000/kallo/activities/system/run/seed.jpg'), true);

  assert.equal(isValidHttpImageUrl('data:image/png;base64,iVBORw0KGgo='), false);
  assert.equal(isValidHttpImageUrl('blob:http://localhost:3000/1234-5678'), false);
  assert.equal(isValidHttpImageUrl('javascript:alert(1)'), false);
  assert.equal(isValidHttpImageUrl('/assets/food.jpg'), false);
  assert.equal(isValidHttpImageUrl('not a url'), false);
});

test('sanitizeExternalImageUrlForJson returns trimmed HTTP(S) URL or null', () => {
  assert.equal(sanitizeExternalImageUrlForJson(null), null);
  assert.equal(sanitizeExternalImageUrlForJson(undefined), null);
  assert.equal(sanitizeExternalImageUrlForJson('   '), null);
  assert.equal(sanitizeExternalImageUrlForJson('data:image/jpeg;base64,/9j/4AAQ'), null);
  assert.equal(sanitizeExternalImageUrlForJson('blob:http://localhost:3000/abc'), null);
  assert.equal(
    sanitizeExternalImageUrlForJson('  https://cdn.example.com/dish.png  '),
    'https://cdn.example.com/dish.png'
  );
});
