import { NextResponse } from "next/server";
import { getLocations } from "@/lib/jewelry-db";

export async function GET() {
  try {
    const locations = getLocations();
    return NextResponse.json({ locations });
  } catch (error) {
    return NextResponse.json({ error: "Failed to load locations" }, { status: 500 });
  }
}
