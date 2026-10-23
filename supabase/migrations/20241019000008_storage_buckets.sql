-- JEB OS Database Schema - Phase 1: Storage Buckets and Policies

-- Create private buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('learning-resources', 'learning-resources', false, 104857600, ARRAY['video/mp4', 'video/webm', 'application/pdf', 'image/jpeg', 'image/png', 'image/webm']),
  ('documents', 'documents', false, 10485760, ARRAY['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('message-attachments', 'message-attachments', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('student-documents', 'student-documents', false, 10485760, ARRAY['application/pdf', 'image/jpeg', 'image/png']),
  ('payroll-slips', 'payroll-slips', false, 5242880, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- Avatars: users can upload to their own folder, read avatars in same school
CREATE POLICY "avatars_owner_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "avatars_owner_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "avatars_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "avatars_school_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'avatars'
    AND EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND p.school_id = private.auth_school_id()
    )
  );

-- Admin full access to avatars
CREATE POLICY "avatars_admin_all" ON storage.objects
  FOR ALL TO authenticated
  USING (private.is_admin() AND bucket_id = 'avatars')
  WITH CHECK (private.is_admin() AND bucket_id = 'avatars');

-- Other buckets: admin only for now (will be refined in later phases)
CREATE POLICY "learning_resources_admin" ON storage.objects
  FOR ALL TO authenticated
  USING (private.has_permission('learning.publish') AND bucket_id = 'learning-resources')
  WITH CHECK (private.has_permission('learning.publish') AND bucket_id = 'learning-resources');

CREATE POLICY "documents_admin" ON storage.objects
  FOR ALL TO authenticated
  USING (private.has_permission('documents.manage') AND bucket_id = 'documents')
  WITH CHECK (private.has_permission('documents.manage') AND bucket_id = 'documents');

CREATE POLICY "message_attachments_admin" ON storage.objects
  FOR ALL TO authenticated
  USING (private.has_permission('groups.message') AND bucket_id = 'message-attachments')
  WITH CHECK (private.has_permission('groups.message') AND bucket_id = 'message-attachments');