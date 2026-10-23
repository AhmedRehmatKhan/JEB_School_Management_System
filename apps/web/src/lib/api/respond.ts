import 'server-only';

import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { isApiError } from './errors';

export function apiOk<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ success: true, data }, init);
}

export function apiFail(
  status: number,
  code: string,
  message: string,
  details?: Record<string, string[]>
) {
  return NextResponse.json({ success: false, error: { code, message, details } }, { status });
}

export function handleApiError(error: unknown) {
  if (isApiError(error)) {
    return apiFail(error.status, error.code, error.message, error.details);
  }
  if (error instanceof ZodError) {
    const details: Record<string, string[]> = {};
    for (const issue of error.issues) {
      const key = issue.path.join('.') || 'form';
      details[key] = [...(details[key] ?? []), issue.message];
    }
    return apiFail(422, 'validation_error', 'The submitted data is invalid.', details);
  }
  console.error('[api] Unhandled error:', error);
  return apiFail(500, 'internal_error', 'Something went wrong. Please try again.');
}
