// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { request } from '../../lib/api';

describe('operational api transport — AbortSignal propagation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('passes AbortSignal through request() into fetch init', async () => {
    const controller = new AbortController();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      expect(init?.signal).toBe(controller.signal);
      throw new DOMException('Aborted', 'AbortError');
    });
    await expect(request('/admin/dashboard/operational', { signal: controller.signal })).rejects.toThrow();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    fetchSpy.mockRestore();
  });
});