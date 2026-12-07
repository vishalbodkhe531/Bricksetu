import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { TransportService } from '@/features/transport/services/transport.service';
import { updateDeliveryStatusSchema } from '@/features/transport/schemas/brick-delivery.schema';

export const runtime = 'nodejs';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = await context.params;
    const delivery = await TransportService.getBrickDeliveryById(
      user.organization_id,
      id
    );
    if (!delivery) {
      return NextResponse.json({ error: 'Brick delivery trip not found' }, { status: 404 });
    }
    return NextResponse.json(delivery);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    console.error('[GET /api/transport/brick-deliveries/[id]]', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    if (!['owner', 'manager', 'admin', 'supervisor'].includes((user.role || '').toLowerCase())) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await context.params;
    const body = updateDeliveryStatusSchema.parse(await req.json());
    const updated = await TransportService.updateBrickDeliveryStatus(
      user.organization_id,
      id,
      body.status
    );
    return NextResponse.json(updated);
  } catch (error: unknown) {
    const isZodError = (error as { name?: string })?.name === 'ZodError';
    const message = isZodError
      ? (error as { issues?: { message: string }[] })?.issues?.[0]?.message || 'Validation failed'
      : error instanceof Error
        ? error.message
        : 'Internal Server Error';
    console.error('[PATCH /api/transport/brick-deliveries/[id]]', error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
