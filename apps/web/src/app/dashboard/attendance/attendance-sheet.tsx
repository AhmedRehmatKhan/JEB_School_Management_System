'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Save } from 'lucide-react';
import { ATTENDANCE_STATUS, type AttendanceStatus } from '@jeb/shared/constants';
import type { SectionOption } from '@/lib/data/reference';
import type { SectionRoster } from '@/lib/data/attendance';
import { Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

const statusLabels: Record<AttendanceStatus, string> = {
  present: 'Present',
  absent: 'Absent',
  late: 'Late',
  approved_leave: 'Leave',
};

const statusActiveClasses: Record<AttendanceStatus, string> = {
  present: 'bg-brand-green-600 text-white border-brand-green-600',
  absent: 'bg-red-600 text-white border-red-600',
  late: 'bg-amber-500 text-white border-amber-500',
  approved_leave: 'bg-royal-600 text-white border-royal-600',
};

interface MarkState {
  status: AttendanceStatus | null;
  remarks: string;
}

export function AttendanceSheet({
  sections,
  yearName,
  selectedSectionId,
  date,
  roster,
  canRecord,
}: {
  sections: SectionOption[];
  yearName: string | null;
  selectedSectionId: string | null;
  date: string;
  roster: SectionRoster | null;
  canRecord: boolean;
}) {
  const router = useRouter();
  const [sectionId, setSectionId] = useState(selectedSectionId ?? '');
  const [dateValue, setDateValue] = useState(date);
  const [marks, setMarks] = useState<Record<string, MarkState>>(() => {
    const initial: Record<string, MarkState> = {};
    for (const entry of roster?.entries ?? []) {
      initial[entry.studentId] = {
        status: entry.status,
        remarks: entry.remarks ?? '',
      };
    }
    return initial;
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function navigate(nextSectionId: string, nextDate: string) {
    const query = new URLSearchParams();
    if (nextSectionId) query.set('sectionId', nextSectionId);
    if (nextDate) query.set('date', nextDate);
    router.push(`/dashboard/attendance?${query.toString()}`);
  }

  function setStatus(studentId: string, status: AttendanceStatus) {
    setSuccess(null);
    setMarks((current) => ({
      ...current,
      [studentId]: { status, remarks: current[studentId]?.remarks ?? '' },
    }));
  }

  function setRemarks(studentId: string, remarks: string) {
    setSuccess(null);
    setMarks((current) => ({
      ...current,
      [studentId]: { status: current[studentId]?.status ?? null, remarks },
    }));
  }

  function markAll(status: AttendanceStatus) {
    if (!roster) return;
    setSuccess(null);
    setMarks((current) => {
      const next = { ...current };
      for (const entry of roster.entries) {
        next[entry.studentId] = {
          status,
          remarks: current[entry.studentId]?.remarks ?? '',
        };
      }
      return next;
    });
  }

  const markedCount = Object.values(marks).filter((mark) => mark.status !== null).length;

  async function save() {
    if (!roster) return;
    setError(null);
    setSuccess(null);
    setSaving(true);

    const entries = Object.entries(marks)
      .filter(([, mark]) => mark.status !== null)
      .map(([studentId, mark]) => ({
        studentId,
        status: mark.status as AttendanceStatus,
        remarks: mark.remarks.trim() || undefined,
      }));

    const response = await fetch('/api/v1/attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sectionId: roster.section.id,
        date: roster.date,
        entries,
      }),
    });

    setSaving(false);

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.error?.message ?? 'Could not save attendance.');
      return;
    }

    const body = await response.json().catch(() => null);
    setSuccess(`Saved ${body?.data?.saved ?? entries.length} record(s).`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-64">
            <Label htmlFor="attendance-section">Section</Label>
            <select
              id="attendance-section"
              value={sectionId}
              onChange={(event) => {
                setSectionId(event.target.value);
                navigate(event.target.value, dateValue);
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
            >
              <option value="">Select section</option>
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.className} — {section.name}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full sm:w-44">
            <Label htmlFor="attendance-date">Date</Label>
            <Input
              id="attendance-date"
              type="date"
              value={dateValue}
              onChange={(event) => {
                setDateValue(event.target.value);
                navigate(sectionId, event.target.value);
              }}
            />
          </div>
          {yearName ? (
            <p className="pb-2 text-xs text-slate-500">Academic year {yearName}</p>
          ) : null}
        </div>
        {sections.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            No sections available. Ask an admin to set up classes and sections.
          </p>
        ) : null}
      </Card>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      {success ? (
        <div className="flex items-center gap-2 rounded-lg border border-brand-green-200 bg-brand-green-50 px-3 py-2 text-sm text-brand-green-800">
          <CheckCircle2 className="h-4 w-4" aria-hidden />
          {success}
        </div>
      ) : null}

      {roster ? (
        <Card className="p-0">
          <div className="border-b border-slate-200">
            <CardHeader
              title={`${roster.section.className} — ${roster.section.name}`}
              description={`${roster.entries.length} students · ${roster.markedCount} already marked · ${date}`}
              action={
                canRecord ? (
                  <Button variant="secondary" size="sm" onClick={() => markAll('present')}>
                    All present
                  </Button>
                ) : undefined
              }
            />
          </div>

          <div className="table-scroll overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                  <th className="px-4 py-3 font-semibold">Roll</th>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Remarks</th>
                </tr>
              </thead>
              <tbody>
                {roster.entries.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                      No active students in this section.
                    </td>
                  </tr>
                ) : (
                  roster.entries.map((entry) => {
                    const mark = marks[entry.studentId];
                    return (
                      <tr
                        key={entry.studentId}
                        className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                      >
                        <td className="px-4 py-3 text-slate-500">{entry.rollNumber}</td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{entry.fullName}</p>
                          <p className="text-xs text-slate-500">{entry.studentCode}</p>
                        </td>
                        <td className="px-4 py-3">
                          {canRecord ? (
                            <div className="flex flex-wrap gap-1.5">
                              {ATTENDANCE_STATUS.map((status) => {
                                const active = mark?.status === status;
                                return (
                                  <button
                                    key={status}
                                    type="button"
                                    onClick={() => setStatus(entry.studentId, status)}
                                    className={
                                      active
                                        ? `rounded-lg border px-2.5 py-1 text-xs font-medium ${statusActiveClasses[status]}`
                                        : 'rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50'
                                    }
                                  >
                                    {statusLabels[status]}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <Badgeish status={mark?.status ?? null} />
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {canRecord ? (
                            <Input
                              value={mark?.remarks ?? ''}
                              onChange={(event) => setRemarks(entry.studentId, event.target.value)}
                              placeholder="Optional"
                              aria-label={`Remarks for ${entry.fullName}`}
                            />
                          ) : (
                            <span className="text-slate-500">{mark?.remarks || '—'}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {canRecord && roster.entries.length > 0 ? (
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
              <span className="text-sm text-slate-500">
                {markedCount} of {roster.entries.length} students marked
              </span>
              <Button onClick={save} disabled={saving || markedCount === 0}>
                <Save className="h-4 w-4" aria-hidden />
                {saving ? 'Saving…' : 'Save attendance'}
              </Button>
            </div>
          ) : null}
        </Card>
      ) : (
        <Card className="py-12 text-center text-sm text-slate-500">
          Select a section and date to mark attendance.
        </Card>
      )}
    </div>
  );
}

function Badgeish({ status }: { status: AttendanceStatus | null }) {
  if (!status) {
    return <span className="text-xs text-slate-400">Not marked</span>;
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusActiveClasses[status]} border`}
    >
      {statusLabels[status]}
    </span>
  );
}
