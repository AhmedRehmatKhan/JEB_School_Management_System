'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Badge, Card, CardHeader, type BadgeTone } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { formatDate } from '@jeb/shared/utils';
import type { ApplicantStage, EmploymentType, JobPostingDetail } from '@/lib/data/recruitment';

const textareaClass =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

const selectClass =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

const employmentLabels: Record<EmploymentType, string> = {
  full_time: 'Full time',
  part_time: 'Part time',
  contract: 'Contract',
  internship: 'Internship',
};

const stageLabels: Record<ApplicantStage, string> = {
  applied: 'Applied',
  shortlisted: 'Shortlisted',
  interviewed: 'Interviewed',
  offered: 'Offered',
  hired: 'Hired',
  rejected: 'Rejected',
};

const stageTones: Record<ApplicantStage, BadgeTone> = {
  applied: 'slate',
  shortlisted: 'royal',
  interviewed: 'amber',
  offered: 'royal',
  hired: 'green',
  rejected: 'red',
};

const STAGES = Object.keys(stageLabels) as ApplicantStage[];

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

export function PostingDetail({
  posting,
  canManage,
  canEvaluate,
}: {
  posting: JobPostingDetail;
  canManage: boolean;
  canEvaluate: boolean;
}) {
  const router = useRouter();

  const [editingPosting, setEditingPosting] = useState(false);
  const [title, setTitle] = useState(posting.title);
  const [department, setDepartment] = useState(posting.department ?? '');
  const [employmentType, setEmploymentType] = useState<EmploymentType>(posting.employmentType);
  const [positions, setPositions] = useState(String(posting.positions));
  const [closesOn, setClosesOn] = useState(posting.closesOn ?? '');
  const [description, setDescription] = useState(posting.description);
  const [requirements, setRequirements] = useState(posting.requirements ?? '');
  const [status, setStatus] = useState<'open' | 'closed'>(posting.status);
  const [savingPosting, setSavingPosting] = useState(false);
  const [postingError, setPostingError] = useState<string | null>(null);
  const [postingSuccess, setPostingSuccess] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [applicantNotes, setApplicantNotes] = useState('');
  const [savingApplicant, setSavingApplicant] = useState(false);
  const [applicantError, setApplicantError] = useState<string | null>(null);
  const [applicantSuccess, setApplicantSuccess] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [stage, setStage] = useState<ApplicantStage>('applied');
  const [rating, setRating] = useState('');
  const [notes, setNotes] = useState('');
  const [savingEval, setSavingEval] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [evalSuccess, setEvalSuccess] = useState<string | null>(null);

  function startPostingEdit() {
    setTitle(posting.title);
    setDepartment(posting.department ?? '');
    setEmploymentType(posting.employmentType);
    setPositions(String(posting.positions));
    setClosesOn(posting.closesOn ?? '');
    setDescription(posting.description);
    setRequirements(posting.requirements ?? '');
    setStatus(posting.status);
    setPostingError(null);
    setPostingSuccess(null);
    setEditingPosting(true);
  }

  async function savePosting(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPostingError(null);
    setPostingSuccess(null);
    setSavingPosting(true);
    const response = await fetch(`/api/v1/recruitment/postings/${posting.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        department,
        employmentType,
        positions,
        closesOn,
        description,
        requirements,
        status,
      }),
    });
    setSavingPosting(false);
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setPostingError(body?.error?.message ?? 'Could not update the job posting.');
      return;
    }
    setPostingSuccess('Job posting updated.');
    setEditingPosting(false);
    router.refresh();
  }

  async function addApplicant(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApplicantError(null);
    setApplicantSuccess(null);
    setSavingApplicant(true);
    const response = await fetch('/api/v1/recruitment/applicants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        postingId: posting.id,
        fullName,
        email,
        phone,
        notes: applicantNotes,
      }),
    });
    setSavingApplicant(false);
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setApplicantError(body?.error?.message ?? 'Could not add the applicant.');
      return;
    }
    setApplicantSuccess('Applicant added.');
    setFullName('');
    setEmail('');
    setPhone('');
    setApplicantNotes('');
    router.refresh();
  }

  function startEval(applicant: JobPostingDetail['applicants'][number]) {
    setEditingId(applicant.id);
    setStage(applicant.stage);
    setRating(applicant.rating ? String(applicant.rating) : '');
    setNotes(applicant.notes ?? '');
    setEvalError(null);
    setEvalSuccess(null);
  }

  async function saveEval(applicantId: string) {
    setEvalError(null);
    setEvalSuccess(null);
    setSavingEval(true);
    const response = await fetch(`/api/v1/recruitment/applicants/${applicantId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage, rating, notes }),
    });
    setSavingEval(false);
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setEvalError(body?.error?.message ?? 'Could not update the applicant.');
      return;
    }
    setEvalSuccess('Applicant updated.');
    setEditingId(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Posting"
          action={
            <div className="flex items-center gap-2">
              <Badge tone={posting.status === 'open' ? 'green' : 'slate'}>{posting.status}</Badge>
              {canManage && !editingPosting ? (
                <Button variant="secondary" size="sm" onClick={startPostingEdit}>
                  Edit
                </Button>
              ) : null}
            </div>
          }
        />
        <Feedback error={postingError} success={postingSuccess} />

        {editingPosting ? (
          <form onSubmit={savePosting} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="edit-title">Title</Label>
                <Input
                  id="edit-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="edit-department">Department</Label>
                <Input
                  id="edit-department"
                  value={department}
                  onChange={(event) => setDepartment(event.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="edit-type">Employment type</Label>
                <select
                  id="edit-type"
                  value={employmentType}
                  onChange={(event) => setEmploymentType(event.target.value as EmploymentType)}
                  className={selectClass}
                >
                  {Object.entries(employmentLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="edit-positions">Openings</Label>
                <Input
                  id="edit-positions"
                  type="number"
                  min={1}
                  max={99}
                  value={positions}
                  onChange={(event) => setPositions(event.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="edit-closes">Closes on</Label>
                <Input
                  id="edit-closes"
                  type="date"
                  value={closesOn}
                  onChange={(event) => setClosesOn(event.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="edit-status">Status</Label>
                <select
                  id="edit-status"
                  value={status}
                  onChange={(event) => setStatus(event.target.value as 'open' | 'closed')}
                  className={selectClass}
                >
                  <option value="open">Open</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            </div>
            <div>
              <Label htmlFor="edit-description">Description</Label>
              <textarea
                id="edit-description"
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className={textareaClass}
                required
              />
            </div>
            <div>
              <Label htmlFor="edit-requirements">Requirements</Label>
              <textarea
                id="edit-requirements"
                rows={2}
                value={requirements}
                onChange={(event) => setRequirements(event.target.value)}
                className={textareaClass}
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={savingPosting}>
                Save
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setEditingPosting(false)}
                disabled={savingPosting}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <>
            <dl className="grid gap-4 sm:grid-cols-4">
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Department</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {posting.department ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Type</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {employmentLabels[posting.employmentType]}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Openings</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">{posting.positions}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Closes</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {posting.closesOn ? formatDate(posting.closesOn) : 'Open until filled'}
                </dd>
              </div>
            </dl>
            <div className="mt-4 space-y-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                  Description
                </p>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                  {posting.description}
                </p>
              </div>
              {posting.requirements ? (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                    Requirements
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                    {posting.requirements}
                  </p>
                </div>
              ) : null}
              <p className="text-xs text-slate-500">Posted {formatDate(posting.createdAt)}</p>
            </div>
          </>
        )}
      </Card>

      <Card>
        <CardHeader
          title="Applicants"
          description="Move candidates through the pipeline as they progress."
        />
        {canManage && posting.status === 'open' ? (
          <form onSubmit={addApplicant} className="mb-5 space-y-3 rounded-lg bg-slate-50 p-4">
            <Feedback error={applicantError} success={applicantSuccess} />
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="applicant-name">Full name</Label>
                <Input
                  id="applicant-name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="applicant-email">Email</Label>
                <Input
                  id="applicant-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="applicant-phone">Phone</Label>
                <Input
                  id="applicant-phone"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="+923001234567"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="applicant-notes">Notes</Label>
              <Input
                id="applicant-notes"
                value={applicantNotes}
                onChange={(event) => setApplicantNotes(event.target.value)}
                placeholder="Optional"
              />
            </div>
            <Button type="submit" disabled={savingApplicant}>
              Add applicant
            </Button>
          </form>
        ) : null}
        {canManage && posting.status === 'closed' ? (
          <p className="mb-4 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
            This posting is closed — reopen it to add applicants.
          </p>
        ) : null}
        {!canManage ? <Feedback error={applicantError} success={applicantSuccess} /> : null}

        {evalError || evalSuccess ? <Feedback error={evalError} success={evalSuccess} /> : null}

        <div className="table-scroll overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-3 font-semibold">Candidate</th>
                <th className="px-4 py-3 font-semibold">Stage</th>
                <th className="px-4 py-3 font-semibold">Rating</th>
                <th className="px-4 py-3 font-semibold">Notes</th>
                <th className="px-4 py-3 font-semibold">Added</th>
                {canEvaluate ? <th className="px-4 py-3 font-semibold" /> : null}
              </tr>
            </thead>
            <tbody>
              {posting.applicants.length === 0 ? (
                <tr>
                  <td
                    colSpan={canEvaluate ? 6 : 5}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No applicants yet.
                  </td>
                </tr>
              ) : (
                posting.applicants.map((applicant) => {
                  const editing = editingId === applicant.id;
                  return (
                    <tr
                      key={applicant.id}
                      className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{applicant.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {[applicant.email, applicant.phone].filter(Boolean).join(' · ') || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {editing ? (
                          <select
                            aria-label="Stage"
                            value={stage}
                            onChange={(event) => setStage(event.target.value as ApplicantStage)}
                            className={selectClass}
                          >
                            {STAGES.map((value) => (
                              <option key={value} value={value}>
                                {stageLabels[value]}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <Badge tone={stageTones[applicant.stage]}>
                            {stageLabels[applicant.stage]}
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {editing ? (
                          <select
                            aria-label="Rating"
                            value={rating}
                            onChange={(event) => setRating(event.target.value)}
                            className={selectClass}
                          >
                            <option value="">—</option>
                            {[1, 2, 3, 4, 5].map((value) => (
                              <option key={value} value={value}>
                                {value}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-slate-600">
                            {applicant.rating ? `${applicant.rating}/5` : '—'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {editing ? (
                          <Input
                            aria-label="Applicant notes"
                            value={notes}
                            onChange={(event) => setNotes(event.target.value)}
                          />
                        ) : (
                          <span className="text-slate-600">{applicant.notes ?? '—'}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatDate(applicant.createdAt)}
                      </td>
                      {canEvaluate ? (
                        <td className="px-4 py-3 text-right">
                          {editing ? (
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                onClick={() => void saveEval(applicant.id)}
                                disabled={savingEval}
                              >
                                Save
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setEditingId(null)}
                                disabled={savingEval}
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => startEval(applicant)}
                            >
                              Evaluate
                            </Button>
                          )}
                        </td>
                      ) : null}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
