import type { BadgeTone } from '@/components/ui/card';

export function announcementStatusInfo(row: { isPublished: boolean; expiresAt: string | null }): {
  label: string;
  tone: BadgeTone;
} {
  if (!row.isPublished) return { label: 'Draft', tone: 'amber' };
  if (row.expiresAt && new Date(row.expiresAt).getTime() <= Date.now()) {
    return { label: 'Expired', tone: 'slate' };
  }
  return { label: 'Published', tone: 'green' };
}

export function audienceLabel(row: {
  className: string | null;
  sectionName: string | null;
}): string {
  if (row.sectionName && row.className) return `${row.className} — ${row.sectionName}`;
  if (row.className) return row.className;
  return 'Whole school';
}
