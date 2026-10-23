-- Tag sections with a campus. NULL means "shared" — usable by every campus of the school.
-- Sections with active enrollments that all belong to a single campus are backfilled to
-- that campus so student-level campus separation is honored above the roster level.

alter table public.sections
  add column campus_id uuid references public.campuses (id) on delete set null;

create index sections_campus_id_idx on public.sections (campus_id);

update public.sections s
set campus_id = agg.campus_id
from (
  select e.section_id, (array_agg(st.campus_id))[1] as campus_id
  from student_enrollments e
  join students st on st.id = e.student_id
  where st.campus_id is not null
  group by e.section_id
  having count(distinct st.campus_id) = 1
) agg
where agg.section_id = s.id
  and s.campus_id is null;
