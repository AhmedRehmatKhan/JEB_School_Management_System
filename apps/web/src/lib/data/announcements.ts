import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { ApiError } from '@/lib/api/errors';
import type { AnnouncementCreateInput, AnnouncementUpdateInput } from '@jeb/shared/schemas';
import { getCurrentAcademicYear, getSchoolIdForUser, getCallerScope } from './reference';
import { assertTeacherClassAccess } from './learning';
import type { Viewer } from './students';

export interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  classId: string | null;
  className: string | null;
  sectionId: string | null;
  sectionName: string | null;
  isPublished: boolean;
  publishedAt: string | null;
  expiresAt: string | null;
  createdBy: string | null;
  creatorName: string | null;
  createdAt: string;
  isRead: boolean;
}

function isPublisher(viewer: Viewer): boolean {
  return viewer.roles.includes('admin') || viewer.roles.includes('teacher');
}

function isExpired(expiresAt: string | null): boolean {
  return Boolean(expiresAt && new Date(expiresAt).getTime() <= Date.now());
}

function mapRow(
  row: {
    id: string;
    title: string;
    body: string;
    class_id: string | null;
    section_id: string | null;
    is_published: boolean;
    published_at: string | null;
    expires_at: string | null;
    created_by: string | null;
    created_at: string;
    classes?: unknown;
    sections?: unknown;
    creator?: unknown;
  },
  readIds?: Set<string>
): AnnouncementRow {
  const cls = row.classes as unknown as { name: string } | null;
  const section = row.sections as unknown as { name: string } | null;
  const creator = row.creator as unknown as { full_name: string } | null;

  return {
    id: row.id,
    title: row.title,
    body: row.body,
    classId: row.class_id,
    className: cls?.name ?? null,
    sectionId: row.section_id,
    sectionName: section?.name ?? null,
    isPublished: row.is_published,
    publishedAt: row.published_at,
    expiresAt: row.expires_at,
    createdBy: row.created_by,
    creatorName: creator?.full_name ?? null,
    createdAt: row.created_at,
    isRead: readIds ? readIds.has(row.id) : false,
  };
}

const ANNOUNCEMENT_SELECT =
  'id, title, body, class_id, section_id, is_published, published_at, expires_at, created_by, created_at, classes(name), sections(name), creator:profiles!announcements_created_by_fkey(full_name)';

export async function listAnnouncements(
  viewer: Viewer,
  options: { search?: string; status?: string; classId?: string } = {}
): Promise<AnnouncementRow[]> {
  if (!isPublisher(viewer)) {
    throw new ApiError(403, 'forbidden', 'You cannot manage announcements.');
  }

  const schoolId = await getSchoolIdForUser(viewer.userId);
  const year = await getCurrentAcademicYear(schoolId);
  if (!year) return [];

  const admin = createAdminClient();
  let query = admin
    .from('announcements')
    .select(ANNOUNCEMENT_SELECT)
    .eq('school_id', schoolId)
    .eq('academic_year_id', year.id);

  if (!viewer.roles.includes('admin')) {
    query = query.eq('created_by', viewer.userId);
  }

  if (options.classId) query = query.eq('class_id', options.classId);
  if (options.search) query = query.ilike('title', `%${options.search}%`);

  if (options.status === 'draft') {
    query = query.eq('is_published', false);
  } else if (options.status === 'published') {
    query = query.eq('is_published', true);
  } else if (options.status === 'expired') {
    query = query.eq('is_published', true).lte('expires_at', new Date().toISOString());
  }

  query = query.order('created_at', { ascending: false }).limit(200);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to list announcements: ${error.message}`);

  return (data ?? []).map((row) => mapRow(row));
}

async function getAnnouncementRowOrThrow(id: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('announcements')
    .select(
      'id, school_id, academic_year_id, class_id, section_id, title, body, is_published, published_at, expires_at, created_by, created_at'
    )
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(`Failed to load the announcement: ${error.message}`);
  if (!data) throw new ApiError(404, 'not_found', 'Announcement not found.');
  return data;
}

async function assertManageAccess(
  row: Awaited<ReturnType<typeof getAnnouncementRowOrThrow>>,
  viewer: Viewer
): Promise<void> {
  const { schoolId } = await getCallerScope(viewer.userId);
  if (row.school_id !== schoolId) {
    throw new ApiError(404, 'not_found', 'Announcement not found.');
  }
  if (viewer.roles.includes('admin')) return;
  if (viewer.roles.includes('teacher') && row.created_by === viewer.userId) return;
  throw new ApiError(403, 'forbidden', 'You cannot manage this announcement.');
}

async function assertTargetClass(
  viewer: Viewer,
  classId: string | null,
  sectionId: string | null,
  schoolId: string,
  academicYearId: string
): Promise<void> {
  const admin = createAdminClient();

  if (classId) {
    const { data: cls } = await admin
      .from('classes')
      .select('id')
      .eq('id', classId)
      .eq('school_id', schoolId)
      .maybeSingle();
    if (!cls) throw new ApiError(422, 'invalid_class', 'Class not found in this school.');
  }

  if (sectionId) {
    if (!classId) {
      throw new ApiError(422, 'invalid_section', 'Choose a class before picking a section.');
    }
    const { data: section } = await admin
      .from('sections')
      .select('id, class_id')
      .eq('id', sectionId)
      .eq('academic_year_id', academicYearId)
      .maybeSingle();
    if (!section || section.class_id !== classId) {
      throw new ApiError(422, 'invalid_section', 'Section not found for this class.');
    }
  }

  if (viewer.roles.includes('teacher') && !viewer.roles.includes('admin')) {
    if (classId) {
      await assertTeacherClassAccess(viewer, classId, academicYearId);
    }
    if (sectionId) {
      const adminClient = createAdminClient();
      const { data: assignment } = await adminClient
        .from('teacher_assignments')
        .select('id')
        .eq('teacher_id', viewer.userId)
        .eq('section_id', sectionId)
        .eq('academic_year_id', academicYearId)
        .limit(1)
        .maybeSingle();
      const homeroomAllowed = classId
        ? await adminClient
            .from('sections')
            .select('id')
            .eq('id', sectionId)
            .eq('class_teacher_id', viewer.userId)
            .limit(1)
            .maybeSingle()
        : { data: null };
      if (!assignment && !homeroomAllowed.data) {
        throw new ApiError(403, 'forbidden', 'You are not assigned to this section.');
      }
    }
  }
}

export async function createAnnouncement(
  input: AnnouncementCreateInput,
  viewer: Viewer
): Promise<{ id: string }> {
  if (!isPublisher(viewer)) {
    throw new ApiError(403, 'forbidden', 'You cannot publish announcements.');
  }

  const schoolId = await getSchoolIdForUser(viewer.userId);
  const year = await getCurrentAcademicYear(schoolId);
  if (!year) throw new ApiError(422, 'no_academic_year', 'No active academic year.');

  const classId = input.classId ? input.classId : null;
  const sectionId = input.sectionId ? input.sectionId : null;
  await assertTargetClass(viewer, classId, sectionId, schoolId, year.id);

  const now = new Date().toISOString();
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('announcements')
    .insert({
      school_id: schoolId,
      academic_year_id: year.id,
      class_id: classId,
      section_id: sectionId,
      title: input.title,
      body: input.body,
      is_published: input.isPublished,
      published_at: input.isPublished ? now : null,
      expires_at: input.expiresAt ? new Date(`${input.expiresAt}T23:59:59`).toISOString() : null,
      created_by: viewer.userId,
    })
    .select('id')
    .single();

  if (error) {
    throw new ApiError(500, 'create_failed', `Could not save the announcement: ${error.message}`);
  }

  return { id: data.id };
}

export async function updateAnnouncement(
  id: string,
  input: AnnouncementUpdateInput,
  viewer: Viewer
): Promise<void> {
  const row = await getAnnouncementRowOrThrow(id);
  await assertManageAccess(row, viewer);

  const classId = input.classId ? input.classId : null;
  const sectionId = input.sectionId ? input.sectionId : null;
  await assertTargetClass(viewer, classId, sectionId, row.school_id, row.academic_year_id);

  const publishedAt =
    input.isPublished && !row.published_at ? new Date().toISOString() : row.published_at;

  const admin = createAdminClient();
  const { error } = await admin
    .from('announcements')
    .update({
      class_id: classId,
      section_id: sectionId,
      title: input.title,
      body: input.body,
      is_published: input.isPublished,
      published_at: input.isPublished ? publishedAt : row.published_at,
      expires_at: input.expiresAt ? new Date(`${input.expiresAt}T23:59:59`).toISOString() : null,
    })
    .eq('id', id);

  if (error) {
    throw new ApiError(500, 'update_failed', `Could not update the announcement: ${error.message}`);
  }
}

export async function deleteAnnouncement(id: string, viewer: Viewer): Promise<void> {
  const row = await getAnnouncementRowOrThrow(id);
  await assertManageAccess(row, viewer);

  const admin = createAdminClient();
  const { error } = await admin.from('announcements').delete().eq('id', id);
  if (error) {
    throw new ApiError(500, 'delete_failed', `Could not delete the announcement: ${error.message}`);
  }
}

/** Published, unexpired announcements for the viewer's audience, newest first. */
export async function listAnnouncementFeed(
  viewer: Viewer,
  options: { limit?: number } = {}
): Promise<AnnouncementRow[]> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const year = await getCurrentAcademicYear(schoolId);
  if (!year) return [];

  const admin = createAdminClient();
  let query = admin
    .from('announcements')
    .select(ANNOUNCEMENT_SELECT)
    .eq('school_id', schoolId)
    .eq('academic_year_id', year.id)
    .eq('is_published', true)
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);

  const isAdmin = viewer.roles.includes('admin');
  const isTeacher = viewer.roles.includes('teacher') && !isAdmin;
  let sectionIds: Set<string> | null = null;

  if (isTeacher) {
    const { data: assignments } = await admin
      .from('teacher_assignments')
      .select('section_id, sections!inner(class_id)')
      .eq('teacher_id', viewer.userId)
      .eq('academic_year_id', year.id);

    const classIds = [
      ...new Set(
        (assignments ?? []).map(
          (assignment) => (assignment.sections as unknown as { class_id: string }).class_id
        )
      ),
    ];
    sectionIds = new Set((assignments ?? []).map((assignment) => assignment.section_id));
    const classFilter =
      classIds.length > 0
        ? `class_id.is.null,class_id.in.(${classIds.join(',')})`
        : 'class_id.is.null';
    query = query.or(classFilter);
  } else if (!isAdmin && viewer.roles.includes('student')) {
    const { data: student } = await admin
      .from('students')
      .select('id')
      .eq('profile_id', viewer.userId)
      .maybeSingle();

    const enrollments = student
      ? (
          await admin
            .from('student_enrollments')
            .select('class_id, section_id')
            .eq('student_id', student.id)
            .eq('academic_year_id', year.id)
            .eq('status', 'active')
        ).data
      : [];

    const classIds = [...new Set((enrollments ?? []).map((enrollment) => enrollment.class_id))];
    sectionIds = new Set((enrollments ?? []).map((enrollment) => enrollment.section_id));
    const classFilter =
      classIds.length > 0
        ? `class_id.is.null,class_id.in.(${classIds.join(',')})`
        : 'class_id.is.null';
    query = query.or(classFilter);
  } else if (!isAdmin) {
    query = query.is('class_id', null);
  }

  query = query
    .order('published_at', { ascending: false, nullsFirst: false })
    .limit((options.limit ?? 50) + 20);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load announcements: ${error.message}`);

  let rows = data ?? [];
  if (sectionIds) {
    const visited = sectionIds;
    rows = rows.filter((row) => !row.section_id || visited.has(row.section_id));
  }
  rows = rows.slice(0, options.limit ?? 50);

  const ids = rows.map((row) => row.id);
  const readIds = new Set<string>();
  if (ids.length > 0) {
    const { data: reads } = await admin
      .from('announcement_reads')
      .select('announcement_id')
      .eq('user_id', viewer.userId)
      .in('announcement_id', ids);
    for (const read of reads ?? []) readIds.add(read.announcement_id);
  }

  return rows.map((row) => mapRow(row, readIds));
}

export async function markAnnouncementRead(id: string, viewer: Viewer): Promise<void> {
  const admin = createAdminClient();
  const { data: row } = await admin
    .from('announcements')
    .select('id, school_id, academic_year_id, is_published, expires_at, class_id, section_id')
    .eq('id', id)
    .maybeSingle();

  if (!row) throw new ApiError(404, 'not_found', 'Announcement not found.');

  const schoolId = await getSchoolIdForUser(viewer.userId);
  if (row.school_id !== schoolId || !row.is_published || isExpired(row.expires_at)) {
    throw new ApiError(404, 'not_found', 'Announcement not found.');
  }

  const isAdmin = viewer.roles.includes('admin');
  if (!isAdmin && row.class_id) {
    const isTeacher = viewer.roles.includes('teacher');
    const isStudent = viewer.roles.includes('student');
    let allowed = false;

    if (isTeacher) {
      const { data: assignment } = await admin
        .from('teacher_assignments')
        .select('id, sections!inner(class_id)')
        .eq('teacher_id', viewer.userId)
        .eq('academic_year_id', row.academic_year_id)
        .eq('sections.class_id', row.class_id)
        .limit(1)
        .maybeSingle();
      allowed = Boolean(assignment);
      if (allowed && row.section_id) {
        const { data: sectionAssignment } = await admin
          .from('teacher_assignments')
          .select('id')
          .eq('teacher_id', viewer.userId)
          .eq('section_id', row.section_id)
          .limit(1)
          .maybeSingle();
        const { data: homeroom } = await admin
          .from('sections')
          .select('id')
          .eq('id', row.section_id)
          .eq('class_teacher_id', viewer.userId)
          .limit(1)
          .maybeSingle();
        allowed = Boolean(sectionAssignment || homeroom);
      }
    }

    if (!allowed && isStudent) {
      const { data: enrollment } = await admin
        .from('student_enrollments')
        .select('id, section_id, students!inner(profile_id)')
        .eq('class_id', row.class_id)
        .eq('academic_year_id', row.academic_year_id)
        .eq('status', 'active')
        .eq('students.profile_id', viewer.userId)
        .limit(1)
        .maybeSingle();
      allowed =
        Boolean(enrollment) && (!row.section_id || enrollment?.section_id === row.section_id);
    }

    if (!allowed) throw new ApiError(404, 'not_found', 'Announcement not found.');
  }

  const { error } = await admin
    .from('announcement_reads')
    .upsert(
      { announcement_id: id, user_id: viewer.userId, read_at: new Date().toISOString() },
      { onConflict: 'announcement_id,user_id', ignoreDuplicates: true }
    );

  if (error) {
    throw new ApiError(
      500,
      'read_failed',
      `Could not mark the announcement as read: ${error.message}`
    );
  }
}
