import { ASSESSMENT_TYPE_LABELS } from '@jeb/shared/constants';
import type { BadgeTone } from '@/components/ui/card';

export { ASSESSMENT_TYPE_LABELS };

export interface AssessmentStatusInfo {
  label: string;
  tone: BadgeTone;
}

export function assessmentStatusInfo(row: {
  isPublished: boolean;
  resultsReleasedAt: string | null;
}): AssessmentStatusInfo {
  if (row.resultsReleasedAt) return { label: 'Results released', tone: 'green' };
  if (row.isPublished) return { label: 'Published', tone: 'royal' };
  return { label: 'Draft', tone: 'amber' };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exponent;
  return `${value.toFixed(value >= 10 || exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}
