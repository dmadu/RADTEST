import { strict as assert } from 'assert';
import request from 'supertest';
import { getBaseUrl, getSails } from '../support/lift-app';

const requests: Array<{ method: 'get' | 'post'; url: string }> = [
  { method: 'get', url: '/api/health' },
  { method: 'get', url: '/user' },
  { method: 'get', url: '/user/find' },
  { method: 'post', url: '/user/create' },
];

describe('stateless runtime', () => {
  for (const r of requests) {
    it(`${r.method.toUpperCase()} ${r.url} sets no cookie`, async () => {
      const res = await request(getBaseUrl())[r.method](r.url);
      assert.equal(res.headers['set-cookie'], undefined);
      assert.ok(!JSON.stringify(res.headers).includes('sails.sid'));
    });
  }

  it('lifted without orm or session hooks', () => {
    const app = getSails();
    assert.equal(app.hooks.orm, undefined);
    assert.equal(app.hooks.session, undefined);
  });

  it('has no datastore or model adapter config', () => {
    const { datastores, models } = getSails().config;
    for (const ds of Object.values(datastores ?? {})) {
      assert.equal(ds.adapter, undefined);
    }
    assert.equal(models?.adapter, undefined);
  });
});
