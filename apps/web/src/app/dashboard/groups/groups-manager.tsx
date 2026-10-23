'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge, Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { formatDateTime } from '@jeb/shared/utils';
import type { GroupRow } from '@/lib/data/groups';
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

export function GroupsManager({
  groups,
  canCreate,
  subjects,
  sections,
}: {
  groups: GroupRow[];
  canCreate: boolean;
  subjects: SubjectOption[];
  sections: SectionOption[];
}) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    const response = await fetch('/api/v1/groups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description, subjectId, sectionId }),
    });
    setSaving(false);
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not create the study group.');
      return;
    }
    setSuccess('Study group created. Add members from the group page.');
    setName('');
    setDescription('');
    setSubjectId('');
    setSectionId('');
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {canCreate ? (
        <Card>
          <CardHeader
            title="New study group"
            description="Create a space for a class, subject, or revision circle."
          />
          <Feedback error={error} success={success} />
          <form onSubmit={create} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="group-name">Name</Label>
                <Input
                  id="group-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="FSc Physics — Revision Circle"
                  required
                />
              </div>
              <div>
                <Label htmlFor="group-subject">Subject</Label>
                <select
                  id="group-subject"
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
                <Label htmlFor="group-section">Section</Label>
                <select
                  id="group-section"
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
                <Label htmlFor="group-description">Description</Label>
                <textarea
                  id="group-description"
                  rows={2}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className={textareaClass}
                  placeholder="What will this group discuss?"
                />
              </div>
            </div>
            <Button type="submit" disabled={saving}>
              Create study group
            </Button>
          </form>
        </Card>
      ) : null}

      <Card>
        <CardHeader
          title="Groups"
          description="Open a group to read the discussion and manage its members."
        />
        <div className="table-scroll overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-3 font-semibold">Group</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Focus</th>
                <th className="px-4 py-3 text-right font-semibold">Members</th>
                <th className="hidden px-4 py-3 text-right font-semibold sm:table-cell">
                  Messages
                </th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Last activity</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {groups.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No study groups yet.
                  </td>
                </tr>
              ) : (
                groups.map((group) => (
                  <tr
                    key={group.id}
                    className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{group.name}</p>
                      {group.description ? (
                        <p className="max-w-xs truncate text-xs text-slate-500">
                          {group.description}
                        </p>
                      ) : null}
                      <p className="mt-0.5 text-xs text-slate-500 sm:hidden">
                        {[group.subjectName, group.sectionName].filter(Boolean).join(' · ') ||
                          'General'}{' '}
                        · {group.messageCount} message{group.messageCount === 1 ? '' : 's'}
                      </p>
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                      {[group.subjectName, group.sectionName].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">{group.memberCount}</td>
                    <td className="hidden px-4 py-3 text-right text-slate-600 sm:table-cell">
                      {group.messageCount}
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                      {group.lastMessageAt ? formatDateTime(group.lastMessageAt) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={group.isArchived ? 'slate' : 'green'}>
                        {group.isArchived ? 'archived' : 'active'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/dashboard/groups/${group.id}`}
                        className="rounded-lg px-3 py-1.5 text-sm font-medium text-royal-700 hover:bg-royal-50"
                      >
                        Open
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
