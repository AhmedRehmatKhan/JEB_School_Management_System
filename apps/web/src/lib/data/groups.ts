import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { ApiError } from '@/lib/api/errors';
import type { GroupMessageCreateInput, StudyGroupCreateInput } from '@jeb/shared/schemas';
import { getSchoolIdForUser, getCallerScope } from './reference';
import { userHasPermission } from './access';
import type { Viewer } from './students';

export interface GroupRow {
  id: string;
  name: string;
  description: string | null;
  subjectName: string | null;
  sectionName: string | null;
  memberCount: number;
  messageCount: number;
  lastMessageAt: string | null;
  isArchived: boolean;
  createdAt: string;
}

export interface GroupMemberRow {
  userId: string;
  fullName: string;
  username: string;
  roles: string[];
}

export interface GroupMessageRow {
  id: string;
  body: string;
  authorId: string | null;
  authorName: string | null;
  createdAt: string;
}

export interface GroupDetail {
  id: string;
  name: string;
  description: string | null;
  subjectId: string | null;
  sectionId: string | null;
  subjectName: string | null;
  sectionName: string | null;
  isArchived: boolean;
  createdAt: string;
  canManage: boolean;
  members: GroupMemberRow[];
  messages: GroupMessageRow[];
}

export interface MemberCandidate {
  id: string;
  fullName: string;
  username: string;
  roles: string[];
}

function optional(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function rolesFrom(row: { user_roles?: Array<{ role: string }> | null }): string[] {
  return (row.user_roles ?? []).map((entry) => entry.role);
}

export async function listGroups(viewer: Viewer): Promise<GroupRow[]> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const canManage = await userHasPermission(viewer.userId, 'groups.manage');
  const admin = createAdminClient();

  let allowedIds: string[] | null = null;
  if (!canManage) {
    const { data: memberships, error } = await admin
      .from('study_group_members')
      .select('group_id')
      .eq('user_id', viewer.userId);
    if (error) throw new Error(`Failed to load group memberships: ${error.message}`);
    allowedIds = (memberships ?? []).map((row) => row.group_id);
    if (allowedIds.length === 0) return [];
  }

  let query = admin
    .from('study_groups')
    .select(
      'id, name, description, is_archived, created_at, subject:subjects!study_groups_subject_id_fkey(name), section:sections!study_groups_section_id_fkey(name)'
    )
    .eq('school_id', schoolId)
    .order('created_at', { ascending: false });

  if (allowedIds) query = query.in('id', allowedIds);

  const { data: groups, error } = await query;
  if (error) throw new Error(`Failed to load study groups: ${error.message}`);
  if (!groups || groups.length === 0) return [];

  const ids = groups.map((group) => group.id);
  const [{ data: memberRows }, { data: messageRows }] = await Promise.all([
    admin.from('study_group_members').select('group_id').in('group_id', ids),
    admin
      .from('study_group_messages')
      .select('group_id, created_at')
      .in('group_id', ids)
      .order('created_at', { ascending: false }),
  ]);

  const memberCounts = new Map<string, number>();
  for (const row of memberRows ?? []) {
    memberCounts.set(row.group_id, (memberCounts.get(row.group_id) ?? 0) + 1);
  }

  const messageCounts = new Map<string, number>();
  const lastMessageAt = new Map<string, string>();
  for (const row of messageRows ?? []) {
    messageCounts.set(row.group_id, (messageCounts.get(row.group_id) ?? 0) + 1);
    if (!lastMessageAt.has(row.group_id)) lastMessageAt.set(row.group_id, row.created_at);
  }

  return groups.map((group) => {
    const subject = group.subject as unknown as { name: string } | null;
    const section = group.section as unknown as { name: string } | null;
    return {
      id: group.id,
      name: group.name,
      description: group.description,
      subjectName: subject?.name ?? null,
      sectionName: section?.name ?? null,
      memberCount: memberCounts.get(group.id) ?? 0,
      messageCount: messageCounts.get(group.id) ?? 0,
      lastMessageAt: lastMessageAt.get(group.id) ?? null,
      isArchived: group.is_archived,
      createdAt: group.created_at,
    };
  });
}

async function getGroupOrThrow(id: string, schoolId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('study_groups')
    .select(
      'id, name, description, subject_id, section_id, is_archived, created_at, subject:subjects!study_groups_subject_id_fkey(name), section:sections!study_groups_section_id_fkey(name)'
    )
    .eq('id', id)
    .eq('school_id', schoolId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load the study group: ${error.message}`);
  if (!data) throw new ApiError(404, 'not_found', 'Study group not found.');
  return data;
}

async function isMember(groupId: string, userId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data } = await admin
    .from('study_group_members')
    .select('group_id')
    .eq('group_id', groupId)
    .eq('user_id', userId)
    .maybeSingle();
  return Boolean(data);
}

export async function getGroupDetail(id: string, viewer: Viewer): Promise<GroupDetail> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const group = await getGroupOrThrow(id, schoolId);
  const canManage = await userHasPermission(viewer.userId, 'groups.manage');

  if (!canManage && !(await isMember(id, viewer.userId))) {
    throw new ApiError(404, 'not_found', 'Study group not found.');
  }

  const admin = createAdminClient();
  const [{ data: members, error: memberError }, { data: messages, error: messageError }] =
    await Promise.all([
      admin
        .from('study_group_members')
        .select(
          'user_id, profiles!study_group_members_user_id_fkey(id, full_name, username, user_roles!user_roles_user_id_fkey(role))'
        )
        .eq('group_id', id)
        .order('joined_at', { ascending: true }),
      admin
        .from('study_group_messages')
        .select(
          'id, body, author_id, created_at, author:profiles!study_group_messages_author_id_fkey(full_name)'
        )
        .eq('group_id', id)
        .order('created_at', { ascending: false })
        .limit(200),
    ]);

  if (memberError) throw new Error(`Failed to load group members: ${memberError.message}`);
  if (messageError) throw new Error(`Failed to load group messages: ${messageError.message}`);

  const subject = group.subject as unknown as { name: string } | null;
  const section = group.section as unknown as { name: string } | null;

  return {
    id: group.id,
    name: group.name,
    description: group.description,
    subjectId: group.subject_id,
    sectionId: group.section_id,
    subjectName: subject?.name ?? null,
    sectionName: section?.name ?? null,
    isArchived: group.is_archived,
    createdAt: group.created_at,
    canManage,
    members: (members ?? []).map((row) => {
      const profile = row.profiles as unknown as {
        id: string;
        full_name: string;
        username: string;
        user_roles: Array<{ role: string }>;
      } | null;
      return {
        userId: row.user_id,
        fullName: profile?.full_name ?? 'Former member',
        username: profile?.username ?? '',
        roles: profile ? rolesFrom(profile) : [],
      };
    }),
    messages: [...(messages ?? [])].reverse().map((row) => {
      const author = row.author as unknown as { full_name: string } | null;
      return {
        id: row.id,
        body: row.body,
        authorId: row.author_id,
        authorName: author?.full_name ?? null,
        createdAt: row.created_at,
      };
    }),
  };
}

export async function createGroup(
  input: StudyGroupCreateInput,
  viewer: Viewer
): Promise<{ id: string }> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const admin = createAdminClient();

  const { data, error } = await admin
    .from('study_groups')
    .insert({
      school_id: schoolId,
      name: input.name,
      description: optional(input.description),
      subject_id: input.subjectId || null,
      section_id: input.sectionId || null,
      created_by: viewer.userId,
    })
    .select('id')
    .single();
  if (error) {
    throw new ApiError(500, 'create_failed', `Could not create the study group: ${error.message}`);
  }

  const requested = [...new Set([viewer.userId, ...input.memberIds])];
  let candidateQuery = admin
    .from('profiles')
    .select('id')
    .eq('school_id', schoolId)
    .in('id', requested);
  const { campusId } = await getCallerScope(viewer.userId);
  if (campusId) {
    candidateQuery = candidateQuery.eq('campus_id', campusId);
  }
  const { data: profiles } = await candidateQuery;
  const validIds = (profiles ?? []).map((profile) => profile.id);

  if (validIds.length === 0) {
    throw new ApiError(422, 'validation_error', 'Choose at least one member from your campus.');
  }

  if (validIds.length > 0) {
    const { error: memberError } = await admin.from('study_group_members').insert(
      validIds.map((userId) => ({
        group_id: data.id,
        school_id: schoolId,
        user_id: userId,
        added_by: viewer.userId,
      }))
    );
    if (memberError) {
      throw new ApiError(
        500,
        'members_failed',
        `Group created, but members could not be added: ${memberError.message}`
      );
    }
  }

  return { id: data.id };
}

export async function updateGroup(
  id: string,
  input: {
    name: string;
    description?: string;
    subjectId?: string;
    sectionId?: string;
    isArchived: boolean;
  },
  viewer: Viewer
): Promise<void> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  await getGroupOrThrow(id, schoolId);

  const admin = createAdminClient();
  const { error } = await admin
    .from('study_groups')
    .update({
      name: input.name,
      description: optional(input.description),
      subject_id: input.subjectId || null,
      section_id: input.sectionId || null,
      is_archived: input.isArchived,
    })
    .eq('id', id)
    .eq('school_id', schoolId);
  if (error) {
    throw new ApiError(500, 'update_failed', `Could not update the study group: ${error.message}`);
  }
}

export async function listMemberCandidates(viewer: Viewer): Promise<MemberCandidate[]> {
  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const admin = createAdminClient();
  let query = admin
    .from('profiles')
    .select('id, full_name, username, user_roles!user_roles_user_id_fkey(role)')
    .eq('school_id', schoolId)
    .eq('status', 'active')
    .order('full_name', { ascending: true });
  if (campusId) query = query.eq('campus_id', campusId);
  const { data, error } = await query;
  if (error) throw new Error(`Failed to load people: ${error.message}`);

  return (data ?? []).map((profile) => ({
    id: profile.id,
    fullName: profile.full_name,
    username: profile.username,
    roles: rolesFrom(profile as unknown as { user_roles?: Array<{ role: string }> | null }),
  }));
}

export async function addGroupMembers(
  groupId: string,
  userIds: string[],
  viewer: Viewer
): Promise<{ added: number }> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  await getGroupOrThrow(groupId, schoolId);

  const admin = createAdminClient();
  let memberQuery = admin.from('profiles').select('id').eq('school_id', schoolId).in('id', userIds);
  const { campusId } = await getCallerScope(viewer.userId);
  if (campusId) {
    memberQuery = memberQuery.eq('campus_id', campusId);
  }
  const { data: profiles, error: profileError } = await memberQuery;
  if (profileError) throw new Error(`Failed to load people: ${profileError.message}`);

  const validIds = (profiles ?? []).map((profile) => profile.id).filter(Boolean);
  if (validIds.length === 0) {
    throw new ApiError(422, 'validation_error', 'Choose at least one member from your campus.');
  }

  const { error } = await admin.from('study_group_members').upsert(
    validIds.map((userId) => ({
      group_id: groupId,
      school_id: schoolId,
      user_id: userId,
      added_by: viewer.userId,
    })),
    { onConflict: 'group_id,user_id', ignoreDuplicates: true }
  );
  if (error) {
    throw new ApiError(500, 'members_failed', `Could not add members: ${error.message}`);
  }
  return { added: validIds.length };
}

export async function removeGroupMember(
  groupId: string,
  userId: string,
  viewer: Viewer
): Promise<void> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  await getGroupOrThrow(groupId, schoolId);

  const admin = createAdminClient();
  const { error } = await admin
    .from('study_group_members')
    .delete()
    .eq('group_id', groupId)
    .eq('user_id', userId)
    .eq('school_id', schoolId);
  if (error) {
    throw new ApiError(500, 'remove_failed', `Could not remove the member: ${error.message}`);
  }
}

export async function createGroupMessage(
  groupId: string,
  input: GroupMessageCreateInput,
  viewer: Viewer
): Promise<{ id: string }> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  await getGroupOrThrow(groupId, schoolId);

  if (!(await isMember(groupId, viewer.userId))) {
    throw new ApiError(403, 'not_member', 'Join this group before posting a message.');
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('study_group_messages')
    .insert({
      group_id: groupId,
      school_id: schoolId,
      author_id: viewer.userId,
      body: input.body,
    })
    .select('id')
    .single();
  if (error) {
    throw new ApiError(500, 'create_failed', `Could not post the message: ${error.message}`);
  }
  return { id: data.id };
}
