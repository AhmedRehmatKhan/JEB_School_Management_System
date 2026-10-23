import { enrollmentStatusUpdateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { updateEnrollmentStatus } from '@/lib/data/students';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; enrollmentId: string }> }
) {
  try {
    const caller = await requirePermission(request, 'students.update');
    const { id, enrollmentId } = await params;
    const body = enrollmentStatusUpdateSchema.parse(await request.json());

    const enrollment = await updateEnrollmentStatus(id, enrollmentId, body.status, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'enrollment.updated',
      entityType: 'student_enrollments',
      entityId: enrollment.id,
      after: {
        student_id: id,
        status: enrollment.status,
        exited_on: enrollment.exitedOn,
      },
    });

    return apiOk(enrollment);
  } catch (error) {
    return handleApiError(error);
  }
}
