import 'server-only';

import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { requireServiceKey, SUPABASE_URL } from '@/lib/env';

export function createAdminClient() {
  if (!SUPABASE_URL) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL.');
  }

  return createSupabaseClient(SUPABASE_URL, requireServiceKey(), {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}
