'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Pencil, Plus, Search, Send, Trash2, X } from 'lucide-react';
import { formatDate } from '@jeb/shared/utils';
import type { AnnouncementRow } from '@/lib/data/announcements';
import type { ClassOption, SectionOption } from '@/lib/data/reference';
import { announcementStatusInfo, audienceLabel } from '@/lib/communication-labels';
import { Badge, Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

const textareaClass =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

interface FormState {
  title: string;
  body: string;
  classId: string;
  sectionId: string;
  expiresAt: string;
  isPublished: boolean;
}

const emptyForm: FormState = {
  title: '',
  body: '',
  classId: '',
  sectionId: '',
  expiresAt: '',
  isPublished: true,
};

export function AnnouncementsManager({
  rows,
  classes,
  sections,
}: {
  rows: AnnouncementRow[];
  classes: ClassOption[];
  sections: SectionOption[];
}) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [working, setWorking] = useState<string | null>(null);

  const sectionOptions = sections.filter((section) => section.classId === form.classId);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (term && !row.title.toLowerCase().includes(term)) return false;
      const info = announcementStatusInfo(row).label.toLowerCase();
      if (status !== 'all' && info !== status) return false;
      return true;
    });
  }, [rows, search, status]);

  function startEdit(row: AnnouncementRow) {
    setEditingId(row.id);
    setForm({
      title: row.title,
      body: row.body,
      classId: row.classId ?? '',
      sectionId: row.sectionId ?? '',
      expiresAt: row.expiresAt ? row.expiresAt.slice(0, 10) : '',
      isPublished: row.isPublished,
    });
    setError(null);
    setSuccess(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!form.title.trim() || !form.body.trim()) {
      setError('Title and message are required.');
      return;
    }
    if (form.sectionId && !form.classId) {
      setError('Choose a class before picking a section.');
      return;
    }

    setSaving(true);
    const response = await fetch(
      editingId
        ? `/api/v1/communication/announcements/${editingId}`
        : '/api/v1/communication/announcements',
      {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title,
          body: form.body,
          classId: form.classId,
          sectionId: form.sectionId,
          expiresAt: form.expiresAt,
          isPublished: form.isPublished,
        }),
      }
    );
    setSaving(false);

    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not save the announcement.');
      return;
    }

    setSuccess(editingId ? 'Announcement updated.' : 'Announcement created.');
    resetForm();
    router.refresh();
  }

  async function togglePublish(row: AnnouncementRow) {
    setWorking(row.id);
    await fetch(`/api/v1/communication/announcements/${row.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: row.title,
        body: row.body,
        classId: row.classId ?? '',
        sectionId: row.sectionId ?? '',
        expiresAt: row.expiresAt ? row.expiresAt.slice(0, 10) : '',
        isPublished: !row.isPublished,
      }),
    });
    setWorking(null);
    router.refresh();
  }

  async function remove(row: AnnouncementRow) {
    if (!window.confirm(`Delete “${row.title}”?`)) return;
    setWorking(row.id);
    await fetch(`/api/v1/communication/announcements/${row.id}`, { method: 'DELETE' });
    setWorking(null);
    if (editingId === row.id) resetForm();
    router.refresh();
  }

  const selectClass =
    'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title={editingId ? 'Edit announcement' : 'New announcement'}
          description="Leave the class empty to reach the whole school."
          action={
            editingId ? (
              <Button variant="ghost" size="sm" onClick={resetForm}>
                <X className="h-3.5 w-3.5" aria-hidden />
                Cancel edit
              </Button>
            ) : undefined
          }
        />

        {error ? (
          <div
            role="alert"
            className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        ) : null}

        {success ? (
          <div className="mb-3 flex items-center gap-2 rounded-lg border border-brand-green-200 bg-brand-green-50 px-3 py-2 text-sm text-brand-green-800">
            <CheckCircle2 className="h-4 w-4" aria-hidden />
            {success}
          </div>
        ) : null}

        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="announcement-title">Title</Label>
            <Input
              id="announcement-title"
              value={form.title}
              onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
              placeholder="e.g. Parent-teacher meeting on Friday"
              maxLength={160}
            />
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="announcement-body">Message</Label>
            <textarea
              id="announcement-body"
              value={form.body}
              onChange={(event) => setForm((prev) => ({ ...prev, body: event.target.value }))}
              rows={4}
              maxLength={2000}
              placeholder="Write the announcement…"
              className={textareaClass}
            />
          </div>

          <div>
            <Label htmlFor="announcement-class">Class</Label>
            <select
              id="announcement-class"
              value={form.classId}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, classId: event.target.value, sectionId: '' }))
              }
              className={selectClass}
            >
              <option value="">Whole school</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="announcement-section">Section</Label>
            <select
              id="announcement-section"
              value={form.sectionId}
              onChange={(event) => setForm((prev) => ({ ...prev, sectionId: event.target.value }))}
              className={selectClass}
              disabled={!form.classId}
            >
              <option value="">Entire class</option>
              {sectionOptions.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="announcement-expires">Expires on (optional)</Label>
            <Input
              id="announcement-expires"
              type="date"
              value={form.expiresAt}
              onChange={(event) => setForm((prev) => ({ ...prev, expiresAt: event.target.value }))}
            />
          </div>

          <div className="flex items-end justify-between gap-3">
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, isPublished: event.target.checked }))
                }
                className="h-4 w-4 rounded border-slate-300 text-royal-600 focus:ring-bright-600"
              />
              Publish now
            </label>
            <Button type="submit" disabled={saving}>
              {editingId ? (
                <Send className="h-4 w-4" aria-hidden />
              ) : (
                <Plus className="h-4 w-4" aria-hidden />
              )}
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create'}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search announcements"
              className="pl-9"
              aria-label="Search announcements"
            />
          </div>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:w-40"
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="expired">Expired</option>
          </select>
          <span className="text-sm text-slate-500">
            {filtered.length} announcement{filtered.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="table-scroll overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-3 font-semibold">Announcement</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Audience</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Expires</th>
                <th className="px-4 py-3 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    No announcements found.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => {
                  const info = announcementStatusInfo(row);
                  return (
                    <tr
                      key={row.id}
                      className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{row.title}</p>
                        <p className="max-w-96 truncate text-xs text-slate-500">{row.body}</p>
                        <p className="mt-1 text-xs text-slate-500 sm:hidden">
                          {audienceLabel(row)} ·{' '}
                          {row.expiresAt ? `Expires ${formatDate(row.expiresAt)}` : 'No expiry'}
                        </p>
                      </td>
                      <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                        {audienceLabel(row)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={info.tone}>{info.label}</Badge>
                      </td>
                      <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                        {row.expiresAt ? formatDate(row.expiresAt) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label="Edit announcement"
                            onClick={() => startEdit(row)}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden />
                            <span className="hidden sm:inline">Edit</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={
                              row.isPublished ? 'Unpublish announcement' : 'Publish announcement'
                            }
                            onClick={() => void togglePublish(row)}
                            disabled={working !== null}
                          >
                            <Send className="h-3.5 w-3.5" aria-hidden />
                            <span className="hidden sm:inline">
                              {row.isPublished ? 'Unpublish' : 'Publish'}
                            </span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label="Delete announcement"
                            onClick={() => void remove(row)}
                            disabled={working !== null}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-500" aria-hidden />
                            <span className="hidden sm:inline">Delete</span>
                          </Button>
                        </div>
                      </td>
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
