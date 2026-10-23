import { applicantUpdateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { updateApplicant } from '@/lib/data/recruitment';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'recruitment.evaluate');
    const { id } = await params;
    const body = applicantUpdateSchema.parse(await request.json());

    await updateApplicant(id, body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'job_applicant.updated',
      entityType: 'job_applicants',
      entityId: id,
      after: {
        stage: body.stage,
        rating: body.rating === '' || body.rating === undefined ? null : body.rating,
      },
    });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
