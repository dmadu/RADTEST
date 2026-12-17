import assert from 'node:assert/strict';
import { hasAnyRequiredRole, normaliseRoles } from '../../lib/roles';

describe('lib/roles', () => {
  describe('normaliseRoles', () => {
    it('returns roles only', () => {
      assert.deepEqual(normaliseRoles({ roles: ['Admin', 'Reader'] }), ['Admin', 'Reader']);
    });

    it('returns groups only', () => {
      assert.deepEqual(normaliseRoles({ groups: ['g-1', 'g-2'] }), ['g-1', 'g-2']);
    });

    it('unions roles and groups without duplicates', () => {
      assert.deepEqual(normaliseRoles({ roles: ['Admin', 'g-1', 'Admin'], groups: ['g-1', ' g-2 '] }), [
        'Admin',
        'g-1',
        'g-2',
      ]);
    });

    it('handles missing claims', () => {
      assert.deepEqual(normaliseRoles({}), []);
      assert.deepEqual(normaliseRoles(undefined), []);
      assert.deepEqual(normaliseRoles(null), []);
    });

    it('ignores non-array claims', () => {
      assert.deepEqual(normaliseRoles({ roles: 'Admin', groups: { id: 'g-1' } }), []);
    });

    it('ignores non-string and blank entries', () => {
      assert.deepEqual(normaliseRoles({ roles: ['Admin', 1, null, '', '  '], groups: [true, 'g-1'] }), [
        'Admin',
        'g-1',
      ]);
    });
  });

  describe('hasAnyRequiredRole', () => {
    it('passes with one match among several required roles', () => {
      assert.equal(hasAnyRequiredRole(['Reader'], ['Admin', ' Reader ', 'Editor']), true);
    });

    it('fails with no match', () => {
      assert.equal(hasAnyRequiredRole(['Reader'], ['Admin']), false);
    });

    it('passes with undefined requirement', () => {
      assert.equal(hasAnyRequiredRole(['Reader'], undefined), true);
    });

    it('passes with empty requirement list', () => {
      assert.equal(hasAnyRequiredRole([], []), true);
    });

    it('fails with empty user roles when a role is required', () => {
      assert.equal(hasAnyRequiredRole([], ['Admin']), false);
      assert.equal(hasAnyRequiredRole(undefined, ['Admin']), false);
    });
  });
});
