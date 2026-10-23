import { jobPostingCreateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { createJobPosting, listJobPostings } from '@/lib/data/recruitment';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'recruitment.read');
    const rows = await listJobPostings({ userId: caller.userId, roles: caller.roles });
    return apiOk({ rows });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'recruitment.manage');
    const body = jobPostingCreateSchema.parse(await request.json());

    const created = await createJobPosting(body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'job_posting.created',
      entityType: 'job_postings',
      entityId: created.id,
      after: {
        title: body.title,
        department: body.department || null,
        employment_type: body.employmentType,
        positions: body.positions,
        closes_on: body.closesOn || null,
      },
    });

    return apiOk(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
