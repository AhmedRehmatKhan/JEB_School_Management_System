'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ASSESSMENT_TYPES } from '@jeb/shared/constants';
import { formatDate } from '@jeb/shared/utils';
import type { AssessmentListRow } from '@/lib/data/learning';
import type { SectionOption, SubjectOption } from '@/lib/data/reference';
import { ASSESSMENT_TYPE_LABELS, assessmentStatusInfo } from '@/lib/learning-labels';
import { Badge, Card } from '@/components/ui/card';
import { Label } from '@/components/ui/input';

interface Filters {
  sectionId: string;
  subjectId: string;
  type: string;
}

export function AssessmentsManager({
  rows,
  sections,
  subjects,
  filters,
}: {
  rows: AssessmentListRow[];
  sections: SectionOption[];
  subjects: SubjectOption[];
  filters: Filters;
}) {
  const router = useRouter();

  function navigate(overrides: Partial<Filters>) {
    const next = { ...filters, ...overrides };
    const query = new URLSearchParams();
    if (next.sectionId) query.set('sectionId', next.sectionId);
    if (next.subjectId) query.set('subjectId', next.subjectId);
    if (next.type) query.set('type', next.type);
    const qs = query.toString();
    router.push(`/dashboard/assessments${qs ? `?${qs}` : ''}`);
  }

  const selectClass =
    'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-52">
            <Label htmlFor="assessment-section">Section</Label>
            <select
              id="assessment-section"
              value={filters.sectionId}
              onChange={(event) => navigate({ sectionId: event.target.value })}
              className={selectClass}
            >
              <option value="">All sections</option>
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.className} — {section.name}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-48">
            <Label htmlFor="assessment-subject">Subject</Label>
            <select
              id="assessment-subject"
              value={filters.subjectId}
              onChange={(event) => navigate({ subjectId: event.target.value })}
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

          <div className="w-full sm:w-40">
            <Label htmlFor="assessment-type">Type</Label>
            <select
              id="assessment-type"
              value={filters.type}
              onChange={(event) => navigate({ type: event.target.value })}
              className={selectClass}
            >
              <option value="">All types</option>
              {ASSESSMENT_TYPES.map((value) => (
                <option key={value} value={value}>
                  {ASSESSMENT_TYPE_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="table-scroll overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-3 font-semibold">Assessment</th>
                <th className="px-4 py-3 font-semibold">Class</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 text-right font-semibold">Marks</th>
                <th className="px-4 py-3 text-right font-semibold">Entered</th>
                <th className="px-4 py-3 text-right font-semibold">Average</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No assessments found.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const status = assessmentStatusInfo(row);
                  return (
                    <tr
                      key={row.id}
                      className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                    >
                      <td className="px-4 py-3">
                        <Link
                          href={`/dashboard/assessments/${row.id}`}
                          className="font-medium text-royal-700 hover:underline"
                        >
                          {row.title}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {row.subjectName} · {ASSESSMENT_TYPE_LABELS[row.type]}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {row.className} — {row.sectionName}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(row.assessmentDate)}</td>
                      <td className="px-4 py-3 text-right text-slate-600">{row.totalMarks}</td>
                      <td className="px-4 py-3 text-right text-slate-600">{row.resultCount}</td>
                      <td className="px-4 py-3 text-right text-slate-900">
                        {row.averageMarks === null ? '—' : row.averageMarks.toFixed(1)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={status.tone}>{status.label}</Badge>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-200 px-4 py-3 text-sm text-slate-500">
          {rows.length} assessment{rows.length === 1 ? '' : 's'}
        </div>
      </Card>
    </div>
  );
}
