import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { listAnnouncementFeed, listAnnouncements } from '@/lib/data/announcements';
import { listAssessmentSections } from '@/lib/data/learning';
import {
  getSchoolIdForUser,
  listClasses,
  type ClassOption,
  type SectionOption,
} from '@/lib/data/reference';
import { PageHeader } from '@/components/ui/page-header';
import { AnnouncementsManager } from './announcements-manager';
import { NoticeBoard } from './notice-board';

export const metadata: Metadata = {
  title: 'Announcements',
};

export default async function AnnouncementsPage() {
  const user = await getSessionUser();
  if (!user) return null;

  if (!isStaff(user)) {
    redirect('/dashboard');
  }

  const viewer = { userId: user.id, roles: user.roles };
  const canPublish = can(user, 'announcements.publish');

  const feed = await listAnnouncementFeed(viewer, { limit: 20 });

  let rows: Awaited<ReturnType<typeof listAnnouncements>> = [];
  let classes: ClassOption[] = [];
  let sections: SectionOption[] = [];

  if (canPublish) {
    const schoolId = await getSchoolIdForUser(user.id);
    const [managerRows, classOptions, sectionInfo] = await Promise.all([
      listAnnouncements(viewer),
      listClasses(schoolId),
      listAssessmentSections(viewer),
    ]);
    rows = managerRows;
    classes = classOptions;
    sections = sectionInfo.sections;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Community"
        title="Announcements"
        description="Notices for the whole school, a class, or a specific section."
      />

      <NoticeBoard rows={feed} />

      {canPublish ? (
        <AnnouncementsManager rows={rows} classes={classes} sections={sections} />
      ) : null}
    </div>
  );
}
