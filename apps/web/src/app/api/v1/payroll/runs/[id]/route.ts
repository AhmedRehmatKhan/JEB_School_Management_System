import { requirePermission } from '@/lib/api/auth';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { getPayrollRunDetail } from '@/lib/data/payroll';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'payroll.read');
    const { id } = await params;
    const run = await getPayrollRunDetail(id, { userId: caller.userId, roles: caller.roles });
    return apiOk(run);
  } catch (error) {
    return handleApiError(error);
  }
}
