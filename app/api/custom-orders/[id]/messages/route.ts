import { NextResponse } from "next/server";
import {
  createCustomOrderMessage,
  customOrderMessageSchema,
  getCustomOrderDetails,
} from "@/lib/jewelry-store";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;

  try {
    return NextResponse.json(getCustomOrderDetails(id));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to load custom order conversation." },
      { status: 404 },
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const body = await request.json();
  const result = customOrderMessageSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json({ error: "Complete the sender and message fields." }, { status: 400 });
  }

  try {
    return NextResponse.json({ message: createCustomOrderMessage(id, result.data) }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to add message." },
      { status: 400 },
    );
  }
}
