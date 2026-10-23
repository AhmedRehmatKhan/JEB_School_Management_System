'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Badge, Card, CardHeader, type BadgeTone } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { formatDateTime } from '@jeb/shared/utils';
import type { LiveSessionRow, LiveSessionStatus } from '@/lib/data/live';
import type { SectionOption, SubjectOption } from '@/lib/data/reference';

const textareaClass =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

const selectClass =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

const statusLabels: Record<LiveSessionStatus, string> = {
  scheduled: 'Scheduled',
  live: 'Live now',
  ended: 'Ended',
  cancelled: 'Cancelled',
};

const statusTones: Record<LiveSessionStatus, BadgeTone> = {
  scheduled: 'royal',
  live: 'green',
  ended: 'slate',
  cancelled: 'red',
};

function toLocalInput(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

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

export function LiveManager({
  sessions,
  canCreate,
  canManage,
  subjects,
  sections,
}: {
  sessions: LiveSessionRow[];
  canCreate: boolean;
  canManage: boolean;
  subjects: SubjectOption[];
  sections: SectionOption[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [joinUrl, setJoinUrl] = useState('');
  const [scheduledStart, setScheduledStart] = useState('');
  const [scheduledEnd, setScheduledEnd] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    const response = await fetch('/api/v1/live', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        description,
        joinUrl,
        scheduledStart,
        scheduledEnd,
        subjectId,
        sectionId,
      }),
    });
    setSaving(false);
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      setError(payload?.error?.message ?? 'Could not schedule the session.');
      return;
    }
    setSuccess('Live session scheduled.');
    setTitle('');
    setDescription('');
    setJoinUrl('');
    setScheduledStart('');
    setScheduledEnd('');
    setSubjectId('');
    setSectionId('');
    router.refresh();
  }

  async function setStatus(session: LiveSessionRow, status: LiveSessionStatus) {
    setError(null);
    setSuccess(null);
    setUpdatingId(session.id);
    const response = await fetch(`/api/v1/live/${session.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: session.title,
        description: session.description ?? '',
        joinUrl: session.joinUrl,
        scheduledStart: toLocalInput(session.scheduledStart),
        scheduledEnd: session.scheduledEnd ? toLocalInput(session.scheduledEnd) : '',
        subjectId: session.subjectId ?? '',
        sectionId: session.sectionId ?? '',
        status,
      }),
    });
    setUpdatingId(null);
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      setError(payload?.error?.message ?? 'Could not update the session.');
      return;
    }
    setSuccess(`Session marked ${statusLabels[status].toLowerCase()}.`);
    router.refresh();
  }

  function sessionActions(session: LiveSessionRow, mobile = false) {
    const joinable = session.status === 'scheduled' || session.status === 'live';
    const manageable = canManage && (session.status === 'scheduled' || session.status === 'live');
    if (!joinable && !manageable) return null;

    const height = mobile ? 'min-h-11' : '';

    return (
      <div className={`flex flex-wrap items-center gap-2 ${mobile ? '' : 'justify-end'}`}>
        {joinable ? (
          <a
            href={session.joinUrl}
            target="_blank"
            rel="noreferrer"
            className={`inline-flex items-center justify-center rounded-lg bg-royal-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-royal-700 ${height}`}
          >
            Join
          </a>
        ) : null}
        {canManage && session.status === 'scheduled' ? (
          <Button
            size="sm"
            variant="secondary"
            className={height}
            disabled={updatingId === session.id}
            onClick={() => void setStatus(session, 'live')}
          >
            Go live
          </Button>
        ) : null}
        {canManage && session.status === 'live' ? (
          <Button
            size="sm"
            variant="secondary"
            className={height}
            disabled={updatingId === session.id}
            onClick={() => void setStatus(session, 'ended')}
          >
            End
          </Button>
        ) : null}
        {canManage && session.status === 'scheduled' ? (
          <Button
            size="sm"
            variant="ghost"
            className={height}
            disabled={updatingId === session.id}
            onClick={() => void setStatus(session, 'cancelled')}
          >
            Cancel
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {canCreate ? (
        <Card>
          <CardHeader
            title="Schedule a live class"
            description="Paste the meeting link and pick a time — students see it instantly."
          />
          <Feedback error={error} success={success} />
          <form onSubmit={create} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="live-title">Title</Label>
                <Input
                  id="live-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Physics — Chapter 5 revision"
                  required
                />
              </div>
              <div>
                <Label htmlFor="live-url">Meeting link</Label>
                <Input
                  id="live-url"
                  type="url"
                  value={joinUrl}
                  onChange={(event) => setJoinUrl(event.target.value)}
                  placeholder="https://meet.google.com/…"
                  required
                />
              </div>
              <div>
                <Label htmlFor="live-start">Starts</Label>
                <Input
                  id="live-start"
                  type="datetime-local"
                  value={scheduledStart}
                  onChange={(event) => setScheduledStart(event.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="live-end">Ends (optional)</Label>
                <Input
                  id="live-end"
                  type="datetime-local"
                  value={scheduledEnd}
                  onChange={(event) => setScheduledEnd(event.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="live-subject">Subject</Label>
                <select
                  id="live-subject"
                  value={subjectId}
                  onChange={(event) => setSubjectId(event.target.value)}
                  className={selectClass}
                >
                  <option value="">No subject</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="live-section">Section</Label>
                <select
                  id="live-section"
                  value={sectionId}
                  onChange={(event) => setSectionId(event.target.value)}
                  className={selectClass}
                >
                  <option value="">All classes</option>
                  {sections.map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.className} — {section.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <Label htmlFor="live-description">Description</Label>
              <textarea
                id="live-description"
                rows={2}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className={textareaClass}
                placeholder="Agenda or what to prepare before joining."
              />
            </div>
            <Button type="submit" disabled={saving}>
              Schedule session
            </Button>
          </form>
        </Card>
      ) : null}

      <Card>
        <CardHeader
          title="Sessions"
          description="Join links open in a new tab and stay available while the session is live."
        />
        {!canCreate ? <Feedback error={error} success={success} /> : null}
        <div className="divide-y divide-slate-100 sm:hidden">
          {sessions.length === 0 ? (
            <p className="px-4 py-10 text-sm text-slate-500">No live sessions scheduled.</p>
          ) : (
            sessions.map((session) => {
              const actions = sessionActions(session, true);

              return (
                <div key={session.id} className="px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">{session.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatDateTime(session.scheduledStart)}
                        {session.scheduledEnd ? ` – ${formatDateTime(session.scheduledEnd)}` : ''}
                      </p>
                    </div>
                    <Badge tone={statusTones[session.status]}>{statusLabels[session.status]}</Badge>
                  </div>
                  {session.description ? (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                      {session.description}
                    </p>
                  ) : null}
                  <p className="mt-2 text-xs text-slate-500">
                    {[session.sectionName, session.subjectName].filter(Boolean).join(' · ') ||
                      'All classes'}{' '}
                    · {session.hostName ?? '—'}
                  </p>
                  {actions ? <div className="mt-3">{actions}</div> : null}
                </div>
              );
            })
          )}
        </div>
        <div className="table-scroll hidden overflow-x-auto sm:block">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-3 font-semibold">Session</th>
                <th className="px-4 py-3 font-semibold">Schedule</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Audience</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Host</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No live sessions scheduled.
                  </td>
                </tr>
              ) : (
                sessions.map((session) => {
                  return (
                    <tr
                      key={session.id}
                      className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{session.title}</p>
                        {session.description ? (
                          <p className="max-w-xs truncate text-xs text-slate-500">
                            {session.description}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatDateTime(session.scheduledStart)}
                        {session.scheduledEnd ? (
                          <span className="block text-xs text-slate-500">
                            to {formatDateTime(session.scheduledEnd)}
                          </span>
                        ) : null}
                      </td>
                      <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                        {[session.sectionName, session.subjectName].filter(Boolean).join(' · ') ||
                          'All classes'}
                      </td>
                      <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                        {session.hostName ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={statusTones[session.status]}>
                          {statusLabels[session.status]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">{sessionActions(session)}</td>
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
