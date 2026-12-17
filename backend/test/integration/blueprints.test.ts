import { strict as assert } from 'assert';
import request from 'supertest';
import { getBaseUrl } from '../support/lift-app';

const cases: Array<{ method: 'get' | 'post'; url: string }> = [
  { method: 'get', url: '/user' },
  { method: 'get', url: '/user/find' },
  { method: 'post', url: '/user/create' },
];

describe('blueprint-style URLs', () => {
  for (const c of cases) {
    it(`${c.method.toUpperCase()} ${c.url} returns 404 JSON`, async () => {
      const res = await request(getBaseUrl())[c.method](c.url);
      assert.equal(res.status, 404);
      assert.match(String(res.headers['content-type']), /application\/json/);
      assert.equal(res.body.error.code, 'not_found');
      assert.equal(typeof res.body.error.message, 'string');
      assert.equal(res.body.error.stack, undefined);
      assert.equal(res.body.stack, undefined);
    });
  }
});
