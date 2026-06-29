import { NextResponse } from "next/server";
import { customOrderWorkflowSchema, updateCustomOrderWorkflow } from "@/lib/jewelry-store";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const body = await request.json();
  const result = customOrderWorkflowSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json({ error: "Provide a valid workflow action and actor role." }, { status: 400 });
  }

  try {
    return NextResponse.json({ customOrder: updateCustomOrderWorkflow(id, result.data) });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to update custom order workflow." },
      { status: 400 },
    );
  }
}
