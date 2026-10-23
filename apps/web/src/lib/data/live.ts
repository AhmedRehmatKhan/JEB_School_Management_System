import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { ApiError } from '@/lib/api/errors';
import type {
  LiveSessionCreateInput,
  LiveSessionStatus,
  LiveSessionUpdateInput,
} from '@jeb/shared/schemas';
import { getSchoolIdForUser } from './reference';
import type { Viewer } from './students';

export type { LiveSessionStatus };

export interface LiveSessionRow {
  id: string;
  title: string;
  description: string | null;
  sectionId: string | null;
  sectionName: string | null;
  subjectId: string | null;
  subjectName: string | null;
  joinUrl: string;
  scheduledStart: string;
  scheduledEnd: string | null;
  status: LiveSessionStatus;
  hostName: string | null;
  createdAt: string;
}

function optional(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function toIso(value: string, label: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(422, 'validation_error', `Choose a valid ${label}.`);
  }
  return date.toISOString();
}

function scheduleFrom(input: Pick<LiveSessionCreateInput, 'scheduledStart' | 'scheduledEnd'>): {
  start: string;
  end: string | null;
} {
  const start = toIso(input.scheduledStart, 'start date and time');
  const end = input.scheduledEnd ? toIso(input.scheduledEnd, 'end date and time') : null;
  if (end && end <= start) {
    throw new ApiError(422, 'invalid_range', 'The end time must be after the start time.');
  }
  return { start, end };
}

export async function listLiveSessions(viewer: Viewer): Promise<LiveSessionRow[]> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('live_sessions')
    .select(
      'id, title, description, section_id, subject_id, join_url, scheduled_start, scheduled_end, status, created_at, section:sections!live_sessions_section_id_fkey(name), subject:subjects!live_sessions_subject_id_fkey(name), host:profiles!live_sessions_created_by_fkey(full_name)'
    )
    .eq('school_id', schoolId)
    .order('scheduled_start', { ascending: false });
  if (error) throw new Error(`Failed to load live sessions: ${error.message}`);

  return (data ?? []).map((session) => {
    const section = session.section as unknown as { name: string } | null;
    const subject = session.subject as unknown as { name: string } | null;
    const host = session.host as unknown as { full_name: string } | null;
    return {
      id: session.id,
      title: session.title,
      description: session.description,
      sectionId: session.section_id,
      sectionName: section?.name ?? null,
      subjectId: session.subject_id,
      subjectName: subject?.name ?? null,
      joinUrl: session.join_url,
      scheduledStart: session.scheduled_start,
      scheduledEnd: session.scheduled_end,
      status: session.status as LiveSessionStatus,
      hostName: host?.full_name ?? null,
      createdAt: session.created_at,
    };
  });
}

export async function createLiveSession(
  input: LiveSessionCreateInput,
  viewer: Viewer
): Promise<{ id: string }> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const schedule = scheduleFrom(input);
  const admin = createAdminClient();

  const { data, error } = await admin
    .from('live_sessions')
    .insert({
      school_id: schoolId,
      title: input.title,
      description: optional(input.description),
      section_id: input.sectionId || null,
      subject_id: input.subjectId || null,
      join_url: input.joinUrl,
      scheduled_start: schedule.start,
      scheduled_end: schedule.end,
      status: input.status,
      created_by: viewer.userId,
    })
    .select('id')
    .single();
  if (error) {
    throw new ApiError(500, 'create_failed', `Could not schedule the session: ${error.message}`);
  }
  return { id: data.id };
}

async function getSessionOrThrow(id: string, schoolId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('live_sessions')
    .select('id')
    .eq('id', id)
    .eq('school_id', schoolId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load the live session: ${error.message}`);
  if (!data) throw new ApiError(404, 'not_found', 'Live session not found.');
}

export async function updateLiveSession(
  id: string,
  input: LiveSessionUpdateInput,
  viewer: Viewer
): Promise<void> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  await getSessionOrThrow(id, schoolId);
  const schedule = scheduleFrom(input);

  const admin = createAdminClient();
  const { error } = await admin
    .from('live_sessions')
    .update({
      title: input.title,
      description: optional(input.description),
      section_id: input.sectionId || null,
      subject_id: input.subjectId || null,
      join_url: input.joinUrl,
      scheduled_start: schedule.start,
      scheduled_end: schedule.end,
      status: input.status,
    })
    .eq('id', id)
    .eq('school_id', schoolId);
  if (error) {
    throw new ApiError(500, 'update_failed', `Could not update the session: ${error.message}`);
  }
}
