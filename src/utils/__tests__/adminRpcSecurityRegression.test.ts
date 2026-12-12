/// <reference types="node" />
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

describe('admin RPC security regression', () => {
  it('removes the anonymous legacy role mutation RPC', () => {
    const migration = read(
      'supabase/migrations/20261212000000_close_legacy_admin_rpc_escalation.sql',
    );
    expect(migration).toContain(
      'DROP FUNCTION IF EXISTS public.set_user_admin_role(uuid, text, boolean, text)',
    );
    expect(migration).toContain(
      'REVOKE ALL ON FUNCTION public.set_profile_role(uuid, text, text) FROM PUBLIC, anon',
    );
  });

  it('requires an authenticated admin for user lists and metrics', () => {
    const migration = read(
      'supabase/migrations/20261212000000_close_legacy_admin_rpc_escalation.sql',
    );
    expect(migration.match(/auth\.uid\(\) IS NULL OR NOT public\.is_admin\(\)/g)).toHaveLength(2);
    expect(migration).toContain(
      'REVOKE ALL ON FUNCTION public.get_admin_all_users() FROM PUBLIC, anon',
    );
    expect(migration).toContain(
      'REVOKE ALL ON FUNCTION public.get_admin_database_metrics() FROM PUBLIC, anon',
    );
  });

  it('never mutates profiles.role directly from the browser', () => {
    const adminClient = read('src/utils/admin.ts');
    expect(adminClient).toContain("supabase.rpc('set_profile_role'");
    expect(adminClient).not.toContain("supabase.rpc('set_user_admin_role'");
    expect(adminClient).not.toMatch(/from\('profiles'\)\.update\(\{\s*role:/);
  });

  it('does not call the admin user-list RPC with an anonymous key', () => {
    const dashboard = read('src/pages/AdminDashboardPage.tsx');
    expect(dashboard).not.toContain('/rest/v1/rpc/get_admin_all_users');
  });
});
