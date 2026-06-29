import { NextResponse } from "next/server";
import { listActionLedger } from "@/lib/jewelry-db";

export async function GET() {
  try {
    const ledger = listActionLedger();
    return NextResponse.json({ ledger });
  } catch (error) {
    return NextResponse.json({ error: "Failed to load action ledger" }, { status: 500 });
  }
}
