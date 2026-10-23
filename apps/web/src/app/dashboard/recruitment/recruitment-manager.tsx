'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge, Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { formatDate } from '@jeb/shared/utils';
import type { EmploymentType, JobPostingRow } from '@/lib/data/recruitment';

const textareaClass =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

const employmentLabels: Record<EmploymentType, string> = {
  full_time: 'Full time',
  part_time: 'Part time',
  contract: 'Contract',
  internship: 'Internship',
};

function Feedback({ error, success }: { error: string | null; success: string | null }) {
  return (
    <>
      {error ? (
        <div
          role="alert"
          className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}
      {success ? (
        <div className="mb-3 rounded-lg border border-brand-green-200 bg-brand-green-50 px-3 py-2 text-sm text-brand-green-800">
          {success}
        </div>
      ) : null}
    </>
  );
}

export function RecruitmentManager({
  postings,
  canManage,
}: {
  postings: JobPostingRow[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('full_time');
  const [positions, setPositions] = useState('1');
  const [closesOn, setClosesOn] = useState('');
  const [description, setDescription] = useState('');
  const [requirements, setRequirements] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    const response = await fetch('/api/v1/recruitment/postings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        department,
        employmentType,
        positions,
        closesOn,
        description,
        requirements,
      }),
    });
    setSaving(false);
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not create the job posting.');
      return;
    }
    setSuccess('Job posting published.');
    setTitle('');
    setDepartment('');
    setEmploymentType('full_time');
    setPositions('1');
    setClosesOn('');
    setDescription('');
    setRequirements('');
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {canManage ? (
        <Card>
          <CardHeader
            title="New job posting"
            description="Publish an opening and start collecting applicants."
          />
          <Feedback error={error} success={success} />
          <form onSubmit={create} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="posting-title">Title</Label>
                <Input
                  id="posting-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Senior Physics Teacher"
                  required
                />
              </div>
              <div>
                <Label htmlFor="posting-department">Department</Label>
                <Input
                  id="posting-department"
                  value={department}
                  onChange={(event) => setDepartment(event.target.value)}
                  placeholder="Science"
                />
              </div>
              <div>
                <Label htmlFor="posting-type">Employment type</Label>
                <select
                  id="posting-type"
                  value={employmentType}
                  onChange={(event) => setEmploymentType(event.target.value as EmploymentType)}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
                >
                  {Object.entries(employmentLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="posting-positions">Openings</Label>
                <Input
                  id="posting-positions"
                  type="number"
                  min={1}
                  max={99}
                  value={positions}
                  onChange={(event) => setPositions(event.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="posting-closes">Closes on</Label>
                <Input
                  id="posting-closes"
                  type="date"
                  value={closesOn}
                  onChange={(event) => setClosesOn(event.target.value)}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="posting-description">Description</Label>
              <textarea
                id="posting-description"
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className={textareaClass}
                placeholder="Role summary, responsibilities, and schedule."
                required
              />
            </div>
            <div>
              <Label htmlFor="posting-requirements">Requirements</Label>
              <textarea
                id="posting-requirements"
                rows={2}
                value={requirements}
                onChange={(event) => setRequirements(event.target.value)}
                className={textareaClass}
                placeholder="Qualifications and experience."
              />
            </div>
            <Button type="submit" disabled={saving}>
              Publish job posting
            </Button>
          </form>
        </Card>
      ) : null}

      <Card>
        <CardHeader
          title="Job postings"
          description="Open postings accept new applicants until they are closed."
        />
        {!canManage ? <Feedback error={error} success={success} /> : null}
        <div className="table-scroll overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-3 font-semibold">Position</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Type</th>
                <th className="hidden px-4 py-3 text-right font-semibold sm:table-cell">
                  Openings
                </th>
                <th className="px-4 py-3 text-right font-semibold">Applicants</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Closes</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Posted</th>
                <th className="px-4 py-3 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {postings.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No job postings yet.
                  </td>
                </tr>
              ) : (
                postings.map((posting) => (
                  <tr
                    key={posting.id}
                    className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{posting.title}</p>
                      {posting.department ? (
                        <p className="text-xs text-slate-500">{posting.department}</p>
                      ) : null}
                      <p className="mt-1 text-xs text-slate-500 sm:hidden">
                        {employmentLabels[posting.employmentType]} · {posting.positions} opening
                        {posting.positions === 1 ? '' : 's'} ·{' '}
                        {posting.closesOn
                          ? `closes ${formatDate(posting.closesOn)}`
                          : 'no closing date'}
                      </p>
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                      {employmentLabels[posting.employmentType]}
                    </td>
                    <td className="hidden px-4 py-3 text-right text-slate-600 sm:table-cell">
                      {posting.positions}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {posting.applicantCount}
                      {posting.hiredCount > 0 ? (
                        <span className="ml-1 text-xs text-brand-green-700">
                          ({posting.hiredCount} hired)
                        </span>
                      ) : null}
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                      {posting.closesOn ? formatDate(posting.closesOn) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={posting.status === 'open' ? 'green' : 'slate'}>
                        {posting.status}
                      </Badge>
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                      {formatDate(posting.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/dashboard/recruitment/${posting.id}`}
                        className="rounded-lg px-3 py-1.5 text-sm font-medium text-royal-700 hover:bg-royal-50"
                      >
                        View
                      </Link>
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
