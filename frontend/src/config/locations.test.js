import { describe, expect, it } from 'vitest';
import { getDefaultLocationId, getLocationLabel } from '../config/locations';
import { resolveLocationForApi } from '../components/LocationPicker';

describe('locations config', () => {
  it('has a default location', () => {
    expect(getDefaultLocationId()).toBeTruthy();
    expect(getLocationLabel(getDefaultLocationId())).toContain('Building');
  });

  it('resolves API label from id', () => {
    const id = getDefaultLocationId();
    expect(resolveLocationForApi(id)).toBe(getLocationLabel(id));
  });
});
