'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookMarked, CheckCircle2, GraduationCap, Pencil, Plus, School, X } from 'lucide-react';
import type {
  AcademicClassRow,
  AcademicSectionRow,
  AcademicSubjectRow,
  TeacherOption,
} from '@/lib/data/academics';
import type { CampusOption } from '@/lib/data/users';
import { Badge, Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

const selectClass =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

type Tab = 'classes' | 'sections' | 'subjects';

export function AcademicsManager({
  classes,
  sections,
  subjects,
  teachers,
  campuses,
  campusLocked,
  canManage,
  yearName,
}: {
  classes: AcademicClassRow[];
  sections: AcademicSectionRow[];
  subjects: AcademicSubjectRow[];
  teachers: TeacherOption[];
  campuses: CampusOption[];
  campusLocked: boolean;
  canManage: boolean;
  yearName: string | null;
}) {
  const [tab, setTab] = useState<Tab>('classes');

  const tabs: { key: Tab; label: string; icon: typeof School; count: number }[] = [
    { key: 'classes', label: 'Classes', icon: School, count: classes.length },
    { key: 'sections', label: 'Sections', icon: GraduationCap, count: sections.length },
    { key: 'subjects', label: 'Subjects', icon: BookMarked, count: subjects.length },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {tabs.map((entry) => {
          const Icon = entry.icon;
          const active = tab === entry.key;
          return (
            <button
              key={entry.key}
              type="button"
              onClick={() => setTab(entry.key)}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? 'bg-royal-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-royal-50'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {entry.label}
              <span
                className={`rounded-full px-1.5 text-xs ${active ? 'bg-white/20' : 'bg-slate-100'}`}
              >
                {entry.count}
              </span>
            </button>
          );
        })}
      </div>

      {tab === 'classes' ? <ClassesPanel classes={classes} canManage={canManage} /> : null}
      {tab === 'sections' ? (
        <SectionsPanel
          classes={classes}
          sections={sections}
          teachers={teachers}
          campuses={campuses}
          campusLocked={campusLocked}
          canManage={canManage}
          yearName={yearName}
        />
      ) : null}
      {tab === 'subjects' ? <SubjectsPanel subjects={subjects} canManage={canManage} /> : null}
    </div>
  );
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
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-brand-green-200 bg-brand-green-50 px-3 py-2 text-sm text-brand-green-800">
          <CheckCircle2 className="h-4 w-4" aria-hidden />
          {success}
        </div>
      ) : null}
    </>
  );
}

function ClassesPanel({ classes, canManage }: { classes: AcademicClassRow[]; canManage: boolean }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [level, setLevel] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function send(payload: { name: string; level?: number }, id?: string) {
    setError(null);
    setSuccess(null);
    setSaving(true);
    const response = await fetch(
      id ? `/api/v1/academics/classes/${id}` : '/api/v1/academics/classes',
      {
        method: id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    setSaving(false);
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not save the class.');
      return false;
    }
    return true;
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    const levelNumber = Number(level);
    if (!name.trim() || !levelNumber) {
      setError('Name and level are required.');
      return;
    }
    if (await send({ name: name.trim(), level: levelNumber })) {
      setSuccess('Class created.');
      setName('');
      setLevel('');
      router.refresh();
    }
  }

  async function saveEdit(id: string) {
    if (!editName.trim()) return;
    if (await send({ name: editName.trim() }, id)) {
      setSuccess('Class renamed.');
      setEditingId(null);
      router.refresh();
    }
  }

  return (
    <Card>
      <CardHeader title="Classes" description="One row per grade level (unique per school)." />
      <Feedback error={error} success={success} />

      {canManage ? (
        <form onSubmit={create} className="mb-4 flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-56">
            <Label htmlFor="class-name">Name</Label>
            <Input
              id="class-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Class 6"
            />
          </div>
          <div className="w-full sm:w-32">
            <Label htmlFor="class-level">Level (1–12)</Label>
            <Input
              id="class-level"
              type="number"
              min={1}
              max={12}
              value={level}
              onChange={(event) => setLevel(event.target.value)}
              placeholder="6"
            />
          </div>
          <Button type="submit" disabled={saving}>
            <Plus className="h-4 w-4" aria-hidden />
            Add class
          </Button>
        </form>
      ) : null}

      <div className="table-scroll overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
              <th className="px-4 py-3 font-semibold">Class</th>
              <th className="px-4 py-3 text-right font-semibold">Level</th>
              <th className="hidden px-4 py-3 text-right font-semibold sm:table-cell">Sections</th>
              <th className="hidden px-4 py-3 text-right font-semibold sm:table-cell">Students</th>
              {canManage ? <th className="px-4 py-3 font-semibold" /> : null}
            </tr>
          </thead>
          <tbody>
            {classes.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                  No classes yet.
                </td>
              </tr>
            ) : (
              classes.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                >
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {editingId === row.id ? (
                      <Input
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                        className="max-w-48"
                        aria-label="Class name"
                      />
                    ) : (
                      row.name
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">{row.level}</td>
                  <td className="hidden px-4 py-3 text-right text-slate-600 sm:table-cell">
                    {row.sectionCount}
                  </td>
                  <td className="hidden px-4 py-3 text-right text-slate-600 sm:table-cell">
                    {row.studentCount}
                  </td>
                  {canManage ? (
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        {editingId === row.id ? (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void saveEdit(row.id)}
                              disabled={saving}
                            >
                              Save
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>
                              <X className="h-3.5 w-3.5" aria-hidden />
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingId(row.id);
                              setEditName(row.name);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden />
                            Rename
                          </Button>
                        )}
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function SectionsPanel({
  classes,
  sections,
  teachers,
  campuses,
  campusLocked,
  canManage,
  yearName,
}: {
  classes: AcademicClassRow[];
  sections: AcademicSectionRow[];
  teachers: TeacherOption[];
  campuses: CampusOption[];
  campusLocked: boolean;
  canManage: boolean;
  yearName: string | null;
}) {
  const router = useRouter();
  const campusById = new Map(campuses.map((campus) => [campus.id, campus]));
  const emptyForm = { classId: '', name: '', capacity: '30', classTeacherId: '', campusId: '' };
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function startEdit(row: AcademicSectionRow) {
    setEditingId(row.id);
    setForm({
      classId: row.classId,
      name: row.name,
      capacity: String(row.capacity),
      classTeacherId: row.classTeacherId ?? '',
      campusId: row.campusId ?? '',
    });
    setError(null);
    setSuccess(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!editingId && !form.classId) {
      setError('Choose a class.');
      return;
    }
    if (!form.name.trim() || !Number(form.capacity)) {
      setError('Section name and capacity are required.');
      return;
    }

    setSaving(true);
    const response = await fetch(
      editingId ? `/api/v1/academics/sections/${editingId}` : '/api/v1/academics/sections',
      {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editingId
            ? {
                campusId: form.campusId,
                name: form.name.trim(),
                capacity: Number(form.capacity),
                classTeacherId: form.classTeacherId,
              }
            : {
                campusId: form.campusId,
                classId: form.classId,
                name: form.name.trim(),
                capacity: Number(form.capacity),
                classTeacherId: form.classTeacherId,
              }
        ),
      }
    );
    setSaving(false);
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not save the section.');
      return;
    }
    setSuccess(editingId ? 'Section updated.' : 'Section created.');
    setEditingId(null);
    setForm(emptyForm);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader
        title="Sections"
        description={`Sections for ${yearName ?? 'the current academic year'}.`}
        action={
          editingId ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setEditingId(null);
                setForm(emptyForm);
              }}
            >
              <X className="h-3.5 w-3.5" aria-hidden />
              Cancel edit
            </Button>
          ) : undefined
        }
      />
      <Feedback error={error} success={success} />

      {canManage ? (
        <form onSubmit={submit} className="mb-4 grid gap-3 sm:grid-cols-4">
          {!campusLocked && campuses.length > 0 ? (
            <div>
              <Label htmlFor="section-campus">Campus</Label>
              <select
                id="section-campus"
                value={form.campusId}
                onChange={(event) => setForm((prev) => ({ ...prev, campusId: event.target.value }))}
                className={selectClass}
              >
                <option value="">Shared (all campuses)</option>
                {campuses.map((campus) => (
                  <option key={campus.id} value={campus.id}>
                    {campus.code} — {campus.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div>
            <Label htmlFor="section-class">Class</Label>
            <select
              id="section-class"
              value={form.classId}
              onChange={(event) => setForm((prev) => ({ ...prev, classId: event.target.value }))}
              className={selectClass}
              disabled={Boolean(editingId)}
            >
              <option value="">Choose…</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="section-name">Name</Label>
            <Input
              id="section-name"
              value={form.name}
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
              placeholder="A"
            />
          </div>
          <div>
            <Label htmlFor="section-capacity">Capacity</Label>
            <Input
              id="section-capacity"
              type="number"
              min={1}
              max={100}
              value={form.capacity}
              onChange={(event) => setForm((prev) => ({ ...prev, capacity: event.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="section-teacher">Class teacher</Label>
            <select
              id="section-teacher"
              value={form.classTeacherId}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, classTeacherId: event.target.value }))
              }
              className={selectClass}
            >
              <option value="">None</option>
              {teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.fullName}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <Button type="submit" disabled={saving}>
              {editingId ? (
                'Save changes'
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden />
                  Add section
                </>
              )}
            </Button>
          </div>
        </form>
      ) : null}

      <div className="table-scroll overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
              <th className="px-4 py-3 font-semibold">Section</th>
              <th className="hidden px-4 py-3 font-semibold sm:table-cell">Class teacher</th>
              <th className="px-4 py-3 text-right font-semibold">Enrolled</th>
              <th className="hidden px-4 py-3 text-right font-semibold sm:table-cell">Capacity</th>
              {canManage ? <th className="px-4 py-3 font-semibold" /> : null}
            </tr>
          </thead>
          <tbody>
            {sections.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                  No sections yet.
                </td>
              </tr>
            ) : (
              sections.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                >
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">
                      {row.className} — {row.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {row.campusId && campusById.has(row.campusId)
                        ? `${campusById.get(row.campusId)?.code} campus only`
                        : 'All campuses'}
                    </p>
                  </td>
                  <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                    {row.classTeacherName ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Badge tone={row.studentCount > row.capacity ? 'red' : 'slate'}>
                      {row.studentCount}
                    </Badge>
                  </td>
                  <td className="hidden px-4 py-3 text-right text-slate-600 sm:table-cell">
                    {row.capacity}
                  </td>
                  {canManage ? (
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        <Button variant="ghost" size="sm" onClick={() => startEdit(row)}>
                          <Pencil className="h-3.5 w-3.5" aria-hidden />
                          Edit
                        </Button>
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function SubjectsPanel({
  subjects,
  canManage,
}: {
  subjects: AcademicSubjectRow[];
  canManage: boolean;
}) {
  const router = useRouter();
  const emptyForm = { code: '', name: '', description: '' };
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function startEdit(row: AcademicSubjectRow) {
    setEditingId(row.id);
    setForm({ code: row.code, name: row.name, description: row.description ?? '' });
    setIsActive(row.isActive);
    setError(null);
    setSuccess(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!form.code.trim() || !form.name.trim()) {
      setError('Subject code and name are required.');
      return;
    }

    setSaving(true);
    const response = await fetch(
      editingId ? `/api/v1/academics/subjects/${editingId}` : '/api/v1/academics/subjects',
      {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editingId
            ? { name: form.name.trim(), description: form.description, isActive }
            : {
                code: form.code.trim(),
                name: form.name.trim(),
                description: form.description,
              }
        ),
      }
    );
    setSaving(false);
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not save the subject.');
      return;
    }
    setSuccess(editingId ? 'Subject updated.' : 'Subject created.');
    setEditingId(null);
    setForm(emptyForm);
    setIsActive(true);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader
        title="Subjects"
        description="Catalogue shared across classes."
        action={
          editingId ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setEditingId(null);
                setForm(emptyForm);
              }}
            >
              <X className="h-3.5 w-3.5" aria-hidden />
              Cancel edit
            </Button>
          ) : undefined
        }
      />
      <Feedback error={error} success={success} />

      {canManage ? (
        <form onSubmit={submit} className="mb-4 grid gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="subject-code">Code</Label>
            <Input
              id="subject-code"
              value={form.code}
              onChange={(event) => setForm((prev) => ({ ...prev, code: event.target.value }))}
              placeholder="MATH"
              disabled={Boolean(editingId)}
            />
          </div>
          <div>
            <Label htmlFor="subject-name">Name</Label>
            <Input
              id="subject-name"
              value={form.name}
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
              placeholder="Mathematics"
            />
          </div>
          <div>
            <Label htmlFor="subject-description">Description</Label>
            <Input
              id="subject-description"
              value={form.description}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, description: event.target.value }))
              }
              placeholder="Optional"
            />
          </div>
          {editingId ? (
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-royal-600 focus:ring-bright-600"
              />
              Active
            </label>
          ) : null}
          <div className={editingId ? 'sm:col-span-2 sm:flex sm:justify-end' : 'sm:col-span-3'}>
            <Button type="submit" disabled={saving}>
              {editingId ? (
                'Save changes'
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden />
                  Add subject
                </>
              )}
            </Button>
          </div>
        </form>
      ) : null}

      <div className="table-scroll overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
              <th className="px-4 py-3 font-semibold">Subject</th>
              <th className="px-4 py-3 font-semibold">Code</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              {canManage ? <th className="px-4 py-3 font-semibold" /> : null}
            </tr>
          </thead>
          <tbody>
            {subjects.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                  No subjects yet.
                </td>
              </tr>
            ) : (
              subjects.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                >
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{row.name}</p>
                    {row.description ? (
                      <p className="text-xs text-slate-500">{row.description}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{row.code}</td>
                  <td className="px-4 py-3">
                    <Badge tone={row.isActive ? 'green' : 'slate'}>
                      {row.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </td>
                  {canManage ? (
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        <Button variant="ghost" size="sm" onClick={() => startEdit(row)}>
                          <Pencil className="h-3.5 w-3.5" aria-hidden />
                          Edit
                        </Button>
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
