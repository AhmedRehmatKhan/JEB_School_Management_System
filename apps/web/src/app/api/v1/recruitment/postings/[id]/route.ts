import { jobPostingUpdateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { getJobPostingDetail, updateJobPosting } from '@/lib/data/recruitment';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'recruitment.read');
    const { id } = await params;
    const posting = await getJobPostingDetail(id, {
      userId: caller.userId,
      roles: caller.roles,
    });
    return apiOk(posting);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'recruitment.manage');
    const { id } = await params;
    const body = jobPostingUpdateSchema.parse(await request.json());

    await updateJobPosting(id, body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'job_posting.updated',
      entityType: 'job_postings',
      entityId: id,
      after: {
        title: body.title,
        employment_type: body.employmentType,
        positions: body.positions,
        closes_on: body.closesOn || null,
        status: body.status,
      },
    });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
