#!/usr/bin/env node
/**
 * Creates the first admin account using the Supabase service role key.
 * Usage:
 *   node scripts/bootstrap-admin.mjs <username> <full-name> <password>
 * Requires .env.local (or env vars):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 */
import { createClient } from '@supabase/supabase-js';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const SYNTHETIC_EMAIL_DOMAIN = 'jeb.internal';

function loadEnv() {
  for (const file of ['.env.local', '.env', 'apps/web/.env.local', 'apps/web/.env']) {
    const path = resolve(process.cwd(), file);
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!match) continue;
      const [, key, rawValue] = match;
      if (process.env[key] !== undefined) continue;
      process.env[key] = rawValue.replace(/^["']|["']$/g, '');
    }
  }
}

loadEnv();

const [, , usernameArg, fullNameArg, passwordArg] = process.argv;
const username = usernameArg?.toLowerCase().trim();
const fullName = fullNameArg?.trim();
const password = passwordArg;

if (!username || !fullName || !password) {
  console.error('Usage: node scripts/bootstrap-admin.mjs <username> "<full name>" <password>');
  process.exit(1);
}
if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username)) {
  console.error(
    'Invalid username: 3-30 chars, lowercase letters, numbers, dots, underscores, hyphens.'
  );
  process.exit(1);
}
if (password.length < 10) {
  console.error('Password must be at least 10 characters.');
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error(
    'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY/SUPABASE_SERVICE_ROLE_KEY in environment.'
  );
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const email = `${username}@${SYNTHETIC_EMAIL_DOMAIN}`;

const { data: school, error: schoolError } = await supabase
  .from('schools')
  .select('id')
  .eq('code', 'JEB')
  .single();
if (schoolError || !school) {
  console.error(
    'School not found. Run the seed SQL first (npm run db:seed).',
    schoolError?.message ?? ''
  );
  process.exit(1);
}

const { data: campus } = await supabase
  .from('campuses')
  .select('id')
  .eq('school_id', school.id)
  .eq('code', 'MAIN')
  .maybeSingle();

const { data: created, error: createError } = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  app_metadata: { role: 'admin', school_id: school.id },
});
if (createError || !created.user) {
  console.error('Failed to create auth user:', createError?.message);
  process.exit(1);
}

const { error: profileError } = await supabase.from('profiles').insert({
  id: created.user.id,
  school_id: school.id,
  campus_id: campus?.id ?? null,
  username,
  full_name: fullName,
  status: 'active',
  must_change_password: true,
});
if (profileError) {
  console.error('Failed to create profile:', profileError.message);
  process.exit(1);
}

const { error: roleError } = await supabase.from('user_roles').insert({
  user_id: created.user.id,
  role: 'admin',
});
if (roleError) {
  console.error('Failed to assign admin role:', roleError.message);
  process.exit(1);
}

console.log(`Admin created: ${username} (${email}). Password change required on first login.`);
