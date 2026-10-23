#!/usr/bin/env node
/**
 * Ensures a dedicated e2e admin account exists and syncs credentials into
 * apps/web/.env.local (E2E_ADMIN_USERNAME / E2E_ADMIN_PASSWORD).
 *
 * Safe to re-run: it resets the password and profile state if the account
 * already exists. The generated password is only written to the gitignored
 * .env.local file, never to the console.
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local.
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';

function loadEnvFile(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
}

for (const file of ['.env.local', '../.env.local']) {
  loadEnvFile(resolve(process.cwd(), file));
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local');
  process.exit(1);
}

const USERNAME = 'e2e.admin';
const EMAIL = `${USERNAME}@jeb.internal`;
const password = `E2e!${randomBytes(12).toString('base64url')}`;

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: school, error: schoolError } = await admin
  .from('schools')
  .select('id')
  .eq('code', 'JEB')
  .single();
if (schoolError || !school) {
  throw new Error('Seed data missing: school JEB not found.');
}

const { data: list, error: listError } = await admin.auth.admin.listUsers({
  page: 1,
  perPage: 1000,
});
if (listError) throw listError;

let user = list.users.find((candidate) => candidate.email === EMAIL);
if (user) {
  const { error } = await admin.auth.admin.updateUserById(user.id, {
    password,
    ban_duration: 'none',
    app_metadata: { role: 'admin' },
  });
  if (error) throw error;
  console.log(`Reset password for existing ${USERNAME}.`);
} else {
  const { data, error } = await admin.auth.admin.createUser({
    email: EMAIL,
    password,
    email_confirm: true,
    app_metadata: { role: 'admin' },
  });
  if (error) throw error;
  user = data.user;
  console.log(`Created ${USERNAME}.`);
}

const { error: profileError } = await admin.from('profiles').upsert({
  id: user.id,
  school_id: school.id,
  username: USERNAME,
  full_name: 'E2E Admin',
  status: 'active',
  must_change_password: false,
});
if (profileError) throw profileError;

const { data: existingRole } = await admin
  .from('user_roles')
  .select('id')
  .eq('user_id', user.id)
  .eq('role', 'admin')
  .maybeSingle();
if (!existingRole) {
  const { error: roleError } = await admin
    .from('user_roles')
    .insert({ user_id: user.id, role: 'admin' });
  if (roleError) throw roleError;
}

const envPath = resolve(process.cwd(), '.env.local');
let env = existsSync(envPath) ? readFileSync(envPath, 'utf8') : '';

function setLine(content, key, value) {
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  const line = `${key}=${value}`;
  if (pattern.test(content)) return content.replace(pattern, line);
  return `${content.replace(/\s*$/, '')}${content ? '\n' : ''}${line}\n`;
}

env = setLine(env, 'E2E_ADMIN_USERNAME', USERNAME);
env = setLine(env, 'E2E_ADMIN_PASSWORD', password);
writeFileSync(envPath, env);

console.log('Synced E2E_ADMIN_USERNAME / E2E_ADMIN_PASSWORD in apps/web/.env.local.');
