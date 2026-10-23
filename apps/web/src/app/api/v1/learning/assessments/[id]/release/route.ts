import { z } from 'zod';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { setAssessmentResultsReleased } from '@/lib/data/learning';

export const dynamic = 'force-dynamic';

const releaseSchema = z.object({ released: z.boolean() });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'results.release');
    const { id } = await params;
    const { released } = releaseSchema.parse(await request.json());

    await setAssessmentResultsReleased(id, released, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: released ? 'assessment.results_released' : 'assessment.results_unreleased',
      entityType: 'assessments',
      entityId: id,
    });

    return apiOk({ id, released });
  } catch (error) {
    return handleApiError(error);
  }
}
