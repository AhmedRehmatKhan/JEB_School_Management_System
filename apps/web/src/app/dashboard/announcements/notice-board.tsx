'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Megaphone } from 'lucide-react';
import { formatDate } from '@jeb/shared/utils';
import type { AnnouncementRow } from '@/lib/data/announcements';
import { audienceLabel } from '@/lib/communication-labels';
import { Badge, Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function NoticeBoard({ rows }: { rows: AnnouncementRow[] }) {
  const router = useRouter();
  const [working, setWorking] = useState<string | null>(null);

  const unread = rows.filter((row) => !row.isRead);

  async function markRead(id: string) {
    setWorking(id);
    await fetch(`/api/v1/communication/announcements/${id}/read`, { method: 'POST' });
    setWorking(null);
    router.refresh();
  }

  async function markAllRead() {
    setWorking('all');
    await Promise.all(
      unread.map((row) =>
        fetch(`/api/v1/communication/announcements/${row.id}/read`, { method: 'POST' })
      )
    );
    setWorking(null);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader
        title="Notice board"
        description="Published announcements for you, newest first."
        action={
          unread.length > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void markAllRead()}
              disabled={working !== null}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
              Mark all read ({unread.length})
            </Button>
          ) : undefined
        }
      />

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-slate-500">
          <Megaphone className="h-6 w-6 text-slate-300" aria-hidden />
          No announcements right now.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((row) => (
            <li key={row.id} className="flex items-start gap-3 py-3">
              <span
                aria-hidden
                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                  row.isRead ? 'bg-slate-200' : 'bg-bright-600'
                }`}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p
                    className={`text-sm ${row.isRead ? 'text-slate-600' : 'font-medium text-slate-900'}`}
                  >
                    {row.title}
                  </p>
                  <Badge tone="royal">{audienceLabel(row)}</Badge>
                  {row.expiresAt ? (
                    <span className="text-xs text-slate-400">
                      expires {formatDate(row.expiresAt)}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{row.body}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {row.creatorName ? `${row.creatorName} · ` : ''}
                  {row.publishedAt ? formatDate(row.publishedAt) : formatDate(row.createdAt)}
                </p>
              </div>
              {!row.isRead ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void markRead(row.id)}
                  disabled={working !== null}
                >
                  Mark read
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
