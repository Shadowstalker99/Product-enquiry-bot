import { NextResponse } from "next/server";
import { createOrder, listOrders, orderSchema } from "@/lib/jewelry-store";

export async function GET() {
  return NextResponse.json(listOrders());
}

export async function POST(request: Request) {
  const body = await request.json();
  const result = orderSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json({ error: "Complete the required order fields." }, { status: 400 });
  }

  try {
    return NextResponse.json({ order: createOrder(result.data) }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to place order." },
      { status: 400 },
    );
  }
}
