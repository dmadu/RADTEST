import assert from 'node:assert/strict';
import request from 'supertest';
import sinon from 'sinon';

import * as jwks from '../../lib/jwks';
import { liftApp, lowerApp } from '../support/lift-app';
import { signTestToken, getLocalJwks } from '../support/test-tokens';
import { TEST_ENV } from '../support/env-fixtures';

type HttpApp = Parameters<typeof request>[0];

interface AuthConfig {
  roleRequirements: Record<string, string[]>;
}

interface SailsLike {
  hooks: { http: { app: HttpApp } };
  config: { custom: { auth: AuthConfig } };
}

const CLAIMS = {
  oid: '11111111-2222-3333-4444-555555555555',
  name: 'Ada Lovelace',
  preferred_username: 'ada.lovelace@uts.edu.au',
  roles: ['RAD.User'],
};

describe('GET /api/dashboard', function () {
  this.timeout(20000);

  let sailsApp: SailsLike;
  let app: HttpApp;
  let sandbox: sinon.SinonSandbox;

  before(async function () {
    sandbox = sinon.createSandbox();
    sandbox.stub(jwks, 'getJwks').returns(getLocalJwks() as ReturnType<typeof jwks.getJwks>);
    sailsApp = (await liftApp()) as unknown as SailsLike;
    app = sailsApp.hooks.http.app;
  });

  after(async function () {
    await lowerApp();
    sandbox.restore();
  });

  describe('200', function () {
    it('returns DashboardData built from token claims', async function () {
      const token = await signTestToken(CLAIMS);
      const res = await request(app)
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      assert.equal(res.body.user.oid, CLAIMS.oid);
      assert.equal(res.body.user.name, CLAIMS.name);
      assert.equal(res.body.user.email, CLAIMS.preferred_username);
      assert.ok(Array.isArray(res.body.user.roles));
      assert.ok(res.body.user.roles.includes('RAD.User'));
      assert.equal(res.body.welcomeName, CLAIMS.name);
    });

    it('falls back to email for welcomeName when name is empty', async function () {
      const token = await signTestToken({ ...CLAIMS, name: '' });
      const res = await request(app)
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      assert.equal(res.body.welcomeName, CLAIMS.preferred_username);
    });

    it('never exposes rawToken or extra claims and user has exactly oid, name, email, roles', async function () {
      const token = await signTestToken(CLAIMS);
      const res = await request(app)
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const serialized = JSON.stringify(res.body);
      assert.ok(!serialized.includes('rawToken'));
      assert.ok(!serialized.includes(token));
      assert.deepEqual(Object.keys(res.body).sort(), ['user', 'welcomeName']);
      assert.deepEqual(Object.keys(res.body.user).sort(), ['email', 'name', 'oid', 'roles']);
      assert.equal(res.body.user.tid, undefined);
    });

    it('accepts an Entra v1 token (sts.windows.net issuer) for the same tenant', async function () {
      const tenantId = TEST_ENV.ENTRA_TENANT_ID;
      const token = await signTestToken(CLAIMS, { issuer: `https://sts.windows.net/${tenantId}/` });
      const res = await request(app)
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      assert.equal(res.body.user.oid, CLAIMS.oid);
    });

    it('does not send a Set-Cookie header', async function () {
      const token = await signTestToken(CLAIMS);
      const res = await request(app)
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      assert.equal(res.headers['set-cookie'], undefined);
    });
  });

  describe('401', function () {
    it('returns unauthorized with no Authorization header', async function () {
      const res = await request(app).get('/api/dashboard').expect(401);
      assert.equal(res.body.error.code, 'unauthorized');
    });

    it('returns unauthorized with a garbage token', async function () {
      const res = await request(app)
        .get('/api/dashboard')
        .set('Authorization', 'Bearer not-a-real-token')
        .expect(401);
      assert.equal(res.body.error.code, 'unauthorized');
    });

    it('returns unauthorized for a v1 token issued by another tenant', async function () {
      const token = await signTestToken(CLAIMS, {
        issuer: 'https://sts.windows.net/99999999-9999-9999-9999-999999999999/',
      });
      const res = await request(app)
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
      assert.equal(res.body.error.code, 'unauthorized');
    });

    it('returns unauthorized for a token with another audience', async function () {
      const token = await signTestToken(CLAIMS, { audience: 'https://graph.microsoft.com' });
      const res = await request(app)
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
      assert.equal(res.body.error.code, 'unauthorized');
    });

    it('returns unauthorized with a tampered signature', async function () {
      const token = await signTestToken(CLAIMS);
      const parts = token.split('.');
      const sig = parts[2] ?? '';
      // Flip a character in the middle: the final base64url character of an
      // RS256 signature only carries padding bits, so changing it may not
      // change the decoded signature at all.
      const mid = Math.floor(sig.length / 2);
      const tamperedSig = sig.slice(0, mid) + (sig[mid] === 'A' ? 'B' : 'A') + sig.slice(mid + 1);
      const tampered = `${parts[0]}.${parts[1]}.${tamperedSig}`;

      const res = await request(app)
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${tampered}`)
        .expect(401);
      assert.equal(res.body.error.code, 'unauthorized');
    });
  });

  describe('403', function () {
    let originalRequirements: Record<string, string[]>;

    beforeEach(function () {
      originalRequirements = sailsApp.config.custom.auth.roleRequirements;
      sailsApp.config.custom.auth.roleRequirements = {
        ...originalRequirements,
        'dashboard/get': ['RAD.DashboardViewer'],
      };
    });

    afterEach(function () {
      sailsApp.config.custom.auth.roleRequirements = originalRequirements;
    });

    it('returns forbidden when the token lacks every required role', async function () {
      const token = await signTestToken(CLAIMS);
      const res = await request(app)
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
      assert.equal(res.body.error.code, 'forbidden');
    });

    it('returns 200 when the token holds the required role', async function () {
      const token = await signTestToken({ ...CLAIMS, roles: ['RAD.DashboardViewer'] });
      const res = await request(app)
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      assert.equal(res.body.user.oid, CLAIMS.oid);
    });
  });
});
