import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CalendarCheck2, Wallet } from 'lucide-react';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { assertCanReadStudent, listEnrollments } from '@/lib/data/students';
import { getStudentAttendanceHistory } from '@/lib/data/attendance';
import { getStudentFees } from '@/lib/data/fees';
import {
  getCurrentAcademicYear,
  getSchoolIdForUser,
  listClasses,
  listSectionsForYear,
} from '@/lib/data/reference';
import { formatCurrency, formatDate } from '@jeb/shared/utils';
import type { AttendanceStatus, StudentStatus } from '@jeb/shared/constants';
import { Badge, Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { invoiceStatusLabel, invoiceTone } from '@/lib/fees-labels';
import { StudentEditForm } from './student-edit-form';
import { EnrollmentManager } from './enrollment-manager';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const user = await getSessionUser();
  if (!user) return { title: 'Student' };

  try {
    const { id } = await params;
    const student = await assertCanReadStudent({ userId: user.id, roles: user.roles }, id);
    return { title: student.fullName };
  } catch {
    return { title: 'Student' };
  }
}

const studentStatusTone: Record<StudentStatus, 'green' | 'slate' | 'red'> = {
  active: 'green',
  inactive: 'slate',
  withdrawn: 'red',
};

const attendanceTone: Record<AttendanceStatus, 'green' | 'red' | 'amber' | 'royal'> = {
  present: 'green',
  absent: 'red',
  late: 'amber',
  approved_leave: 'royal',
};

export default async function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return null;

  if (!can(user, 'students.read')) {
    redirect('/dashboard');
  }

  const { id } = await params;
  const viewer = { userId: user.id, roles: user.roles };

  let student;
  try {
    student = await assertCanReadStudent(viewer, id);
  } catch {
    notFound();
  }

  const canUpdate = can(user, 'students.update');
  const canReadFees = isStaff(user) && can(user, 'fees.read');
  const canManageFees = canReadFees && can(user, 'fees.manage');
  const schoolId = await getSchoolIdForUser(user.id);
  const year = await getCurrentAcademicYear(schoolId);

  const [enrollments, attendance, classes, sections, fees] = await Promise.all([
    listEnrollments(id),
    getStudentAttendanceHistory(id, student.schoolId),
    canUpdate ? listClasses(schoolId) : Promise.resolve([]),
    canUpdate && year
      ? listSectionsForYear(schoolId, year.id, { campusId: user.campus?.id ?? null })
      : Promise.resolve([]),
    canReadFees ? getStudentFees(id) : Promise.resolve(null),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student record"
        title={student.fullName}
        meta={
          <>
            <Badge tone={studentStatusTone[student.status]}>{student.status}</Badge>
            {student.account ? <Badge tone="royal">login @{student.account.username}</Badge> : null}
          </>
        }
        description={`${student.studentCode} · Admission ${student.admissionNo} · Admitted ${formatDate(student.admissionDate)}`}
        back={{ href: '/dashboard/students', label: 'Back to students' }}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <StudentEditForm student={student} canEdit={canUpdate} />

          <Card>
            <CardHeader
              title="Enrollments"
              description="Class and section history by academic year."
            />
            <EnrollmentManager
              studentId={student.id}
              enrollments={enrollments}
              classes={classes}
              sections={sections}
              yearId={year?.id ?? null}
              yearName={year?.name ?? null}
              canUpdate={canUpdate}
            />
          </Card>

          {canReadFees && fees ? (
            <Card>
              <CardHeader
                title="Fees"
                description={
                  fees.invoices.length > 0
                    ? `Outstanding ${formatCurrency(fees.totalBalancePaisa)}`
                    : 'No invoices yet.'
                }
                action={
                  canManageFees ? (
                    <Link href={`/dashboard/fees/new?studentId=${student.id}`}>
                      <Button size="sm" variant="secondary">
                        <Wallet className="h-3.5 w-3.5" aria-hidden />
                        New invoice
                      </Button>
                    </Link>
                  ) : undefined
                }
              />
              {fees.invoices.length > 0 ? (
                <>
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    <Badge tone="royal">net {formatCurrency(fees.totalNetPaisa)}</Badge>
                    <Badge tone="green">paid {formatCurrency(fees.totalPaidPaisa)}</Badge>
                    <Badge tone={fees.totalBalancePaisa > 0 ? 'red' : 'slate'}>
                      balance {formatCurrency(fees.totalBalancePaisa)}
                    </Badge>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {fees.invoices.slice(0, 8).map((invoice) => (
                      <li
                        key={invoice.id}
                        className="flex items-center justify-between gap-3 py-2 text-sm"
                      >
                        <div className="min-w-0">
                          <Link
                            href={`/dashboard/fees/${invoice.id}`}
                            className="font-medium text-royal-700 hover:underline"
                          >
                            {invoice.invoiceNo}
                          </Link>
                          <p className="truncate text-xs text-slate-500">
                            {invoice.title} · due {formatDate(invoice.dueDate)}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-slate-900">
                            {formatCurrency(invoice.balancePaisa)}
                          </span>
                          <Badge tone={invoiceTone(invoice)}>{invoiceStatusLabel(invoice)}</Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={`/dashboard/fees?search=${encodeURIComponent(student.studentCode)}`}
                    className="mt-3 inline-block text-sm text-royal-700 hover:underline"
                  >
                    View all invoices
                  </Link>
                </>
              ) : (
                <p className="text-sm text-slate-500">
                  No fee invoices have been issued for this student.
                </p>
              )}
            </Card>
          ) : null}
        </div>

        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader
              title="Attendance"
              description={
                attendance.summary.total > 0
                  ? `${attendance.summary.total} school days recorded this year`
                  : 'No attendance recorded this year yet.'
              }
            />
            {attendance.summary.total > 0 ? (
              <div className="mb-4 flex flex-wrap gap-1.5">
                <Badge tone="green">present {attendance.summary.present}</Badge>
                <Badge tone="red">absent {attendance.summary.absent}</Badge>
                <Badge tone="amber">late {attendance.summary.late}</Badge>
                <Badge tone="royal">leave {attendance.summary.approvedLeave}</Badge>
              </div>
            ) : null}
            {attendance.rows.length > 0 ? (
              <ul className="divide-y divide-slate-100">
                {attendance.rows.slice(0, 12).map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span className="flex items-center gap-2 text-slate-600">
                      <CalendarCheck2 className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                      {formatDate(row.date)}
                    </span>
                    <Badge tone={attendanceTone[row.status]}>{row.status}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No attendance records.</p>
            )}
          </Card>

          <Card>
            <CardHeader title="Guardian" />
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-slate-500">Name</dt>
                <dd className="text-slate-900">{student.guardianName ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Phone</dt>
                <dd className="text-slate-900">{student.guardianPhone ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="break-all text-slate-900">{student.guardianEmail ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Address</dt>
                <dd className="text-slate-900">{student.address ?? '—'}</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
