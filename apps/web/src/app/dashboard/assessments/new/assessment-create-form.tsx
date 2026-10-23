'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ASSESSMENT_TYPES, ASSESSMENT_TYPE_LABELS } from '@jeb/shared/constants';
import { Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label } from '@/components/ui/input';

interface SectionChoice {
  id: string;
  label: string;
}

interface SubjectChoice {
  id: string;
  name: string;
}

export function AssessmentCreateForm({
  sections,
  subjects,
}: {
  sections: SectionChoice[];
  subjects: SubjectChoice[];
}) {
  const router = useRouter();
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? '');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<string>('quiz');
  const [totalMarks, setTotalMarks] = useState('20');
  const [assessmentDate, setAssessmentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const marks = Number(totalMarks);
    if (!Number.isFinite(marks) || marks <= 0) {
      setError('Enter total marks greater than zero.');
      return;
    }

    setSaving(true);
    const response = await fetch('/api/v1/learning/assessments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sectionId,
        subjectId,
        title: title.trim(),
        type,
        totalMarks: marks,
        assessmentDate,
        description: description.trim() || undefined,
        isPublished,
      }),
    });

    const body = await response.json().catch(() => null);

    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not create the assessment.');
      setSaving(false);
      return;
    }

    router.push(`/dashboard/assessments/${body.data.id}`);
    router.refresh();
  }

  const selectClass =
    'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

  return (
    <form onSubmit={submit} className="space-y-6">
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      <Card>
        <CardHeader title="Assessment details" description="Section, subject, and schedule." />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="assessment-section">Section</Label>
            <select
              id="assessment-section"
              value={sectionId}
              onChange={(event) => setSectionId(event.target.value)}
              className={selectClass}
              required
            >
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="assessment-subject">Subject</Label>
            <select
              id="assessment-subject"
              value={subjectId}
              onChange={(event) => setSubjectId(event.target.value)}
              className={selectClass}
              required
            >
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="assessment-title">Title</Label>
            <Input
              id="assessment-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Chapter 3 quiz"
              required
            />
          </div>

          <div>
            <Label htmlFor="assessment-type">Type</Label>
            <select
              id="assessment-type"
              value={type}
              onChange={(event) => setType(event.target.value)}
              className={selectClass}
            >
              {ASSESSMENT_TYPES.map((value) => (
                <option key={value} value={value}>
                  {ASSESSMENT_TYPE_LABELS[value]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="assessment-marks">Total marks</Label>
            <Input
              id="assessment-marks"
              type="number"
              min="1"
              step="1"
              value={totalMarks}
              onChange={(event) => setTotalMarks(event.target.value)}
              required
            />
            <FieldError />
          </div>

          <div>
            <Label htmlFor="assessment-date">Date</Label>
            <Input
              id="assessment-date"
              type="date"
              value={assessmentDate}
              onChange={(event) => setAssessmentDate(event.target.value)}
              required
            />
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="assessment-description">Description</Label>
            <textarea
              id="assessment-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
              placeholder="Optional — syllabus, instructions"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(event) => setIsPublished(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-royal-600 focus:ring-bright-600"
            />
            Publish to students immediately
          </label>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <Link href="/dashboard/assessments">
            <Button variant="secondary">Cancel</Button>
          </Link>
          <Button type="submit" disabled={saving}>
            {saving ? 'Creating…' : 'Create assessment'}
          </Button>
        </div>
      </Card>
    </form>
  );
}
