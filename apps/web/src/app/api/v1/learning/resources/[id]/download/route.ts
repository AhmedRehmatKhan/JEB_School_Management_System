import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/api/auth';
import { handleApiError } from '@/lib/api/respond';
import { createAdminClient } from '@/lib/supabase/admin';
import { getLearningResourceForViewer } from '@/lib/data/learning';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'learning.read');
    const { id } = await params;

    const resource = await getLearningResourceForViewer(id, {
      userId: caller.userId,
      roles: caller.roles,
    });

    const admin = createAdminClient();
    const { data, error } = await admin.storage
      .from('learning-resources')
      .createSignedUrl(resource.filePath, 120, { download: resource.fileName });

    if (error || !data?.signedUrl) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'download_failed', message: 'Could not prepare the download.' },
        },
        { status: 500 }
      );
    }

    return NextResponse.redirect(data.signedUrl, 307);
  } catch (error) {
    return handleApiError(error);
  }
}
