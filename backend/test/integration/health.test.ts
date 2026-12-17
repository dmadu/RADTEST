import { strict as assert } from 'assert';
import request from 'supertest';
import { getBaseUrl } from '../support/lift-app';

describe('GET /api/health', () => {
  it('returns 200 with a JSON body', async () => {
    const res = await request(getBaseUrl()).get('/api/health');
    assert.equal(res.status, 200);
    assert.match(String(res.headers['content-type']), /application\/json/);
    assert.equal(typeof res.body, 'object');
  });
});
