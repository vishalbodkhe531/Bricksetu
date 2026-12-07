import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { TransportService } from '@/features/transport/services/transport.service';
import { recordDeliveryPaymentSchema } from '@/features/transport/schemas/brick-delivery.schema';

export const runtime = 'nodejs';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    if (!['owner', 'manager', 'admin', 'accountant'].includes((user.role || '').toLowerCase())) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await context.params;
    const body = recordDeliveryPaymentSchema.parse(await req.json());
    const updated = await TransportService.recordBrickDeliveryPayment(
      user.organization_id,
      user.id,
      id,
      body
    );
    return NextResponse.json(updated);
  } catch (error: unknown) {
    const isZodError = (error as { name?: string })?.name === 'ZodError';
    const message = isZodError
      ? (error as { issues?: { message: string }[] })?.issues?.[0]?.message || 'Validation failed'
      : error instanceof Error
        ? error.message
        : 'Internal Server Error';
    console.error('[POST /api/transport/brick-deliveries/[id]/payments]', error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

