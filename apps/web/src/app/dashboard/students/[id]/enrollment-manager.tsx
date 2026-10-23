'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, X } from 'lucide-react';
import { ENROLLMENT_STATUS, type EnrollmentStatus } from '@jeb/shared/constants';
import type { ClassOption, SectionOption } from '@/lib/data/reference';
import type { EnrollmentDetail } from '@/lib/data/students';
import { formatDate } from '@jeb/shared/utils';
import { Badge, Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

const selectClasses =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

const enrollmentTone: Record<EnrollmentStatus, 'green' | 'royal' | 'amber' | 'red' | 'slate'> = {
  active: 'green',
  promoted: 'royal',
  transferred: 'amber',
  withdrawn: 'red',
  graduated: 'slate',
};

export function EnrollmentManager({
  studentId,
  enrollments,
  classes,
  sections,
  yearId,
  yearName,
  canUpdate,
}: {
  studentId: string;
  enrollments: EnrollmentDetail[];
  classes: ClassOption[];
  sections: SectionOption[];
  yearId: string | null;
  yearName: string | null;
  canUpdate: boolean;
}) {
  const router = useRouter();
  const [showAdd, setShowAdd] = useState(false);
  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasCurrentYear = enrollments.some(
    (enrollment) => yearId !== null && enrollment.academicYearId === yearId
  );
  const sectionOptions = classId ? sections.filter((s) => s.classId === classId) : sections;

  async function addEnrollment(event: React.FormEvent) {
    event.preventDefault();
    if (!yearId) return;
    setError(null);

    const response = await fetch(`/api/v1/students/${studentId}/enrollments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        academicYearId: yearId,
        classId,
        sectionId,
        rollNumber: Number(rollNumber),
      }),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.error?.message ?? 'Could not add the enrollment.');
      return;
    }

    setShowAdd(false);
    setClassId('');
    setSectionId('');
    setRollNumber('');
    router.refresh();
  }

  async function changeStatus(enrollmentId: string, status: EnrollmentStatus) {
    setBusyId(enrollmentId);
    setError(null);

    const response = await fetch(`/api/v1/students/${studentId}/enrollments/${enrollmentId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.error?.message ?? 'Could not update the enrollment.');
    } else {
      router.refresh();
    }
    setBusyId(null);
  }

  return (
    <div className="space-y-4">
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      {enrollments.length === 0 ? (
        <p className="text-sm text-slate-500">This student is not enrolled in any class yet.</p>
      ) : (
        <div className="table-scroll overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <th className="hidden py-2 pr-4 font-semibold sm:table-cell">Year</th>
                <th className="py-2 pr-4 font-semibold">Class</th>
                <th className="py-2 pr-4 font-semibold">Roll</th>
                <th className="py-2 pr-4 font-semibold">Status</th>
                <th className="hidden py-2 font-semibold sm:table-cell">Enrolled</th>
              </tr>
            </thead>
            <tbody>
              {enrollments.map((enrollment) => (
                <tr
                  key={enrollment.id}
                  className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                >
                  <td className="hidden py-2 pr-4 text-slate-900 sm:table-cell">
                    {enrollment.academicYearName}
                  </td>
                  <td className="py-2 pr-4 text-slate-900">
                    {enrollment.className} — {enrollment.sectionName}
                    <p className="mt-0.5 text-xs text-slate-500 sm:hidden">
                      {enrollment.academicYearName}
                    </p>
                  </td>
                  <td className="py-2 pr-4 text-slate-900">{enrollment.rollNumber}</td>
                  <td className="py-2 pr-4">
                    {canUpdate ? (
                      <select
                        value={enrollment.status}
                        disabled={busyId === enrollment.id}
                        onChange={(event) =>
                          changeStatus(enrollment.id, event.target.value as EnrollmentStatus)
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
                        aria-label={`Status for ${enrollment.className} ${enrollment.academicYearName}`}
                      >
                        {ENROLLMENT_STATUS.map((status) => (
                          <option key={status} value={status}>
                            {status.charAt(0).toUpperCase() + status.slice(1)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Badge tone={enrollmentTone[enrollment.status]}>{enrollment.status}</Badge>
                    )}
                  </td>
                  <td className="hidden py-2 text-xs text-slate-500 sm:table-cell">
                    {formatDate(enrollment.enrolledOn)}
                    {enrollment.exitedOn ? ` → ${formatDate(enrollment.exitedOn)}` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canUpdate ? (
        showAdd ? (
          <Card className="bg-slate-50 p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-medium text-slate-700">
                Enroll into {yearName ?? 'academic year'}
              </p>
              <Button variant="ghost" size="sm" onClick={() => setShowAdd(false)}>
                <X className="h-3.5 w-3.5" aria-hidden />
                Cancel
              </Button>
            </div>
            <form onSubmit={addEnrollment} className="grid gap-3 sm:grid-cols-4">
              <div>
                <Label htmlFor="enroll-class">Class</Label>
                <select
                  id="enroll-class"
                  value={classId}
                  onChange={(event) => {
                    setClassId(event.target.value);
                    setSectionId('');
                  }}
                  required
                  className={selectClasses}
                >
                  <option value="">Select class</option>
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="enroll-section">Section</Label>
                <select
                  id="enroll-section"
                  value={sectionId}
                  onChange={(event) => setSectionId(event.target.value)}
                  required
                  disabled={!classId}
                  className={selectClasses}
                >
                  <option value="">Select section</option>
                  {sectionOptions.map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="enroll-roll">Roll number</Label>
                <Input
                  id="enroll-roll"
                  type="number"
                  min={1}
                  value={rollNumber}
                  onChange={(event) => setRollNumber(event.target.value)}
                  required
                />
              </div>
              <div className="flex items-end">
                <Button
                  type="submit"
                  size="md"
                  disabled={!classId || !sectionId || !rollNumber}
                  className="w-full"
                >
                  Enroll
                </Button>
              </div>
            </form>
          </Card>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              {hasCurrentYear
                ? 'Already enrolled for the current academic year.'
                : 'One enrollment per academic year.'}
            </p>
            {!hasCurrentYear && yearId ? (
              <Button variant="secondary" size="sm" onClick={() => setShowAdd(true)}>
                <Plus className="h-3.5 w-3.5" aria-hidden />
                Add enrollment
              </Button>
            ) : null}
          </div>
        )
      ) : null}
    </div>
  );
}
