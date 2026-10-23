import { studentUpdateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import {
  getStudentOrThrow,
  assertCanReadStudent,
  listEnrollments,
  updateStudent,
  type Viewer,
} from '@/lib/data/students';
import { getStudentAttendanceHistory } from '@/lib/data/attendance';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'students.read');
    const { id } = await params;

    const viewer: Viewer = { userId: caller.userId, roles: caller.roles };
    const student = await assertCanReadStudent(viewer, id);

    const [enrollments, attendance] = await Promise.all([
      listEnrollments(id),
      getStudentAttendanceHistory(id, student.schoolId),
    ]);

    return apiOk({ student, enrollments, attendance });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'students.update');
    const { id } = await params;
    const body = studentUpdateSchema.parse(await request.json());

    const before = await getStudentOrThrow(id);
    const updated = await updateStudent(id, body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'student.updated',
      entityType: 'students',
      entityId: id,
      before: {
        full_name: before.fullName,
        status: before.status,
        guardian_name: before.guardianName,
        guardian_phone: before.guardianPhone,
      },
      after: {
        full_name: updated.fullName,
        status: updated.status,
        guardian_name: updated.guardianName,
        guardian_phone: updated.guardianPhone,
      },
    });

    return apiOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
