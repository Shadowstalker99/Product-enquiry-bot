import { NextResponse } from "next/server";
import { getCatalog } from "@/lib/jewelry-store";

export async function GET() {
  return NextResponse.json(getCatalog());
}
