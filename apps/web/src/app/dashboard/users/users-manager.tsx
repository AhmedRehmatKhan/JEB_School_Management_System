'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserPlus, KeyRound, Search, Copy, Check, Ban, UserCheck } from 'lucide-react';
import { createUserSchema, type CreateUserInput } from '@jeb/shared/schemas';
import { USERNAME_SUFFIX_BY_ROLE, USER_ROLES, type AccountStatus } from '@jeb/shared/constants';
import type { CampusOption, UserListResult, UserListRow } from '@/lib/data/users';
import { Badge, Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label } from '@/components/ui/input';

interface Permissions {
  create: boolean;
  suspend: boolean;
  resetPassword: boolean;
}

const statusTone: Record<AccountStatus, 'green' | 'amber' | 'red' | 'slate'> = {
  active: 'green',
  invited: 'amber',
  suspended: 'red',
  archived: 'slate',
};

function TempPasswordReveal({ username, password }: { username: string; password: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(password);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rounded-lg border border-brand-green-200 bg-brand-green-50 p-4">
      <p className="text-sm font-medium text-brand-green-800">
        Temporary password for @{username} — share it now, it will not be shown again.
      </p>
      <div className="mt-2 flex items-center gap-2">
        <code className="flex-1 rounded-md border border-brand-green-200 bg-white px-3 py-2 font-mono text-sm">
          {password}
        </code>
        <Button variant="secondary" size="sm" onClick={copy}>
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <p className="mt-2 text-xs text-brand-green-700">
        The user must change this password on first sign-in.
      </p>
    </div>
  );
}

export function UsersManager({
  initialData,
  campuses,
  defaultCampusId,
  campusLocked,
  permissions,
  currentUserId,
}: {
  initialData: UserListResult;
  campuses: CampusOption[];
  defaultCampusId: string;
  campusLocked: boolean;
  permissions: Permissions;
  currentUserId: string;
}) {
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [credentialReveal, setCredentialReveal] = useState<{
    username: string;
    password: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { role: 'student', campusId: defaultCampusId },
  });
  const selectedRole = watch('role');

  function applySearch(event: React.FormEvent) {
    event.preventDefault();
    const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    router.push(`/dashboard/users${query}`);
  }

  async function onCreate(values: CreateUserInput) {
    setError(null);
    setCredentialReveal(null);

    const response = await fetch('/api/v1/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });

    const body = await response.json().catch(() => null);

    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not create the user.');
      return;
    }

    if (body?.data?.tempPassword) {
      setCredentialReveal({ username: body.data.username, password: body.data.tempPassword });
    }
    reset({ role: 'student', campusId: defaultCampusId });
    setShowCreate(false);
    router.refresh();
  }

  async function changeStatus(user: UserListRow, status: AccountStatus) {
    setBusyId(user.id);
    setError(null);

    const response = await fetch(`/api/v1/admin/users/${user.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.error?.message ?? 'Could not update the account.');
    } else {
      router.refresh();
    }
    setBusyId(null);
  }

  async function resetPassword(user: UserListRow) {
    setBusyId(user.id);
    setError(null);

    const response = await fetch(`/api/v1/admin/users/${user.id}/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    const body = await response.json().catch(() => null);

    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not reset the password.');
    } else if (body?.data?.tempPassword) {
      setCredentialReveal({ username: body.data.username, password: body.data.tempPassword });
    }
    setBusyId(null);
  }

  function rowActions(row: UserListRow, mobile = false) {
    if (!permissions.resetPassword && !(permissions.suspend && row.id !== currentUserId)) {
      return null;
    }

    return (
      <div className={`flex flex-wrap items-center gap-2 ${mobile ? '' : 'justify-end'}`}>
        {permissions.resetPassword ? (
          <Button
            variant="secondary"
            size="sm"
            className={mobile ? 'min-h-11' : undefined}
            disabled={busyId === row.id}
            onClick={() => resetPassword(row)}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden />
            Reset password
          </Button>
        ) : null}
        {permissions.suspend && row.id !== currentUserId ? (
          row.status === 'active' ? (
            <Button
              variant="secondary"
              size="sm"
              className={`text-red-600 hover:border-red-200 hover:bg-red-50${mobile ? ' min-h-11' : ''}`}
              disabled={busyId === row.id}
              onClick={() => changeStatus(row, 'suspended')}
            >
              <Ban className="h-3.5 w-3.5" aria-hidden />
              Suspend
            </Button>
          ) : row.status === 'suspended' ? (
            <Button
              variant="secondary"
              size="sm"
              className={`text-brand-green-700 hover:border-brand-green-300 hover:bg-brand-green-50${mobile ? ' min-h-11' : ''}`}
              disabled={busyId === row.id}
              onClick={() => changeStatus(row, 'active')}
            >
              <UserCheck className="h-3.5 w-3.5" aria-hidden />
              Reactivate
            </Button>
          ) : null
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {credentialReveal ? (
        <TempPasswordReveal
          username={credentialReveal.username}
          password={credentialReveal.password}
        />
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <form
            onSubmit={applySearch}
            className="flex w-full items-center gap-2 sm:flex-1"
            role="search"
          >
            <div className="relative min-w-0 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search users"
                className="pl-9"
                aria-label="Search users"
              />
            </div>
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>
          {permissions.create ? (
            <Button
              variant="primary"
              className="w-full sm:w-auto"
              onClick={() => {
                setShowCreate((value) => !value);
                setCredentialReveal(null);
              }}
            >
              <UserPlus className="h-4 w-4" aria-hidden />
              New user
            </Button>
          ) : null}
        </div>
      </Card>

      {showCreate && permissions.create ? (
        <Card>
          <CardHeader
            title="Create user"
            description="The user signs in with the username and a temporary password."
          />
          <form onSubmit={handleSubmit(onCreate)} noValidate className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                autoCapitalize="none"
                placeholder={`e.g. ahmad${USERNAME_SUFFIX_BY_ROLE[selectedRole]}`}
                {...register('username')}
              />
              <p className="mt-1 text-[11px] text-slate-500">
                {selectedRole} usernames end with{' '}
                <span className="font-semibold text-slate-700">
                  {USERNAME_SUFFIX_BY_ROLE[selectedRole]}
                </span>
              </p>
              <FieldError>{errors.username?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" placeholder="Ahmad Khan" {...register('fullName')} />
              <FieldError>{errors.fullName?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="role">Role</Label>
              <select
                id="role"
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
                {...register('role')}
              >
                {USER_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role.charAt(0).toUpperCase() + role.slice(1)}
                  </option>
                ))}
              </select>
              <FieldError>{errors.role?.message}</FieldError>
            </div>
            {campuses.length > 1 && !campusLocked ? (
              <div>
                <Label htmlFor="campusId">Campus</Label>
                <select
                  id="campusId"
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
                  {...register('campusId')}
                >
                  <option value="">Choose a campus</option>
                  {campuses.map((campus) => (
                    <option key={campus.id} value={campus.id}>
                      {campus.code} · {campus.name}
                    </option>
                  ))}
                </select>
                <FieldError>{errors.campusId?.message}</FieldError>
              </div>
            ) : null}
            <div>
              <Label htmlFor="phone">Phone (optional)</Label>
              <Input id="phone" type="tel" placeholder="+92 300 0000000" {...register('phone')} />
              <FieldError>{errors.phone?.message}</FieldError>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="recoveryEmail">Recovery email (optional)</Label>
              <Input
                id="recoveryEmail"
                type="email"
                placeholder="personal@email.com"
                {...register('recoveryEmail')}
              />
              <FieldError>{errors.recoveryEmail?.message}</FieldError>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Creating…' : 'Create user'}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card className="overflow-hidden p-0">
        <div className="divide-y divide-slate-100 sm:hidden">
          {initialData.rows.length === 0 ? (
            <p className="px-4 py-10 text-sm text-slate-500">No users found.</p>
          ) : (
            initialData.rows.map((row) => {
              const actions = rowActions(row, true);

              return (
                <div key={row.id} className="px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{row.full_name}</p>
                      <p className="text-xs text-slate-500">@{row.username}</p>
                    </div>
                    <Badge tone={statusTone[row.status]}>{row.status}</Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {row.roles.length === 0 ? (
                      <Badge tone="amber">no role</Badge>
                    ) : (
                      row.roles.map((role) => (
                        <Badge key={role} tone={role === 'admin' ? 'royal' : 'slate'}>
                          {role}
                        </Badge>
                      ))
                    )}
                  </div>
                  {row.must_change_password ? (
                    <p className="mt-2 text-xs text-amber-600">must change password</p>
                  ) : null}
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
                <th className="px-4 py-3 font-semibold">User</th>
                <th className="px-4 py-3 font-semibold">Roles</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {initialData.rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                    No users found.
                  </td>
                </tr>
              ) : (
                initialData.rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{row.full_name}</p>
                      <p className="text-xs text-slate-500">@{row.username}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {row.roles.length === 0 ? (
                          <Badge tone="amber">no role</Badge>
                        ) : (
                          row.roles.map((role) => (
                            <Badge key={role} tone={role === 'admin' ? 'royal' : 'slate'}>
                              {role}
                            </Badge>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone[row.status]}>{row.status}</Badge>
                      {row.must_change_password ? (
                        <p className="mt-1 text-xs text-amber-600">must change password</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">{rowActions(row)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>
            {initialData.total} user{initialData.total === 1 ? '' : 's'} · page {initialData.page}{' '}
            of {initialData.totalPages}
          </span>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button
              variant="secondary"
              size="sm"
              disabled={initialData.page <= 1}
              onClick={() =>
                router.push(
                  `/dashboard/users?page=${initialData.page - 1}${search ? `&search=${encodeURIComponent(search)}` : ''}`
                )
              }
              className="w-full sm:w-auto"
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={initialData.page >= initialData.totalPages}
              onClick={() =>
                router.push(
                  `/dashboard/users?page=${initialData.page + 1}${search ? `&search=${encodeURIComponent(search)}` : ''}`
                )
              }
              className="w-full sm:w-auto"
            >
              Next
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
