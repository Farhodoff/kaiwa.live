# Admin RPC lockdown deployment verification — P0

## Current status

PR #251 contains source changes, migration `supabase/migrations/20261212000000_close_legacy_admin_rpc_escalation.sql`, and a read-only verification SQL file. GitHub Actions passing is **not evidence that the production Supabase schema has changed**.

## Production rollout

1. Create and verify a restorable Supabase DB backup. Confirm the app's production Supabase project and that earlier migrations (especially `20261108010000_role_only_admin_authorization.sql`) are already applied. Do not run old migrations again out of order.
2. Apply `20261212000000_close_legacy_admin_rpc_escalation.sql` to the correct production database via Supabase's migration flow or SQL Editor using an authorized database administrator. This DROP/recreate step should be reviewed against the live `get_admin_all_users` return schema and optional `user_subscriptions` table. The same migration also locks `get_admin_all_sessions`, revokes anonymous execute on audit logs, and replaces the world-readable `profiles` SELECT policy.
3. Run `supabase/security/verify_admin_rpc_lockdown.sql` in the same database. It must print PASS (raises an error otherwise). Inspect the SELECT/UPDATE policies result: a normal user may read only their own profile, and self-updates must not grant a profile role change. The 20261108 RLS guard uses `public.profile_role_is_unchanged(id, role)`.
4. Smoke test using **separate** tokens: unauthenticated/anon cannot access user-list, metrics, sessions, audit or role mutation RPCs, and cannot SELECT `profiles`; regular signed-in user cannot change their role or enumerate users; an actual admin can read admin dashboard; verified superadmin can call `set_profile_role`. Never publish real tokens or production personal data in GitHub issues.
5. Merge application code only after the live migration and least-privilege checks succeed. Deploying the frontend first is compatible, but it does **not** close the live database hole.

## Important

- Releasing PR source **without** applying the migration does not revoke the vulnerable function on the live database.
- The migration may need adaptation if the actual database schema differs. SQL verification is not a substitute for testing with real least-privileged accounts.
- If applying a migration fails, investigate the error instead of disabling RLS, granting anon privileges, or marking the PR as deployed.
- `set_profile_role` remains superadmin-only. Appointed admins can open the dashboard after this change, but they cannot grant or revoke roles.
