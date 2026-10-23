'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Badge, Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { formatDate, formatDateTime } from '@jeb/shared/utils';
import type { GroupDetail as GroupDetailData, MemberCandidate } from '@/lib/data/groups';
import type { SectionOption, SubjectOption } from '@/lib/data/reference';

const textareaClass =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

const selectClass =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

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

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function GroupDetail({
  group,
  candidates,
  subjects,
  sections,
}: {
  group: GroupDetailData;
  candidates: MemberCandidate[];
  subjects: SubjectOption[];
  sections: SectionOption[];
}) {
  const router = useRouter();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description ?? '');
  const [subjectId, setSubjectId] = useState(group.subjectId ?? '');
  const [sectionId, setSectionId] = useState(group.sectionId ?? '');
  const [isArchived, setIsArchived] = useState(group.isArchived);
  const [savingGroup, setSavingGroup] = useState(false);
  const [groupError, setGroupError] = useState<string | null>(null);
  const [groupSuccess, setGroupSuccess] = useState<string | null>(null);

  const [memberToAdd, setMemberToAdd] = useState('');
  const [savingMember, setSavingMember] = useState(false);
  const [memberError, setMemberError] = useState<string | null>(null);
  const [memberSuccess, setMemberSuccess] = useState<string | null>(null);

  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [messageError, setMessageError] = useState<string | null>(null);

  const existingIds = new Set(group.members.map((member) => member.userId));
  const available = candidates.filter((candidate) => !existingIds.has(candidate.id));

  function startEditing() {
    setName(group.name);
    setDescription(group.description ?? '');
    setSubjectId(group.subjectId ?? '');
    setSectionId(group.sectionId ?? '');
    setIsArchived(group.isArchived);
    setGroupError(null);
    setGroupSuccess(null);
    setEditing(true);
  }

  async function saveGroup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGroupError(null);
    setGroupSuccess(null);
    setSavingGroup(true);
    const response = await fetch(`/api/v1/groups/${group.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description, subjectId, sectionId, isArchived }),
    });
    setSavingGroup(false);
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      setGroupError(payload?.error?.message ?? 'Could not update the group.');
      return;
    }
    setGroupSuccess('Group updated.');
    setEditing(false);
    router.refresh();
  }

  async function addMember(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!memberToAdd) return;
    setMemberError(null);
    setMemberSuccess(null);
    setSavingMember(true);
    const response = await fetch(`/api/v1/groups/${group.id}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userIds: [memberToAdd] }),
    });
    setSavingMember(false);
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      setMemberError(payload?.error?.message ?? 'Could not add the member.');
      return;
    }
    setMemberSuccess('Member added.');
    setMemberToAdd('');
    router.refresh();
  }

  async function removeMember(memberId: string) {
    setMemberError(null);
    setMemberSuccess(null);
    setSavingMember(true);
    const response = await fetch(
      `/api/v1/groups/${group.id}/members?userId=${encodeURIComponent(memberId)}`,
      { method: 'DELETE' }
    );
    setSavingMember(false);
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      setMemberError(payload?.error?.message ?? 'Could not remove the member.');
      return;
    }
    setMemberSuccess('Member removed.');
    router.refresh();
  }

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessageError(null);
    setSending(true);
    const response = await fetch(`/api/v1/groups/${group.id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body }),
    });
    setSending(false);
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      setMessageError(payload?.error?.message ?? 'Could not send the message.');
      return;
    }
    setBody('');
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="About this group"
          action={
            <div className="flex items-center gap-2">
              <Badge tone={group.isArchived ? 'slate' : 'green'}>
                {group.isArchived ? 'archived' : 'active'}
              </Badge>
              {group.canManage && !editing ? (
                <Button variant="secondary" size="sm" onClick={startEditing}>
                  Edit
                </Button>
              ) : null}
            </div>
          }
        />
        <Feedback error={groupError} success={groupSuccess} />

        {editing ? (
          <form onSubmit={saveGroup} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="edit-group-name">Name</Label>
                <Input
                  id="edit-group-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="edit-group-subject">Subject</Label>
                <select
                  id="edit-group-subject"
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
                <Label htmlFor="edit-group-section">Section</Label>
                <select
                  id="edit-group-section"
                  value={sectionId}
                  onChange={(event) => setSectionId(event.target.value)}
                  className={selectClass}
                >
                  <option value="">No section</option>
                  {sections.map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.className} — {section.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="edit-group-description">Description</Label>
                <textarea
                  id="edit-group-description"
                  rows={2}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className={textareaClass}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={isArchived}
                onChange={(event) => setIsArchived(event.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Archive this group (keeps history, stops new posts)
            </label>
            <div className="flex gap-2">
              <Button type="submit" disabled={savingGroup}>
                Save
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setEditing(false)}
                disabled={savingGroup}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <>
            <p className="text-sm text-slate-700">{group.description || 'No description yet.'}</p>
            <dl className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Subject</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {group.subjectName ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Section</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {group.sectionName ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Created</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {formatDate(group.createdAt)}
                </dd>
              </div>
            </dl>
          </>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader
              title="Discussion"
              description={
                group.isArchived
                  ? 'This group is archived and read-only.'
                  : 'Ask questions, share notes, and revise together.'
              }
            />
            <div className="max-h-[32rem] space-y-4 overflow-y-auto pr-1">
              {group.messages.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No messages yet — start the conversation.
                </p>
              ) : (
                group.messages.map((message) => (
                  <div key={message.id} className="flex gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-royal-50 text-xs font-semibold text-royal-700">
                      {initials(message.authorName ?? '?')}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm">
                        <span className="font-medium text-slate-900">
                          {message.authorName ?? 'Former member'}
                        </span>
                        <span className="ml-2 text-xs text-slate-500">
                          {formatDateTime(message.createdAt)}
                        </span>
                      </p>
                      <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                        {message.body}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <Feedback error={messageError} success={null} />
            {group.isArchived ? null : (
              <form onSubmit={send} className="mt-4 flex items-end gap-2">
                <div className="flex-1">
                  <Label htmlFor="group-message">Message</Label>
                  <Input
                    id="group-message"
                    value={body}
                    onChange={(event) => setBody(event.target.value)}
                    placeholder="Write a message…"
                    required
                  />
                </div>
                <Button type="submit" disabled={sending}>
                  Send
                </Button>
              </form>
            )}
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader
              title={`Members (${group.members.length})`}
              description={group.canManage ? 'Manage who can read and post.' : undefined}
            />
            {group.canManage ? (
              <>
                <Feedback error={memberError} success={memberSuccess} />
                <form onSubmit={addMember} className="mb-4 flex items-end gap-2">
                  <div className="flex-1">
                    <Label htmlFor="new-member">Add a member</Label>
                    <select
                      id="new-member"
                      value={memberToAdd}
                      onChange={(event) => setMemberToAdd(event.target.value)}
                      className={selectClass}
                    >
                      <option value="">Choose a person</option>
                      {available.map((candidate) => (
                        <option key={candidate.id} value={candidate.id}>
                          {candidate.fullName} (@{candidate.username})
                        </option>
                      ))}
                    </select>
                  </div>
                  <Button type="submit" size="sm" disabled={savingMember || !memberToAdd}>
                    Add
                  </Button>
                </form>
              </>
            ) : null}
            <ul className="divide-y divide-slate-100">
              {group.members.length === 0 ? (
                <li className="py-6 text-center text-sm text-slate-500">No members yet.</li>
              ) : (
                group.members.map((member) => (
                  <li
                    key={member.userId}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                        {initials(member.fullName)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {member.fullName}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          @{member.username}
                          {member.roles.length > 0 ? ` · ${member.roles.join(', ')}` : ''}
                        </p>
                      </div>
                    </div>
                    {group.canManage ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void removeMember(member.userId)}
                        disabled={savingMember}
                      >
                        Remove
                      </Button>
                    ) : null}
                  </li>
                ))
              )}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
