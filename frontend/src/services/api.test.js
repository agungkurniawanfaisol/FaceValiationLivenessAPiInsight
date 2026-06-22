import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchHealth, listEmployees, deleteEmployee } from '../services/api';

describe('api', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetchHealth returns parsed JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            status: 'ok',
            model_loaded: true,
            embedding_cache_count: 3,
          }),
      }),
    );

    const data = await fetchHealth();
    expect(data.status).toBe('ok');
    expect(data.model_loaded).toBe(true);
  });

  it('throws on error response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        statusText: 'Bad Request',
        json: () => Promise.resolve({ detail: 'Invalid image' }),
      }),
    );

    await expect(fetchHealth()).rejects.toThrow('Invalid image');
  });

  it('listEmployees fetches employee array', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve([
            { id: 1, employee_code: 'EMP001', name: 'Jane', has_face_embedding: true },
          ]),
      }),
    );

    const employees = await listEmployees();
    expect(employees).toHaveLength(1);
    expect(employees[0].employee_code).toBe('EMP001');
  });

  it('deleteEmployee sends DELETE and returns response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ id: 1, message: 'Employee deactivated' }),
      }),
    );

    const result = await deleteEmployee(1);
    expect(fetch).toHaveBeenCalledWith('/api/employees/1', { method: 'DELETE' });
    expect(result.message).toBe('Employee deactivated');
  });

  it('deleteEmployee throws on error response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        statusText: 'Not Found',
        json: () => Promise.resolve({ detail: 'Employee not found' }),
      }),
    );

    await expect(deleteEmployee(99)).rejects.toThrow('Employee not found');
  });
});
