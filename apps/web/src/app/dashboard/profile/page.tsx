import type { Metadata } from 'next';
import { getSessionUser } from '@/lib/auth/session';
import { PageHeader } from '@/components/ui/page-header';
import { ProfileForm } from './profile-form';

export const metadata: Metadata = {
  title: 'My profile',
};

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) return null;

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        eyebrow="Workspace"
        title="My profile"
        description="Update your personal details. Your username cannot be changed."
        className="mb-6"
      />
      <ProfileForm
        initialValues={{
          fullName: user.profile.full_name,
          phone: user.profile.phone ?? '',
          recoveryEmail: user.profile.recovery_email ?? '',
        }}
      />
    </div>
  );
}
