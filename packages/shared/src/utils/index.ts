import { SYNTHETIC_EMAIL_DOMAIN, USERNAME_REGEX, CLASS_LEVELS } from '../constants';
import type { ClassLevel } from '../constants';

export function deriveAuthEmail(username: string): string {
  const normalized = username.toLowerCase().trim();
  if (!USERNAME_REGEX.test(normalized)) {
    throw new Error('Invalid username format');
  }
  return `${normalized}@${SYNTHETIC_EMAIL_DOMAIN}`;
}

export function normalizeUsername(username: string): string {
  return username.toLowerCase().trim();
}

export function isValidUsername(username: string): boolean {
  return USERNAME_REGEX.test(username.toLowerCase());
}

export function getClassLevelLabel(level: ClassLevel): string {
  return `Class ${level}`;
}

export function isValidClassLevel(level: number): level is ClassLevel {
  return CLASS_LEVELS.includes(level as ClassLevel);
}

export function formatCurrency(amountMinor: number, currency = 'PKR'): string {
  const major = amountMinor / 100;
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(major);
}

export function parseCurrency(value: string): number {
  const number = Number(value.replace(/[^0-9.-]/g, ''));
  if (Number.isNaN(number)) return 0;
  return Math.round(number * 100);
}

export function formatDate(date: string | Date, locale = 'en-PK'): string {
  return new Date(date).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function formatDateTime(date: string | Date, locale = 'en-PK'): string {
  return new Date(date).toLocaleString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getAcademicYearLabel(startYear: number): string {
  return `${startYear}-${startYear + 1}`;
}

export function getCurrentAcademicYear(): number {
  const now = new Date();
  const month = now.getMonth() + 1;
  // Academic year in Pakistan typically starts in April/August
  // Using August as start
  return month >= 8 ? now.getFullYear() : now.getFullYear() - 1;
}
