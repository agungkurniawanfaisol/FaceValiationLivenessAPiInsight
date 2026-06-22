import { describe, expect, it } from 'vitest';
import { getApiPublicBaseUrl } from './apiDocs';

describe('apiDocs', () => {
  it('returns configured public API URL without trailing slash', () => {
    expect(getApiPublicBaseUrl()).toBe('http://localhost:8000');
  });
});
