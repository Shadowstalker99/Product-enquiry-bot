import { NextResponse } from 'next/server';
import { createCustomOrder, customOrderSchema } from '@/lib/jewelry-store';
import { listPersistedCustomOrders } from '@/lib/jewelry-db';

export async function GET() {
  return NextResponse.json(listPersistedCustomOrders());
}

export async function POST(request: Request) {
  const body = await request.json();
  const parseResult = customOrderSchema.safeParse(body);

  if (!parseResult.success) {
    return NextResponse.json(
      { error: 'Complete the required custom order fields.' },
      { status: 400 },
    );
  }

  try {
    const customOrder = createCustomOrder(parseResult.data);
    return NextResponse.json({ customOrder }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to create custom request.' },
      { status: 400 },
    );
  }
}