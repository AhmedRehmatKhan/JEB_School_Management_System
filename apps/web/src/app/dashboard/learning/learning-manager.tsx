'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Download, Eye, EyeOff, Search, Trash2, Upload } from 'lucide-react';
import { formatDate } from '@jeb/shared/utils';
import type { LearningResourceRow } from '@/lib/data/learning';
import type { ClassOption, SubjectOption } from '@/lib/data/reference';
import { createClient } from '@/lib/supabase/client';
import { formatFileSize } from '@/lib/learning-labels';
import { Badge, Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

const MAX_FILE_SIZE = 104_857_600;

interface Filters {
  classId: string;
  subjectId: string;
  search: string;
}

export function LearningManager({
  rows,
  classes,
  subjects,
  canPublish,
  filters,
}: {
  rows: LearningResourceRow[];
  classes: ClassOption[];
  subjects: SubjectOption[];
  canPublish: boolean;
  filters: Filters;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(filters.search);

  function navigate(overrides: Partial<Filters>) {
    const next = { ...filters, search, ...overrides };
    const query = new URLSearchParams();
    if (next.search) query.set('search', next.search);
    if (next.classId) query.set('classId', next.classId);
    if (next.subjectId) query.set('subjectId', next.subjectId);
    const qs = query.toString();
    router.push(`/dashboard/learning${qs ? `?${qs}` : ''}`);
  }

  const selectClass =
    'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

  return (
    <div className="space-y-4">
      {canPublish ? <UploadCard classes={classes} subjects={subjects} /> : null}

      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              navigate({ search: search.trim() });
            }}
            className="flex flex-1 items-end gap-2"
            role="search"
          >
            <div className="w-full sm:max-w-xs">
              <Label htmlFor="learning-search">Search</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="learning-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Resource title"
                  className="pl-9"
                />
              </div>
            </div>
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>

          <div className="w-full sm:w-40">
            <Label htmlFor="learning-class">Class</Label>
            <select
              id="learning-class"
              value={filters.classId}
              onChange={(event) => navigate({ classId: event.target.value })}
              className={selectClass}
            >
              <option value="">All</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-44">
            <Label htmlFor="learning-subject">Subject</Label>
            <select
              id="learning-subject"
              value={filters.subjectId}
              onChange={(event) => navigate({ subjectId: event.target.value })}
              className={selectClass}
            >
              <option value="">All</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="table-scroll overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-3 font-semibold">Resource</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Class</th>
                <th className="hidden px-4 py-3 text-right font-semibold sm:table-cell">Size</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Uploaded</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No learning resources found.
                  </td>
                </tr>
              ) : (
                rows.map((row) => <ResourceRow key={row.id} row={row} canPublish={canPublish} />)
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-200 px-4 py-3 text-sm text-slate-500">
          {rows.length} resource{rows.length === 1 ? '' : 's'}
        </div>
      </Card>
    </div>
  );
}

function ResourceRow({ row, canPublish }: { row: LearningResourceRow; canPublish: boolean }) {
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function togglePublish() {
    setError(null);
    setWorking(true);
    const response = await fetch(`/api/v1/learning/resources/${row.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: row.title,
        description: row.description ?? undefined,
        subjectId: row.subjectId ?? '',
        isPublished: !row.isPublished,
      }),
    });
    setWorking(false);

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.error?.message ?? 'Could not update the resource.');
      return;
    }
    router.refresh();
  }

  async function remove() {
    if (!window.confirm(`Delete “${row.title}”? The file will be removed.`)) return;
    setError(null);
    setWorking(true);

    const response = await fetch(`/api/v1/learning/resources/${row.id}`, { method: 'DELETE' });
    setWorking(false);

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.error?.message ?? 'Could not delete the resource.');
      return;
    }
    router.refresh();
  }

  return (
    <tr className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80">
      <td className="px-4 py-3">
        <a
          href={`/api/v1/learning/resources/${row.id}/download`}
          className="font-medium text-royal-700 hover:underline"
        >
          {row.title}
        </a>
        <p className="max-w-72 truncate text-xs text-slate-500">{row.fileName}</p>
        <p className="mt-0.5 text-xs text-slate-500 sm:hidden">
          {row.className ?? 'All classes'}
          {row.subjectName ? ` · ${row.subjectName}` : ''}
        </p>
        {error ? <p className="text-xs text-red-600">{error}</p> : null}
      </td>
      <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
        {row.className ?? 'All classes'}
        {row.subjectName ? <p className="text-xs text-slate-500">{row.subjectName}</p> : null}
      </td>
      <td className="hidden px-4 py-3 text-right text-slate-600 sm:table-cell">
        {formatFileSize(row.fileSize)}
      </td>
      <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
        {formatDate(row.createdAt)}
        {row.uploaderName ? <p className="text-xs text-slate-500">{row.uploaderName}</p> : null}
      </td>
      <td className="px-4 py-3">
        <Badge tone={row.isPublished ? 'green' : 'amber'}>
          {row.isPublished ? 'Published' : 'Draft'}
        </Badge>
      </td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-1">
          <a href={`/api/v1/learning/resources/${row.id}/download`} className="hidden sm:block">
            <Button variant="ghost" size="sm">
              <Download className="h-3.5 w-3.5" aria-hidden />
              Download
            </Button>
          </a>
          {canPublish ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void togglePublish()}
                disabled={working}
              >
                {row.isPublished ? (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <Eye className="h-3.5 w-3.5" aria-hidden />
                )}
                {row.isPublished ? 'Unpublish' : 'Publish'}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void remove()} disabled={working}>
                <Trash2 className="h-3.5 w-3.5 text-red-500" aria-hidden />
                Delete
              </Button>
            </>
          ) : null}
        </div>
      </td>
    </tr>
  );
}

function UploadCard({ classes, subjects }: { classes: ClassOption[]; subjects: SubjectOption[] }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!file) {
      setError('Choose a file to upload.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError('Files must be 100 MB or smaller.');
      return;
    }

    const resourceTitle = title.trim() || file.name;
    const extension = file.name.includes('.') ? file.name.split('.').pop() : undefined;
    const path = `resources/${crypto.randomUUID()}${extension ? `.${extension}` : ''}`;

    setSaving(true);
    const supabase = createClient();
    const { error: uploadError } = await supabase.storage
      .from('learning-resources')
      .upload(path, file, { contentType: file.type || undefined });

    if (uploadError) {
      setSaving(false);
      setError(`Upload failed: ${uploadError.message}`);
      return;
    }

    const response = await fetch('/api/v1/learning/resources', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        classId,
        subjectId,
        title: resourceTitle,
        description: description.trim() || undefined,
        filePath: path,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || undefined,
        isPublished,
      }),
    });

    const body = await response.json().catch(() => null);
    setSaving(false);

    if (!response.ok) {
      await supabase.storage.from('learning-resources').remove([path]);
      setError(body?.error?.message ?? 'Could not save the resource.');
      return;
    }

    setSuccess(`Uploaded “${resourceTitle}”.`);
    setFile(null);
    setTitle('');
    setDescription('');
    router.refresh();
  }

  const selectClass =
    'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

  return (
    <Card>
      <CardHeader title="Upload resource" description="Files up to 100 MB (video, PDF, images)." />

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
          <Label htmlFor="resource-file">File</Label>
          <input
            id="resource-file"
            type="file"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-royal-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-royal-700"
            required
          />
        </div>

        <div>
          <Label htmlFor="resource-title">Title</Label>
          <Input
            id="resource-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Defaults to the file name"
          />
        </div>

        <div>
          <Label htmlFor="resource-class">Class</Label>
          <select
            id="resource-class"
            value={classId}
            onChange={(event) => setClassId(event.target.value)}
            className={selectClass}
          >
            <option value="">All classes</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <Label htmlFor="resource-subject">Subject</Label>
          <select
            id="resource-subject"
            value={subjectId}
            onChange={(event) => setSubjectId(event.target.value)}
            className={selectClass}
          >
            <option value="">None</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <Label htmlFor="resource-description">Description</Label>
          <Input
            id="resource-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Optional"
          />
        </div>

        <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex min-h-11 items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(event) => setIsPublished(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-royal-600 focus:ring-bright-600"
            />
            Publish immediately
          </label>
          <Button type="submit" disabled={saving || !file} className="w-full sm:w-auto">
            <Upload className="h-4 w-4" aria-hidden />
            {saving ? 'Uploading…' : 'Upload resource'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
