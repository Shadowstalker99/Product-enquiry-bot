import { NextResponse } from "next/server";
import { getNetworkInventory } from "@/lib/jewelry-db";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const productCode = searchParams.get("productCode");

  if (!productCode) {
    return NextResponse.json({ error: "Product code is required" }, { status: 400 });
  }

  try {
    const inventory = getNetworkInventory(productCode);
    return NextResponse.json({ inventory });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch network inventory" },
      { status: 500 }
    );
  }
}
