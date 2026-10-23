-- JEB OS Database Schema - Phase 0: Extensions and Enums
-- Run this first to set up extensions and custom types

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "citext";

-- Private schema for RLS helper functions (not exposed via PostgREST)
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

-- Custom Enums
CREATE TYPE user_role AS ENUM ('admin', 'accountant', 'teacher', 'student');
CREATE TYPE account_status AS ENUM ('invited', 'active', 'suspended', 'archived');
CREATE TYPE enrollment_status AS ENUM ('active', 'promoted', 'transferred', 'withdrawn', 'graduated');
CREATE TYPE attendance_status AS ENUM ('present', 'absent', 'late', 'approved_leave');
CREATE TYPE payment_status AS ENUM ('pending', 'verified', 'rejected', 'refunded');
CREATE TYPE invoice_status AS ENUM ('draft', 'issued', 'paid', 'overdue', 'cancelled');
CREATE TYPE assessment_type AS ENUM ('quiz', 'exam', 'assignment');
CREATE TYPE question_type AS ENUM ('multiple_choice', 'true_false', 'short_answer');
CREATE TYPE academic_year_status AS ENUM ('planned', 'active', 'closed');
CREATE TYPE term_status AS ENUM ('planned', 'active', 'closed');
CREATE TYPE gender_type AS ENUM ('male', 'female', 'other');