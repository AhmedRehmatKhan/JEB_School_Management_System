import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { ApiError } from '@/lib/api/errors';
import type {
  ApplicantCreateInput,
  ApplicantStage,
  ApplicantUpdateInput,
  EmploymentType,
  JobPostingCreateInput,
  JobPostingUpdateInput,
} from '@jeb/shared/schemas';
import { getSchoolIdForUser } from './reference';
import type { Viewer } from './students';

export type { ApplicantStage, EmploymentType };

export interface JobPostingRow {
  id: string;
  title: string;
  department: string | null;
  employmentType: EmploymentType;
  positions: number;
  closesOn: string | null;
  status: 'open' | 'closed';
  postedByName: string | null;
  applicantCount: number;
  hiredCount: number;
  createdAt: string;
}

export interface ApplicantRow {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  stage: ApplicantStage;
  rating: number | null;
  notes: string | null;
  createdAt: string;
}

export interface JobPostingDetail {
  id: string;
  title: string;
  department: string | null;
  employmentType: EmploymentType;
  description: string;
  requirements: string | null;
  positions: number;
  closesOn: string | null;
  status: 'open' | 'closed';
  createdAt: string;
  applicants: ApplicantRow[];
}

function optional(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export async function listJobPostings(viewer: Viewer): Promise<JobPostingRow[]> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const admin = createAdminClient();
  const { data: postings, error } = await admin
    .from('job_postings')
    .select(
      'id, title, department, employment_type, positions, closes_on, status, created_at, poster:profiles!job_postings_posted_by_fkey(full_name)'
    )
    .eq('school_id', schoolId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(`Failed to load job postings: ${error.message}`);
  if (!postings || postings.length === 0) return [];

  const { data: applicants, error: applicantError } = await admin
    .from('job_applicants')
    .select('posting_id, stage')
    .in(
      'posting_id',
      postings.map((posting) => posting.id)
    );
  if (applicantError) {
    throw new Error(`Failed to load applicant counts: ${applicantError.message}`);
  }

  const counts = new Map<string, { total: number; hired: number }>();
  for (const applicant of applicants ?? []) {
    const entry = counts.get(applicant.posting_id) ?? { total: 0, hired: 0 };
    entry.total += 1;
    if (applicant.stage === 'hired') entry.hired += 1;
    counts.set(applicant.posting_id, entry);
  }

  return postings.map((posting) => {
    const poster = posting.poster as unknown as { full_name: string } | null;
    return {
      id: posting.id,
      title: posting.title,
      department: posting.department,
      employmentType: posting.employment_type as EmploymentType,
      positions: posting.positions,
      closesOn: posting.closes_on,
      status: posting.status as 'open' | 'closed',
      postedByName: poster?.full_name ?? null,
      applicantCount: counts.get(posting.id)?.total ?? 0,
      hiredCount: counts.get(posting.id)?.hired ?? 0,
      createdAt: posting.created_at,
    };
  });
}

async function getPostingOrThrow(id: string, schoolId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('job_postings')
    .select(
      'id, title, department, employment_type, description, requirements, positions, closes_on, status, created_at'
    )
    .eq('id', id)
    .eq('school_id', schoolId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load the job posting: ${error.message}`);
  if (!data) throw new ApiError(404, 'not_found', 'Job posting not found.');
  return data;
}

export async function getJobPostingDetail(id: string, viewer: Viewer): Promise<JobPostingDetail> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const posting = await getPostingOrThrow(id, schoolId);

  const admin = createAdminClient();
  const { data: applicants, error } = await admin
    .from('job_applicants')
    .select('id, full_name, email, phone, stage, rating, notes, created_at')
    .eq('posting_id', id)
    .order('created_at', { ascending: false });
  if (error) throw new Error(`Failed to load applicants: ${error.message}`);

  return {
    id: posting.id,
    title: posting.title,
    department: posting.department,
    employmentType: posting.employment_type as EmploymentType,
    description: posting.description,
    requirements: posting.requirements,
    positions: posting.positions,
    closesOn: posting.closes_on,
    status: posting.status as 'open' | 'closed',
    createdAt: posting.created_at,
    applicants: (applicants ?? []).map((applicant) => ({
      id: applicant.id,
      fullName: applicant.full_name,
      email: applicant.email,
      phone: applicant.phone,
      stage: applicant.stage as ApplicantStage,
      rating: applicant.rating,
      notes: applicant.notes,
      createdAt: applicant.created_at,
    })),
  };
}

export async function createJobPosting(
  input: JobPostingCreateInput,
  viewer: Viewer
): Promise<{ id: string }> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('job_postings')
    .insert({
      school_id: schoolId,
      title: input.title,
      department: optional(input.department),
      employment_type: input.employmentType,
      description: input.description,
      requirements: optional(input.requirements),
      positions: input.positions,
      closes_on: input.closesOn || null,
      posted_by: viewer.userId,
    })
    .select('id')
    .single();
  if (error) {
    throw new ApiError(500, 'create_failed', `Could not create the job posting: ${error.message}`);
  }
  return { id: data.id };
}

export async function updateJobPosting(
  id: string,
  input: JobPostingUpdateInput,
  viewer: Viewer
): Promise<void> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  await getPostingOrThrow(id, schoolId);

  const admin = createAdminClient();
  const { error } = await admin
    .from('job_postings')
    .update({
      title: input.title,
      department: optional(input.department),
      employment_type: input.employmentType,
      description: input.description,
      requirements: optional(input.requirements),
      positions: input.positions,
      closes_on: input.closesOn || null,
      status: input.status,
    })
    .eq('id', id)
    .eq('school_id', schoolId);
  if (error) {
    throw new ApiError(500, 'update_failed', `Could not update the job posting: ${error.message}`);
  }
}

export async function createApplicant(
  input: ApplicantCreateInput,
  viewer: Viewer
): Promise<{ id: string }> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const posting = await getPostingOrThrow(input.postingId, schoolId);
  if (posting.status !== 'open') {
    throw new ApiError(409, 'posting_closed', 'This job posting is closed.');
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('job_applicants')
    .insert({
      school_id: schoolId,
      posting_id: input.postingId,
      full_name: input.fullName,
      email: input.email ? input.email : null,
      phone: optional(input.phone),
      notes: optional(input.notes),
      created_by: viewer.userId,
    })
    .select('id')
    .single();
  if (error) {
    throw new ApiError(500, 'create_failed', `Could not add the applicant: ${error.message}`);
  }
  return { id: data.id };
}

async function getApplicantOrThrow(id: string, schoolId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('job_applicants')
    .select('id, school_id')
    .eq('id', id)
    .eq('school_id', schoolId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load the applicant: ${error.message}`);
  if (!data) throw new ApiError(404, 'not_found', 'Applicant not found.');
  return data;
}

export async function updateApplicant(
  id: string,
  input: ApplicantUpdateInput,
  viewer: Viewer
): Promise<void> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  await getApplicantOrThrow(id, schoolId);

  const admin = createAdminClient();
  const { error } = await admin
    .from('job_applicants')
    .update({
      stage: input.stage,
      rating: input.rating === '' || input.rating === undefined ? null : input.rating,
      notes: optional(input.notes),
    })
    .eq('id', id)
    .eq('school_id', schoolId);
  if (error) {
    throw new ApiError(500, 'update_failed', `Could not update the applicant: ${error.message}`);
  }
}
