import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can } from '@/lib/auth/session';
import { listCampuses, listUsers } from '@/lib/data/users';
import { PageHeader } from '@/components/ui/page-header';
import { UsersManager } from './users-manager';

export const metadata: Metadata = {
  title: 'Users',
};

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;

  if (!can(user, 'users.read')) {
    redirect('/dashboard');
  }

  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);
  const search = params.search?.trim() || undefined;

  const [result, campuses] = await Promise.all([
    listUsers({ page, limit: 20, search, campusId: user.campus?.id ?? null }),
    listCampuses(user.profile.school_id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Users"
        description="Create and manage student, teacher, accountant, and admin accounts."
      />
      <UsersManager
        initialData={result}
        campuses={campuses}
        defaultCampusId={user.campus?.id ?? ''}
        campusLocked={Boolean(user.campus)}
        permissions={{
          create: can(user, 'users.create'),
          suspend: can(user, 'users.suspend'),
          resetPassword: can(user, 'users.reset_password'),
        }}
        currentUserId={user.id}
      />
    </div>
  );
}
