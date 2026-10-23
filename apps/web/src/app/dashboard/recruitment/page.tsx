import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can } from '@/lib/auth/session';
import { listJobPostings } from '@/lib/data/recruitment';
import { PageHeader } from '@/components/ui/page-header';
import { RecruitmentManager } from './recruitment-manager';

export const metadata: Metadata = {
  title: 'Recruitment',
};

export default async function RecruitmentPage() {
  const user = await getSessionUser();
  if (!user) return null;
  if (!can(user, 'recruitment.read')) redirect('/dashboard');

  const postings = await listJobPostings({ userId: user.id, roles: user.roles });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Recruitment"
        description="Job postings and the hiring pipeline."
      />
      <RecruitmentManager postings={postings} canManage={can(user, 'recruitment.manage')} />
    </div>
  );
}
