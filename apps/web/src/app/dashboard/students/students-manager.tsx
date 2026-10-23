'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, UserPlus, ChevronLeft, ChevronRight } from 'lucide-react';
import { STUDENT_STATUSES, type StudentStatus } from '@jeb/shared/constants';
import type { SectionOption, ClassOption } from '@/lib/data/reference';
import type { StudentListResult } from '@/lib/data/students';
import { Badge, Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

interface Permissions {
  create: boolean;
  update: boolean;
}

interface Filters {
  search: string;
  status: string;
  classId: string;
  sectionId: string;
}

const statusTone: Record<StudentStatus, 'green' | 'slate' | 'red'> = {
  active: 'green',
  inactive: 'slate',
  withdrawn: 'red',
};

export function StudentsManager({
  initialData,
  classes,
  sections,
  yearName,
  permissions,
  filters,
}: {
  initialData: StudentListResult;
  classes: ClassOption[];
  sections: SectionOption[];
  yearName: string | null;
  permissions: Permissions;
  filters: Filters;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(filters.search);
  const [status, setStatus] = useState(filters.status);
  const [classId, setClassId] = useState(filters.classId);
  const [sectionId, setSectionId] = useState(filters.sectionId);

  function navigate(overrides: Partial<Filters & { page: string }>) {
    const next = {
      search,
      status,
      classId,
      sectionId,
      page: '1',
      ...overrides,
    };
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (value) query.set(key, value);
    }
    const qs = query.toString();
    router.push(`/dashboard/students${qs ? `?${qs}` : ''}`);
  }

  const sectionsForClass = classId
    ? sections.filter((section) => section.classId === classId)
    : sections;

  return (
    <div className="space-y-4">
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
              <Label htmlFor="student-search">Search</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="student-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Name, code, guardian"
                  className="pl-9"
                />
              </div>
            </div>
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>

          <div className="w-full sm:w-36">
            <Label htmlFor="status-filter">Status</Label>
            <select
              id="status-filter"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                navigate({ status: event.target.value });
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
            >
              <option value="">All</option>
              {STUDENT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {value.charAt(0).toUpperCase() + value.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-36">
            <Label htmlFor="class-filter">Class</Label>
            <select
              id="class-filter"
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                setSectionId('');
                navigate({ classId: event.target.value, sectionId: '' });
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
            >
              <option value="">All</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-40">
            <Label htmlFor="section-filter">Section</Label>
            <select
              id="section-filter"
              value={sectionId}
              onChange={(event) => {
                setSectionId(event.target.value);
                navigate({ sectionId: event.target.value });
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
            >
              <option value="">All</option>
              {sectionsForClass.map((section) => (
                <option key={section.id} value={section.id}>
                  {classId ? section.name : `${section.className} — ${section.name}`}
                </option>
              ))}
            </select>
          </div>

          {permissions.create ? (
            <Link href="/dashboard/students/new" className="w-full sm:ml-auto sm:w-auto">
              <Button variant="primary" className="w-full sm:w-auto">
                <UserPlus className="h-4 w-4" aria-hidden />
                New student
              </Button>
            </Link>
          ) : null}
        </div>
        {yearName ? (
          <p className="mt-3 text-xs text-slate-500">Enrollment filter applies to {yearName}.</p>
        ) : null}
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="divide-y divide-slate-100 sm:hidden">
          {initialData.rows.length === 0 ? (
            <p className="px-4 py-10 text-sm text-slate-500">No students found.</p>
          ) : (
            initialData.rows.map((row) => (
              <Link
                key={row.id}
                href={`/dashboard/students/${row.id}`}
                className="block px-4 py-4 transition-colors hover:bg-paper-50/80"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-royal-700">{row.fullName}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{row.studentCode}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                    <Badge tone={statusTone[row.status]}>{row.status}</Badge>
                    {row.hasAccount ? <Badge tone="royal">login</Badge> : null}
                  </div>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
                      Class
                    </dt>
                    <dd className="mt-0.5 text-slate-700">
                      {row.enrollment
                        ? `${row.enrollment.className} — ${row.enrollment.sectionName}`
                        : 'Not enrolled'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-slate-400">Roll</dt>
                    <dd className="mt-0.5 text-slate-700">
                      {row.enrollment ? row.enrollment.rollNumber : '—'}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
                      Guardian
                    </dt>
                    <dd className="mt-0.5 text-slate-700">
                      {row.guardianName ?? '—'}
                      {row.guardianPhone ? ` · ${row.guardianPhone}` : ''}
                    </dd>
                  </div>
                </dl>
              </Link>
            ))
          )}
        </div>
        <div className="table-scroll hidden overflow-x-auto sm:block">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-3 font-semibold">Student</th>
                <th className="px-4 py-3 font-semibold">Class</th>
                <th className="px-4 py-3 font-semibold">Guardian</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {initialData.rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                    No students found.
                  </td>
                </tr>
              ) : (
                initialData.rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/students/${row.id}`}
                        className="font-medium text-royal-700 hover:underline"
                      >
                        {row.fullName}
                      </Link>
                      <p className="text-xs text-slate-500">{row.studentCode}</p>
                    </td>
                    <td className="px-4 py-3">
                      {row.enrollment ? (
                        <>
                          <p className="text-slate-900">
                            {row.enrollment.className} — {row.enrollment.sectionName}
                          </p>
                          <p className="text-xs text-slate-500">Roll {row.enrollment.rollNumber}</p>
                        </>
                      ) : (
                        <span className="text-slate-400">Not enrolled</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {row.guardianName ? (
                        <>
                          <p className="text-slate-900">{row.guardianName}</p>
                          {row.guardianPhone ? (
                            <p className="text-xs text-slate-500">{row.guardianPhone}</p>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge tone={statusTone[row.status]}>{row.status}</Badge>
                        {row.hasAccount ? <Badge tone="royal">login</Badge> : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>
            {initialData.total} student{initialData.total === 1 ? '' : 's'} · page{' '}
            {initialData.page} of {initialData.totalPages}
          </span>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button
              variant="secondary"
              size="sm"
              disabled={initialData.page <= 1}
              onClick={() => navigate({ page: String(initialData.page - 1) })}
              className="w-full sm:w-auto"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={initialData.page >= initialData.totalPages}
              onClick={() => navigate({ page: String(initialData.page + 1) })}
              className="w-full sm:w-auto"
            >
              Next
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
