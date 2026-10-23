import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser, can } from '@/lib/auth/session';
import { listAuditLogs } from '@/lib/data/audit';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';

export const metadata: Metadata = {
  title: 'Audit log',
};

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;

  if (!can(user, 'audit.read')) {
    redirect('/dashboard');
  }

  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);
  const result = await listAuditLogs({ page, limit: 25 });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Audit log"
        description="A record of sensitive actions performed in the system."
      />

      <Card className="overflow-hidden p-0">
        <div className="divide-y divide-slate-100 sm:hidden">
          {result.rows.length === 0 ? (
            <p className="px-4 py-10 text-sm text-slate-500">No audit entries yet.</p>
          ) : (
            result.rows.map((row) => (
              <div key={row.id} className="px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {row.actor_username ? (
                      <>
                        <p className="truncate text-sm font-medium text-slate-900">
                          {row.actor_name ?? row.actor_username}
                        </p>
                        <p className="text-xs text-slate-500">@{row.actor_username}</p>
                      </>
                    ) : (
                      <p className="text-sm text-slate-400">system</p>
                    )}
                  </div>
                  <time
                    dateTime={row.created_at}
                    className="shrink-0 text-right text-xs text-slate-500"
                  >
                    {new Date(row.created_at).toLocaleString('en-PK', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </time>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700">
                    {row.action}
                  </code>
                  <span className="text-xs text-slate-500">
                    {row.entity_type}
                    {row.entity_id ? ` · ${row.entity_id.slice(0, 8)}…` : ''}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
        <div className="table-scroll hidden overflow-x-auto sm:block">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-3 font-semibold">Time</th>
                <th className="px-4 py-3 font-semibold">Actor</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Entity</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                    No audit entries yet.
                  </td>
                </tr>
              ) : (
                result.rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {new Date(row.created_at).toLocaleString('en-PK', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3">
                      {row.actor_username ? (
                        <span className="font-medium text-slate-900">
                          {row.actor_name ?? row.actor_username}
                          <span className="ml-1 text-xs font-normal text-slate-500">
                            @{row.actor_username}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400">system</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700">
                        {row.action}
                      </code>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {row.entity_type}
                      {row.entity_id ? (
                        <span className="ml-1 text-xs text-slate-400">
                          {row.entity_id.slice(0, 8)}…
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>
            {result.total} entr{result.total === 1 ? 'y' : 'ies'} · page {result.page} of{' '}
            {result.totalPages}
          </span>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            {result.page > 1 ? (
              <Link
                href={`/dashboard/audit?page=${result.page - 1}`}
                className="inline-flex w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:w-auto"
              >
                Previous
              </Link>
            ) : (
              <span className="inline-flex w-full items-center justify-center rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-300 sm:w-auto">
                Previous
              </span>
            )}
            {result.page < result.totalPages ? (
              <Link
                href={`/dashboard/audit?page=${result.page + 1}`}
                className="inline-flex w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:w-auto"
              >
                Next
              </Link>
            ) : (
              <span className="inline-flex w-full items-center justify-center rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-300 sm:w-auto">
                Next
              </span>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
