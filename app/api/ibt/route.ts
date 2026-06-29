import { NextResponse } from "next/server";
import { authorizeIBT } from "@/lib/jewelry-db";
import { z } from "zod";

const ibtSchema = z.object({
  productCode: z.string().min(1),
  sourceLocationId: z.string().min(1),
  targetLocationId: z.string().min(1),
  quantity: z.number().min(1).default(1),
});

export async function POST(request: Request) {
  const body = await request.json();
  const result = ibtSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json({ error: "Invalid IBT request parameters" }, { status: 400 });
  }

  try {
    authorizeIBT(result.data.productCode, result.data.sourceLocationId, result.data.targetLocationId, result.data.quantity);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to authorize IBT" },
      { status: 400 }
    );
  }
}
