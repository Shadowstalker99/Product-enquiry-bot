import { NextResponse } from "next/server";
import { getRawMaterials } from "@/lib/jewelry-db";

export async function GET() {
  try {
    const rawMaterials = getRawMaterials();
    return NextResponse.json({ rawMaterials });
  } catch (error) {
    return NextResponse.json({ error: "Failed to load raw materials" }, { status: 500 });
  }
}
