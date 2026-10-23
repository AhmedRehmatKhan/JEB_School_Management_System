import { APP_NAME, ORG_NAME } from '@jeb/shared/constants';
import { apiOk } from '@/lib/api/respond';

export const dynamic = 'force-dynamic';

export async function GET() {
  let db: 'ok' | 'unavailable' | 'not_configured' = 'not_configured';

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (url && serviceKey) {
    try {
      const response = await fetch(`${url}/rest/v1/`, {
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
        cache: 'no-store',
      });
      db = response.ok ? 'ok' : 'unavailable';
    } catch {
      db = 'unavailable';
    }
  }

  return apiOk({
    service: APP_NAME,
    org: ORG_NAME,
    time: new Date().toISOString(),
    db,
  });
}
