import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getSessionUser, can } from '@/lib/auth/session';
import { getJobPostingDetail } from '@/lib/data/recruitment';
import { ApiError } from '@/lib/api/errors';
import { PageHeader } from '@/components/ui/page-header';
import { PostingDetail } from './posting-detail';

export const metadata: Metadata = {
  title: 'Job posting',
};

export default async function JobPostingPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return null;

  if (!can(user, 'recruitment.read')) {
    redirect('/dashboard/recruitment');
  }

  const { id } = await params;

  let posting;
  try {
    posting = await getJobPostingDetail(id, { userId: user.id, roles: user.roles });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Job posting"
        title={posting.title}
        description={`${posting.applicants.length} applicant${posting.applicants.length === 1 ? '' : 's'} · ${posting.positions} opening${posting.positions === 1 ? '' : 's'}`}
        back={{ href: '/dashboard/recruitment', label: 'Back to recruitment' }}
      />

      <PostingDetail
        posting={posting}
        canManage={can(user, 'recruitment.manage')}
        canEvaluate={can(user, 'recruitment.evaluate')}
      />
    </div>
  );
}
