'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Lock, Send, Undo2 } from 'lucide-react';
import type { AssessmentDetail } from '@/lib/data/learning';
import { Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

export function AssessmentDetailClient({
  assessment,
  canEdit,
  canGrade,
  canRelease,
}: {
  assessment: AssessmentDetail;
  canEdit: boolean;
  canGrade: boolean;
  canRelease: boolean;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <MarksPanel assessment={assessment} canGrade={canGrade} />
      </div>
      <div className="space-y-6">
        <ReleasePanel assessment={assessment} canRelease={canRelease} />
        <SettingsPanel assessment={assessment} canEdit={canEdit} />
      </div>
    </div>
  );
}

function MarksPanel({ assessment, canGrade }: { assessment: AssessmentDetail; canGrade: boolean }) {
  const router = useRouter();
  const released = Boolean(assessment.resultsReleasedAt);
  const editable = canGrade && !released;

  const original = useMemo(() => {
    const map = new Map<string, number | null>();
    for (const entry of assessment.entries) {
      map.set(entry.studentId, entry.marksObtained);
    }
    return map;
  }, [assessment.entries]);

  const [drafts, setDrafts] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const entry of assessment.entries) {
      initial[entry.studentId] = entry.marksObtained === null ? '' : String(entry.marksObtained);
    }
    return initial;
  });
  const [remarks, setRemarks] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const entry of assessment.entries) {
      initial[entry.studentId] = entry.remarks ?? '';
    }
    return initial;
  });

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const invalidIds = new Set<string>();
  for (const entry of assessment.entries) {
    const raw = drafts[entry.studentId]?.trim() ?? '';
    if (raw === '') continue;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || value > assessment.totalMarks) {
      invalidIds.add(entry.studentId);
    }
  }

  const dirtyEntries = assessment.entries
    .filter((entry) => {
      const raw = (drafts[entry.studentId] ?? '').trim();
      const value = raw === '' ? null : Number(raw);
      const changedMarks = value !== (original.get(entry.studentId) ?? null);
      const changedRemarks = (remarks[entry.studentId] ?? '') !== (entry.remarks ?? '');
      return changedMarks || changedRemarks;
    })
    .map((entry) => {
      const raw = (drafts[entry.studentId] ?? '').trim();
      return {
        studentId: entry.studentId,
        marksObtained: raw === '' ? null : Number(raw),
        remarks: (remarks[entry.studentId] ?? '').trim() || undefined,
      };
    });

  async function save() {
    setError(null);
    setSuccess(null);

    if (invalidIds.size > 0) {
      setError(`Marks must be between 0 and ${assessment.totalMarks}.`);
      return;
    }
    if (dirtyEntries.length === 0) {
      setSuccess('No changes to save.');
      return;
    }

    setSaving(true);
    const response = await fetch(`/api/v1/learning/assessments/${assessment.id}/results`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ results: dirtyEntries }),
    });

    const body = await response.json().catch(() => null);
    setSaving(false);

    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not save the results.');
      return;
    }

    const saved = body?.data?.saved ?? 0;
    const cleared = body?.data?.cleared ?? 0;
    setSuccess(
      `Saved ${saved} result${saved === 1 ? '' : 's'}${cleared > 0 ? `, cleared ${cleared}` : ''}.`
    );
    router.refresh();
  }

  return (
    <Card>
      <CardHeader
        title="Marks"
        description={
          released
            ? 'Results have been released. Editing is locked.'
            : editable
              ? 'Enter marks per student, then save.'
              : 'Read-only.'
        }
        action={
          editable ? (
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? 'Saving…' : 'Save marks'}
            </Button>
          ) : null
        }
      />

      {error ? (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      {success ? (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-brand-green-200 bg-brand-green-50 px-3 py-2 text-sm text-brand-green-800">
          <CheckCircle2 className="h-4 w-4" aria-hidden />
          {success}
        </div>
      ) : null}

      <div className="table-scroll overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3 font-semibold">#</th>
              <th className="py-2 pr-3 font-semibold">Student</th>
              <th className="w-28 py-2 pr-3 font-semibold">Marks / {assessment.totalMarks}</th>
              <th className="py-2 font-semibold">Remarks</th>
            </tr>
          </thead>
          <tbody>
            {assessment.entries.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-6 text-center text-slate-500">
                  No active students in this section.
                </td>
              </tr>
            ) : (
              assessment.entries.map((entry) => (
                <tr
                  key={entry.studentId}
                  className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                >
                  <td className="py-2.5 pr-3 text-slate-500">{entry.rollNumber}</td>
                  <td className="py-2.5 pr-3">
                    <p className="font-medium text-slate-900">{entry.fullName}</p>
                    <p className="text-xs text-slate-500">{entry.studentCode}</p>
                  </td>
                  <td className="py-2.5 pr-3">
                    <Input
                      type="number"
                      min="0"
                      step="0.5"
                      max={assessment.totalMarks}
                      value={drafts[entry.studentId] ?? ''}
                      onChange={(event) =>
                        setDrafts((current) => ({
                          ...current,
                          [entry.studentId]: event.target.value,
                        }))
                      }
                      disabled={!editable}
                      className={invalidIds.has(entry.studentId) ? 'border-red-400' : ''}
                      aria-label={`Marks for ${entry.fullName}`}
                    />
                  </td>
                  <td className="py-2.5">
                    <Input
                      value={remarks[entry.studentId] ?? ''}
                      onChange={(event) =>
                        setRemarks((current) => ({
                          ...current,
                          [entry.studentId]: event.target.value,
                        }))
                      }
                      disabled={!editable}
                      placeholder="Optional"
                      aria-label={`Remarks for ${entry.fullName}`}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function ReleasePanel({
  assessment,
  canRelease,
}: {
  assessment: AssessmentDetail;
  canRelease: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  const released = Boolean(assessment.resultsReleasedAt);
  const enteredCount = assessment.entries.filter((entry) => entry.marksObtained !== null).length;

  async function setReleased(releasedNext: boolean) {
    const message = releasedNext
      ? `Release results to students? Marks will be locked.`
      : 'Revoke the results release? Students will no longer see their results.';
    if (!window.confirm(message)) return;

    setError(null);
    setWorking(true);
    const response = await fetch(`/api/v1/learning/assessments/${assessment.id}/release`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ released: releasedNext }),
    });
    const body = await response.json().catch(() => null);
    setWorking(false);

    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not update the release status.');
      return;
    }

    router.refresh();
  }

  if (!canRelease) return null;

  return (
    <Card>
      <CardHeader title="Release" />
      {error ? (
        <div
          role="alert"
          className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      {released ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-lg border border-brand-green-200 bg-brand-green-50 px-3 py-2 text-sm text-brand-green-800">
            <Lock className="h-4 w-4" aria-hidden />
            Results are released to students.
          </div>
          <Button
            variant="secondary"
            onClick={() => void setReleased(false)}
            disabled={working}
            className="w-full"
          >
            <Undo2 className="h-4 w-4" aria-hidden />
            {working ? 'Working…' : 'Revoke release'}
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-500">
            {assessment.isPublished
              ? `${enteredCount} result${enteredCount === 1 ? '' : 's'} entered. Releasing makes them visible to students.`
              : 'Publish the assessment before releasing results.'}
          </p>
          <Button
            onClick={() => void setReleased(true)}
            disabled={working || !assessment.isPublished || enteredCount === 0}
            className="w-full"
          >
            <Send className="h-4 w-4" aria-hidden />
            {working ? 'Working…' : 'Release results'}
          </Button>
        </div>
      )}
    </Card>
  );
}

function SettingsPanel({
  assessment,
  canEdit,
}: {
  assessment: AssessmentDetail;
  canEdit: boolean;
}) {
  const router = useRouter();
  const released = Boolean(assessment.resultsReleasedAt);
  const editable = canEdit && !released;

  const [title, setTitle] = useState(assessment.title);
  const [totalMarks, setTotalMarks] = useState(String(assessment.totalMarks));
  const [assessmentDate, setAssessmentDate] = useState(assessment.assessmentDate);
  const [description, setDescription] = useState(assessment.description ?? '');
  const [isPublished, setIsPublished] = useState(assessment.isPublished);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const marks = Number(totalMarks);
    if (!Number.isFinite(marks) || marks <= 0) {
      setError('Enter total marks greater than zero.');
      return;
    }

    setSaving(true);
    const response = await fetch(`/api/v1/learning/assessments/${assessment.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: title.trim(),
        totalMarks: marks,
        assessmentDate,
        description: description.trim() || undefined,
        isPublished,
      }),
    });

    const body = await response.json().catch(() => null);
    setSaving(false);

    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not save the assessment.');
      return;
    }

    router.refresh();
  }

  return (
    <Card>
      <CardHeader
        title="Settings"
        description={released ? 'Locked because results were released.' : undefined}
      />
      <form onSubmit={save} className="space-y-3">
        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        ) : null}

        <div>
          <Label htmlFor="edit-assessment-title">Title</Label>
          <Input
            id="edit-assessment-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={!editable}
            required
          />
        </div>

        <div>
          <Label htmlFor="edit-assessment-marks">Total marks</Label>
          <Input
            id="edit-assessment-marks"
            type="number"
            min="1"
            step="1"
            value={totalMarks}
            onChange={(event) => setTotalMarks(event.target.value)}
            disabled={!editable}
            required
          />
        </div>

        <div>
          <Label htmlFor="edit-assessment-date">Date</Label>
          <Input
            id="edit-assessment-date"
            type="date"
            value={assessmentDate}
            onChange={(event) => setAssessmentDate(event.target.value)}
            disabled={!editable}
            required
          />
        </div>

        <div>
          <Label htmlFor="edit-assessment-description">Description</Label>
          <textarea
            id="edit-assessment-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            disabled={!editable}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
            placeholder="Optional"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(event) => setIsPublished(event.target.checked)}
            disabled={!editable}
            className="h-4 w-4 rounded border-slate-300 text-royal-600 focus:ring-bright-600"
          />
          Published to students
        </label>

        {editable ? (
          <Button type="submit" disabled={saving} className="w-full">
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        ) : (
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-500">
            <Lock className="h-4 w-4" aria-hidden />
            {released ? 'Editing is locked after release.' : 'Read-only.'}
          </div>
        )}
      </form>
    </Card>
  );
}
