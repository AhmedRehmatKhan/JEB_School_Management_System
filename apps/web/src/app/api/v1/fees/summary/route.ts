import { requirePermission } from '@/lib/api/auth';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { getFeesSummary } from '@/lib/data/fees';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'fees.read');
    const summary = await getFeesSummary({ userId: caller.userId, roles: caller.roles });
    return apiOk(summary);
  } catch (error) {
    return handleApiError(error);
  }
}
