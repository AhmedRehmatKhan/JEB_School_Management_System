import { attendanceMarkSchema, dateStringSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { getSectionRoster, saveAttendance } from '@/lib/data/attendance';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'attendance.student.read');

    const url = new URL(request.url);
    const sectionId = url.searchParams.get('sectionId');
    if (!sectionId) {
      return apiOk(null, { status: 200 });
    }

    const date = url.searchParams.get('date') ?? new Date().toISOString().slice(0, 10);
    dateStringSchema.parse(date);

    const roster = await getSectionRoster(sectionId, date, {
      userId: caller.userId,
      roles: caller.roles,
    });

    return apiOk(roster);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'attendance.student.record');
    const body = attendanceMarkSchema.parse(await request.json());

    const result = await saveAttendance(body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'attendance.marked',
      entityType: 'student_attendance',
      entityId: body.sectionId,
      after: {
        section_id: body.sectionId,
        date: body.date,
        saved: result.saved,
        created: result.created,
        updated: result.updated,
      },
    });

    return apiOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
