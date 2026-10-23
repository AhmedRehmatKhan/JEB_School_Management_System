-- JEB OS Database Schema - Phase 1: study group membership audit fix
--
-- study_group_members has a composite primary key (group_id, user_id) and no
-- id column, which the shared audit trigger function expects. Membership
-- changes are audited explicitly by the API layer instead.

DROP TRIGGER IF EXISTS audit_study_group_members ON study_group_members;
