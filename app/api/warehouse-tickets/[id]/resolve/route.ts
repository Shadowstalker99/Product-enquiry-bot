import { NextResponse } from "next/server";
import { resolveWarehouseTicket } from "@/lib/jewelry-db";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  const { id } = await context.params;

  try {
    resolveWarehouseTicket(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to resolve ticket" },
      { status: 400 }
    );
  }
}
