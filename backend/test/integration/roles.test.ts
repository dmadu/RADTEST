import assert from 'node:assert/strict';
import request from 'supertest';
import sinon from 'sinon';
import * as jwks from '../../lib/jwks';
import { liftApp, lowerApp } from '../support/lift-app';
import { getLocalJwks, signTestToken } from '../support/test-tokens';
import type { RoleRequirements } from '../../types/sails';

const ROUTE = '/api/test-only/role-protected';
const ACTION = 'test-only/role-protected';

interface TestExits {
  success: (body: { ok: boolean }) => unknown;
}

describe('hasRequiredRole policy (integration)', function () {
  this.timeout(30000);

  let original: RoleRequirements;
  let stub: sinon.SinonStub;

  async function token(claims: Record<string, unknown>): Promise<string> {
    const { tenantId, apiAudiences } = sails.config.custom.entra;
    return signTestToken({ oid: 'oid-123', name: 'Test User', ...claims }, {
      tenantId,
      audience: apiAudiences[0],
    });
  }

  before(async () => {
    stub = sinon.stub(jwks, 'getJwks').returns(await getLocalJwks());
    await liftApp({
      routes: { [`GET ${ROUTE}`]: { action: ACTION } },
      controllers: {
        moduleDefinitions: {
          [ACTION]: {
            friendlyName: 'Test-only protected action',
            inputs: {},
            exits: { success: {} },
            fn: async function (_inputs: Record<string, never>, exits: TestExits) {
              return exits.success({ ok: true });
            },
          },
        },
      },
    });
  });

  after(async () => {
    stub.restore();
    await lowerApp();
  });

  beforeEach(() => {
    original = sails.config.custom.auth.roleRequirements;
  });

  afterEach(() => {
    sails.config.custom.auth.roleRequirements = original;
  });

  it('returns 403 when a valid token lacks the required role', async () => {
    sails.config.custom.auth.roleRequirements = { [ACTION]: ['RAD.Admin'] };
    const jwt = await token({ roles: ['RAD.Reader'], groups: ['g-other'] });
    const res = await request(sails.hooks.http.app).get(ROUTE).set('Authorization', `Bearer ${jwt}`);
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'forbidden');
    assert.equal(typeof res.body.error.message, 'string');
    const text = JSON.stringify(res.body);
    assert.ok(!text.includes('stack'));
    assert.ok(!text.includes(jwt));
  });

  it('passes with a required role from the roles claim', async () => {
    sails.config.custom.auth.roleRequirements = { [ACTION]: ['RAD.Admin', 'RAD.Editor'] };
    const jwt = await token({ roles: ['RAD.Editor'] });
    const res = await request(sails.hooks.http.app).get(ROUTE).set('Authorization', `Bearer ${jwt}`);
    assert.equal(res.status, 200);
  });

  it('passes with a required group object ID from the groups claim', async () => {
    sails.config.custom.auth.roleRequirements = { [ACTION]: ['group-oid-1'] };
    const jwt = await token({ groups: ['group-oid-1'] });
    const res = await request(sails.hooks.http.app).get(ROUTE).set('Authorization', `Bearer ${jwt}`);
    assert.equal(res.status, 200);
  });

  it('passes when the action has no requirement', async () => {
    sails.config.custom.auth.roleRequirements = {};
    const jwt = await token({});
    const res = await request(sails.hooks.http.app).get(ROUTE).set('Authorization', `Bearer ${jwt}`);
    assert.equal(res.status, 200);
  });

  it('passes when the requirement list is empty', async () => {
    sails.config.custom.auth.roleRequirements = { [ACTION]: [] };
    const jwt = await token({});
    const res = await request(sails.hooks.http.app).get(ROUTE).set('Authorization', `Bearer ${jwt}`);
    assert.equal(res.status, 200);
  });

  it('returns 401 (not 403) without a token', async () => {
    sails.config.custom.auth.roleRequirements = { [ACTION]: ['RAD.Admin'] };
    const res = await request(sails.hooks.http.app).get(ROUTE);
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, 'unauthorized');
  });
});
