import { feeStructureUpdateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { updateFeeStructure } from '@/lib/data/fees';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'fees.manage');
    const { id } = await context.params;
    const body = feeStructureUpdateSchema.parse(await request.json());

    const structure = await updateFeeStructure(id, body, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'fee_structure.updated',
      entityType: 'fee_structures',
      entityId: id,
      after: {
        name: structure.name,
        amount_paisa: structure.amountPaisa,
        is_active: structure.isActive,
      },
    });

    return apiOk(structure);
  } catch (error) {
    return handleApiError(error);
  }
}
