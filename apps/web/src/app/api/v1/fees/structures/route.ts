import { feeStructureCreateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { createFeeStructure, listFeeStructures } from '@/lib/data/fees';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'fees.read');
    const url = new URL(request.url);

    const structures = await listFeeStructures(
      { userId: caller.userId, roles: caller.roles },
      {
        academicYearId: url.searchParams.get('academicYearId') ?? undefined,
        classId: url.searchParams.get('classId') ?? undefined,
      }
    );

    return apiOk(structures);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'fees.manage');
    const body = feeStructureCreateSchema.parse(await request.json());

    const structure = await createFeeStructure(body, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'fee_structure.created',
      entityType: 'fee_structures',
      entityId: structure.id,
      after: {
        class_id: structure.classId,
        name: structure.name,
        amount_paisa: structure.amountPaisa,
      },
    });

    return apiOk(structure, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
