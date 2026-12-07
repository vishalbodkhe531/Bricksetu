import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { TransportService } from '@/features/transport/services/transport.service';
import { createBrickDeliverySchema } from '@/features/transport/schemas/brick-delivery.schema';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const deliveries = await TransportService.listBrickDeliveries(user.organization_id);
    return NextResponse.json(deliveries);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    console.error('[GET /api/transport/brick-deliveries]', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    if (!['owner', 'manager', 'admin', 'supervisor'].includes((user.role || '').toLowerCase())) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = createBrickDeliverySchema.parse(await req.json());
    const delivery = await TransportService.createBrickDelivery(
      user.organization_id,
      user.id,
      body
    );
    return NextResponse.json(delivery, { status: 201 });
  } catch (error: unknown) {
    const isZodError = (error as { name?: string })?.name === 'ZodError';
    const message = isZodError
      ? (error as { issues?: { message: string }[] })?.issues?.[0]?.message || 'Validation failed'
      : error instanceof Error
        ? error.message
        : 'Internal Server Error';
    console.error('[POST /api/transport/brick-deliveries]', error);
    return NextResponse.json({ error: message }, { status: isZodError ? 400 : 400 });
  }
}

