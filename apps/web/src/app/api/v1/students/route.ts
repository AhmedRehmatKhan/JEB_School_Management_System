import { paginationSchema, studentCreateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { ApiError } from '@/lib/api/errors';
import { createStudent, listStudents, type Viewer } from '@/lib/data/students';
import { STUDENT_STATUSES } from '@jeb/shared/constants';
import type { StudentStatus } from '@jeb/shared/constants';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'students.read');

    const url = new URL(request.url);
    const params = paginationSchema.parse({
      page: url.searchParams.get('page') ?? undefined,
      limit: url.searchParams.get('limit') ?? undefined,
      search: url.searchParams.get('search') ?? undefined,
    });

    const statusParam = url.searchParams.get('status') ?? undefined;
    const status =
      statusParam && (STUDENT_STATUSES as readonly string[]).includes(statusParam)
        ? (statusParam as StudentStatus)
        : undefined;

    const viewer: Viewer = { userId: caller.userId, roles: caller.roles };

    const result = await listStudents({
      viewer,
      page: params.page,
      limit: params.limit,
      search: params.search,
      status,
      classId: url.searchParams.get('classId') ?? undefined,
      sectionId: url.searchParams.get('sectionId') ?? undefined,
    });

    return apiOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'students.create');
    const body = studentCreateSchema.parse(await request.json());

    if (body.account && !caller.permissions.has('users.create')) {
      throw new ApiError(
        403,
        'forbidden',
        'You need the users.create permission to create student logins.'
      );
    }

    const result = await createStudent(body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'student.created',
      entityType: 'students',
      entityId: result.studentId,
      after: {
        student_code: result.studentCode,
        admission_no: result.admissionNo,
        full_name: body.fullName,
        account_username: result.username,
      },
    });

    return apiOk(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
