import { paginationSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { listAuditLogs } from '@/lib/data/audit';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requirePermission(request, 'audit.read');

    const url = new URL(request.url);
    const params = paginationSchema.parse({
      page: url.searchParams.get('page') ?? undefined,
      limit: url.searchParams.get('limit') ?? undefined,
    });

    const result = await listAuditLogs({ page: params.page, limit: params.limit });
    return apiOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
