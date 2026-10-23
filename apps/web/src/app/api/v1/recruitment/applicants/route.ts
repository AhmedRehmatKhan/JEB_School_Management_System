import { applicantCreateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { createApplicant } from '@/lib/data/recruitment';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'recruitment.manage');
    const body = applicantCreateSchema.parse(await request.json());

    const created = await createApplicant(body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'job_applicant.created',
      entityType: 'job_applicants',
      entityId: created.id,
      after: { posting_id: body.postingId, full_name: body.fullName },
    });

    return apiOk(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
