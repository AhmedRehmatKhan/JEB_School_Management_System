import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can } from '@/lib/auth/session';
import { getAttendanceReport } from '@/lib/data/reports';
import {
  getCurrentAcademicYear,
  getSchoolIdForUser,
  listClasses,
  listSectionsForYear,
} from '@/lib/data/reference';
import { Badge, Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Label } from '@/components/ui/input';

export const metadata: Metadata = {
  title: 'Attendance report',
};

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export default async function AttendanceReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; classId?: string; sectionId?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;
  if (!can(user, 'reports.attendance')) redirect('/dashboard/reports');

  const params = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const from =
    params.from && datePattern.test(params.from) ? params.from : `${today.slice(0, 8)}01`;
  const to = params.to && datePattern.test(params.to) ? params.to : today;
  const classId = params.classId ?? '';
  const sectionId = params.sectionId ?? '';

  const schoolId = await getSchoolIdForUser(user.id);
  const year = await getCurrentAcademicYear(schoolId);

  const [classes, sections, report] = await Promise.all([
    listClasses(schoolId),
    year
      ? listSectionsForYear(schoolId, year.id, { campusId: user.campus?.id ?? null })
      : Promise.resolve([]),
    getAttendanceReport(
      { userId: user.id, roles: user.roles },
      { from, to, classId: classId || undefined, sectionId: sectionId || undefined }
    ),
  ]);

  const visibleSections = classId
    ? sections.filter((section) => section.classId === classId)
    : sections;

  const selectClass =
    'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Insights"
        title="Attendance report"
        description={`Paper marks recorded between ${from} and ${to}. Rate counts present + late.`}
        back={{ href: '/dashboard/reports', label: 'Back to reports' }}
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Marks
          </p>
          <p className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            {report.totals.total}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Present
          </p>
          <p className="font-display text-2xl font-semibold tracking-tight text-brand-green-700">
            {report.totals.present}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Absent
          </p>
          <p className="font-display text-2xl font-semibold tracking-tight text-red-600">
            {report.totals.absent}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Rate
          </p>
          <p className="font-display text-2xl font-semibold tracking-tight text-royal-700">
            {report.totals.rate}%
          </p>
        </Card>
      </div>

      <Card className="p-4">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <div>
            <Label htmlFor="from">From</Label>
            <input id="from" name="from" type="date" defaultValue={from} className={selectClass} />
          </div>
          <div>
            <Label htmlFor="to">To</Label>
            <input id="to" name="to" type="date" defaultValue={to} className={selectClass} />
          </div>
          <div className="w-full sm:w-40">
            <Label htmlFor="classId">Class</Label>
            <select id="classId" name="classId" defaultValue={classId} className={selectClass}>
              <option value="">All classes</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full sm:w-44">
            <Label htmlFor="sectionId">Section</Label>
            <select
              id="sectionId"
              name="sectionId"
              defaultValue={sectionId}
              className={selectClass}
            >
              <option value="">All sections</option>
              {visibleSections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.className} {section.name}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" variant="secondary">
            Apply
          </Button>
        </form>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="table-scroll overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-3 font-semibold">Section</th>
                <th className="px-4 py-3 text-right font-semibold">Marks</th>
                <th className="px-4 py-3 text-right font-semibold">Present</th>
                <th className="px-4 py-3 text-right font-semibold">Absent</th>
                <th className="px-4 py-3 text-right font-semibold">Late</th>
                <th className="px-4 py-3 text-right font-semibold">Leave</th>
                <th className="px-4 py-3 text-right font-semibold">Rate</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No attendance recorded in this range.
                  </td>
                </tr>
              ) : (
                report.rows.map((row) => (
                  <tr
                    key={row.sectionId}
                    className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {row.className} — {row.sectionName}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">{row.total}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{row.present}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{row.absent}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{row.late}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{row.approvedLeave}</td>
                    <td className="px-4 py-3 text-right">
                      <Badge tone={row.rate >= 90 ? 'green' : row.rate >= 75 ? 'amber' : 'red'}>
                        {row.rate}%
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
