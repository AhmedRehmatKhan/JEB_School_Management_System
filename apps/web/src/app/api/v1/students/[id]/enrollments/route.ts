import { enrollmentCreateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { createEnrollment } from '@/lib/data/students';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'students.update');
    const { id } = await params;
    const body = enrollmentCreateSchema.parse(await request.json());

    const enrollment = await createEnrollment(id, body, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'enrollment.created',
      entityType: 'student_enrollments',
      entityId: enrollment.id,
      after: {
        student_id: id,
        academic_year: enrollment.academicYearName,
        class: enrollment.className,
        section: enrollment.sectionName,
        roll_number: enrollment.rollNumber,
      },
    });

    return apiOk(enrollment, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
