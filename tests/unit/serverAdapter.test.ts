import { describe, it, expect, vi, afterEach } from 'vitest';
import { ServerAdapter } from '../../src/core/ServerAdapter.js';
import type { ColumnDef, ServerResponse } from '../../src/types.js';

function stubFetch() {
  const fetchMock = vi.fn(async () =>
    new Response(JSON.stringify({ data: [], total: 0 }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function requestOnce(adapter: ServerAdapter): Promise<ServerResponse> {
  return new Promise(resolve => adapter.requestImmediate({ start: 0, limit: 10 }, resolve));
}

describe('ServerAdapter: headers', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('merges a static headers object', async () => {
    const fetchMock = stubFetch();
    const adapter = new ServerAdapter({ url: '/api', headers: { 'X-Static': 'a' } });
    await requestOnce(adapter);

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>)['X-Static']).toBe('a');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('calls a headers function on every request (fresh CSRF token)', async () => {
    const fetchMock = stubFetch();
    let token = 'first';
    const headers = vi.fn(() => ({ 'X-CSRF-Token': token }));
    const adapter = new ServerAdapter({ url: '/api', headers });

    await requestOnce(adapter);
    token = 'second';
    await requestOnce(adapter);

    expect(headers).toHaveBeenCalledTimes(2);
    const h1 = (fetchMock.mock.calls[0][1] as RequestInit).headers as Record<string, string>;
    const h2 = (fetchMock.mock.calls[1][1] as RequestInit).headers as Record<string, string>;
    expect(h1['X-CSRF-Token']).toBe('first');
    expect(h2['X-CSRF-Token']).toBe('second');
  });

  it('awaits an async headers function', async () => {
    const fetchMock = stubFetch();
    const adapter = new ServerAdapter({
      url: '/api',
      headers: async () => ({ Authorization: 'Bearer t' }),
    });
    await requestOnce(adapter);

    const h = (fetchMock.mock.calls[0][1] as RequestInit).headers as Record<string, string>;
    expect(h['Authorization']).toBe('Bearer t');
  });
});

describe('ServerAdapter.buildParams', () => {
  it('passes array values of an `in` filter through unchanged', () => {
    const col = { id: 'customer', index: 'customer' } as ColumnDef;
    const params = ServerAdapter.buildParams({
      start: 0,
      limit: 50,
      filters: [{ column: col, value: ['ACME', 'Globex'], sign: 'in' }],
    });
    expect(params.filters).toEqual([{ index: 'customer', value: ['ACME', 'Globex'], sign: 'in' }]);
  });
});
