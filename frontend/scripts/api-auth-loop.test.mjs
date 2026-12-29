import assert from 'node:assert/strict';
import test from 'node:test';
import api from '../src/lib/api.ts';

test('API 401, 403 and transport failures reject without changing the signed-in route', async () => {
  const previousWindow = globalThis.window;
  globalThis.window = {location:{href:'/dashboard/conflicts'}};
  try {
    for (const status of [401,403,500]) {
      await assert.rejects(
        api.get('/conflicts', {adapter: async () => {
          throw Object.assign(new Error('Request failed'), {response:{status}});
        }}),
        err => err.response.status === status
      );
      assert.equal(globalThis.window.location.href, '/dashboard/conflicts');
    }
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});