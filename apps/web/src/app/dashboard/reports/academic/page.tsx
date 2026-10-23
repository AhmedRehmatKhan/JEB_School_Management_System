import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can } from '@/lib/auth/session';
import { getAcademicReport } from '@/lib/data/reports';
import { listAssessmentSections } from '@/lib/data/learning';
import { getSchoolIdForUser, listSubjects } from '@/lib/data/reference';
import { Badge, Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';

export const metadata: Metadata = {
  title: 'Academic report',
};

export default async function AcademicReportPage({
  searchParams,
}: {
  searchParams: Promise<{ sectionId?: string; subjectId?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;
  if (!can(user, 'reports.academic')) redirect('/dashboard/reports');

  const params = await searchParams;
  const sectionId = params.sectionId ?? '';
  const subjectId = params.subjectId ?? '';

  const viewer = { userId: user.id, roles: user.roles };
  const schoolId = await getSchoolIdForUser(user.id);
  const [rows, sectionInfo, subjects] = await Promise.all([
    getAcademicReport(viewer, {
      sectionId: sectionId || undefined,
      subjectId: subjectId || undefined,
    }),
    listAssessmentSections(viewer),
    listSubjects(schoolId),
  ]);

  const selectClass =
    'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Insights"
        title="Academic report"
        description={`Recorded marks as a percentage of total marks, grouped by subject.${user.roles.includes('teacher') && !user.roles.includes('admin') ? ' Scoped to your sections.' : ''}`}
        back={{ href: '/dashboard/reports', label: 'Back to reports' }}
      />

      <Card className="p-4">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-52">
            <Label htmlFor="sectionId">Section</Label>
            <select
              id="sectionId"
              name="sectionId"
              defaultValue={sectionId}
              className={selectClass}
            >
              <option value="">All sections</option>
              {sectionInfo.sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.className} {section.name}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full sm:w-52">
            <Label htmlFor="subjectId">Subject</Label>
            <select
              id="subjectId"
              name="subjectId"
              defaultValue={subjectId}
              className={selectClass}
            >
              <option value="">All subjects</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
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
                <th className="px-4 py-3 font-semibold">Subject</th>
                <th className="px-4 py-3 text-right font-semibold">Results</th>
                <th className="px-4 py-3 text-right font-semibold">Average</th>
                <th className="px-4 py-3 text-right font-semibold">Highest</th>
                <th className="px-4 py-3 text-right font-semibold">Lowest</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    No graded results for this selection.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row.subjectId}
                    className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                  >
                    <td className="px-4 py-3 font-medium text-slate-900">{row.subjectName}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{row.resultsCount}</td>
                    <td className="px-4 py-3 text-right">
                      <Badge
                        tone={
                          row.avgPercent >= 75 ? 'green' : row.avgPercent >= 50 ? 'amber' : 'red'
                        }
                      >
                        {row.avgPercent}%
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">{row.highestPercent}%</td>
                    <td className="px-4 py-3 text-right text-slate-600">{row.lowestPercent}%</td>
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
