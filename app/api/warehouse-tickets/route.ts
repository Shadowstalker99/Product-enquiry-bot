import { NextResponse } from "next/server";
import { listWarehouseTickets, createWarehouseTicket } from "@/lib/jewelry-db";
import { z } from "zod";

const createTicketSchema = z.object({
  relatedId: z.string().min(1),
  itemType: z.enum(["custom_request", "standard_order"]),
  priority: z.enum(["Regular", "Project Certainty", "Occasion", "Reorder"]).default("Regular"),
});

export async function GET() {
  try {
    const tickets = listWarehouseTickets();
    return NextResponse.json({ tickets });
  } catch (error) {
    return NextResponse.json({ error: "Failed to load tickets" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const body = await request.json();
  const result = createTicketSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json({ error: "Invalid ticket data" }, { status: 400 });
  }

  try {
    const ticketId = createWarehouseTicket(result.data.relatedId, result.data.itemType, result.data.priority);
    return NextResponse.json({ ticketId }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Failed to create ticket" }, { status: 400 });
  }
}
