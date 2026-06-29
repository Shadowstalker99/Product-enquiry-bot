import { NextResponse } from "next/server";
import { getAnalytics } from "@/lib/jewelry-db";

export async function GET() {
  try {
    const analytics = getAnalytics();
    return NextResponse.json({ analytics });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load analytics" },
      { status: 500 }
    );
  }
}
