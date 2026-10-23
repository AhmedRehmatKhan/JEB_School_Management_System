import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALL_PERMISSIONS,
  PERMISSIONS,
  ROLE_PERMISSIONS,
  getPermissionsForRole,
  hasPermission,
} from './index';
import { USER_ROLES } from '../constants';

const seedSql = readFileSync(resolve(process.cwd(), '../../supabase/seed/seed.sql'), 'utf8');

function extractSeedPermissions(): string[] {
  const block =
    seedSql.match(/INSERT INTO permissions[\s\S]*?ON CONFLICT \(code\) DO UPDATE/)?.[0] ?? '';
  const codes: string[] = [];
  for (const match of block.matchAll(/\(\s*'([^']+)',\s*'[^']*',\s*'[^']*'\s*\)/g)) {
    codes.push(match[1]);
  }
  return codes;
}

function extractSeedRolePermissions(role: string): string[] {
  const blocks = [
    ...seedSql.matchAll(/INSERT INTO role_permissions[\s\S]*?ON CONFLICT DO NOTHING;/g),
  ].map((match) => match[0]);
  const codes = new Set<string>();
  for (const block of blocks) {
    for (const match of block.matchAll(/\(\s*'([a-z]+)',\s*'([a-z_]+(?:\.[a-z_]+)+)'\s*\)/g)) {
      if (match[1] === role) codes.add(match[2]);
    }
  }
  return [...codes];
}

describe('permissions catalog', () => {
  it('every role permission exists in the catalog', () => {
    for (const role of USER_ROLES) {
      for (const permission of ROLE_PERMISSIONS[role]) {
        expect(ALL_PERMISSIONS, `${role} → ${permission} missing from catalog`).toContain(
          permission
        );
      }
    }
  });

  it('admin has every permission', () => {
    expect(getPermissionsForRole('admin').length).toBe(ALL_PERMISSIONS.length);
  });

  it('has no duplicate permission codes', () => {
    expect(new Set(ALL_PERMISSIONS).size).toBe(ALL_PERMISSIONS.length);
  });

  it('every permission has a description and category', () => {
    for (const [code, meta] of Object.entries(PERMISSIONS)) {
      expect(meta.description.length, code).toBeGreaterThan(0);
      expect(meta.category.length, code).toBeGreaterThan(0);
    }
  });
});

describe('hasPermission', () => {
  it('grants appropriated access by role', () => {
    expect(hasPermission('admin', 'users.create')).toBe(true);
    expect(hasPermission('accountant', 'payments.verify')).toBe(true);
    expect(hasPermission('teacher', 'attendance.student.record')).toBe(true);
    expect(hasPermission('student', 'assessments.take')).toBe(true);
  });

  it('denies permission outside the role', () => {
    expect(hasPermission('student', 'users.create')).toBe(false);
    expect(hasPermission('teacher', 'payments.verify')).toBe(false);
    expect(hasPermission('accountant', 'assessments.grade')).toBe(false);
  });
});

describe('seed SQL mirrors the permission matrix', () => {
  it('permissions catalog matches PERMISSIONS', () => {
    expect(extractSeedPermissions().sort()).toEqual([...ALL_PERMISSIONS].sort());
  });

  for (const role of ['accountant', 'teacher', 'student'] as const) {
    it(`role_permissions for ${role} match the matrix`, () => {
      expect(extractSeedRolePermissions(role).sort()).toEqual(
        [...getPermissionsForRole(role)].sort()
      );
    });
  }

  it('admin is granted every permission via SELECT', () => {
    expect(seedSql).toMatch(
      /INSERT INTO role_permissions[\s\S]*SELECT 'admin', code FROM permissions/
    );
  });
});
