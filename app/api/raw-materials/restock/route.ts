import { NextResponse } from "next/server";
import { restockRawMaterial } from "@/lib/jewelry-db";
import { z } from "zod";

const restockSchema = z.object({
  materialId: z.string().min(1),
  quantity: z.number().positive(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const result = restockSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const { materialId, quantity } = result.data;
    restockRawMaterial(materialId, quantity);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Restock failed:", error);
    return NextResponse.json({ error: "Failed to restock material" }, { status: 500 });
  }
}
