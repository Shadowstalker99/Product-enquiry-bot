import { NextRequest, NextResponse } from 'next/server';
import { parseMessage } from '@/lib/ai-service';
import { getBotSession, updateBotSession, clearBotSession, getDatabase } from '@/lib/jewelry-db';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { user_id, text } = body;

    if (!user_id || !text) {
      return NextResponse.json({ error: "user_id and text are required" }, { status: 400 });
    }

    // 1. Log chat in action_ledger for auditing (optional, but mimicking python logic)
    const db = getDatabase();
    db.prepare('INSERT INTO action_ledger (created_at, action_type, description) VALUES (?, ?, ?)')
      .run(new Date().toISOString(), 'bot_chat', `User: ${user_id} | Msg: ${text}`);

    // 2. Fetch existing session
    const session = getBotSession(user_id) || {
      user_id,
      rso_name: null,
      store_location: null,
      customer_name: null,
      product_service: null,
      contact_info: null,
      budget: null,
      details: null,
      image_data: null,
      retry_count: 0
    };

    // 3. Prepare context from existing session
    const context = `
Current Draft:
- RSO Name: ${session.rso_name || 'Missing'}
- Store: ${session.store_location || 'Missing'}
- Customer: ${session.customer_name || 'Missing'}
- Product: ${session.product_service || 'Missing'}
- Contact: ${session.contact_info || 'Missing'}
- Budget: ${session.budget || 'Missing'}
    `;

    // 4. Parse with Gemini
    const aiResponse = await parseMessage(text, context);
    const extracted = aiResponse.extracted_data;

    // 5. Update session with new extracted fields
    const updates: any = {};
    if (extracted.rso_name && !session.rso_name) updates.rso_name = extracted.rso_name;
    if (extracted.store_location && !session.store_location) updates.store_location = extracted.store_location;
    if (extracted.customer_name && !session.customer_name) updates.customer_name = extracted.customer_name;
    if (extracted.product_service && !session.product_service) updates.product_service = extracted.product_service;
    if (extracted.contact_info && !session.contact_info) updates.contact_info = extracted.contact_info;
    if (extracted.budget && !session.budget) updates.budget = extracted.budget;
    if (extracted.details && !session.details) updates.details = extracted.details;
    if (extracted.image_data && !session.image_data) updates.image_data = extracted.image_data;

    updateBotSession(user_id, updates);

    // 6. Check if all required fields are present
    const missing = [];
    const currentSession = getBotSession(user_id)!;
    if (!currentSession.rso_name) missing.push("Your Name (RSO)");
    if (!currentSession.store_location) missing.push("Store Location");
    if (!currentSession.customer_name) missing.push("Customer Name");
    if (!currentSession.product_service) missing.push("Product/Service");
    if (!currentSession.contact_info) missing.push("Contact Info");
    if (!currentSession.budget) missing.push("Budget");

    // 7. Logic flow based on missing fields
    if (missing.length > 0) {
      if (aiResponse.confidence_score < 0.6) {
        // Confusion state
        updateBotSession(user_id, { retry_count: currentSession.retry_count + 1 });
        return NextResponse.json({
          reply: "I'm having trouble understanding. Please provide the missing details clearly: " + missing.join(", ")
        });
      } else {
        // Normal missing fields prompt
        return NextResponse.json({
          reply: "Got it. I still need the following details to complete the enquiry: " + missing.join(", ")
        });
      }
    } else {
      // 8. All fields collected! Create the CustomOrder
      const newOrderId = `ORD-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
      const customerId = `CUS-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;

      // Insert temporary customer just for FK constraint
      db.prepare('INSERT OR IGNORE INTO customers (id, name, phone, created_at) VALUES (?, ?, ?, ?)')
        .run(customerId, currentSession.customer_name, currentSession.contact_info, new Date().toISOString());

      db.prepare(`
        INSERT INTO custom_orders (
          id, created_at, customer_id, category_id, description, requested_weight, budget_range,
          contact_name, contact_phone, placed_by_role, placed_by_name, estimate_low, estimate_high, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        newOrderId,
        new Date().toISOString(),
        customerId,
        "CAT-UNKNOWN",
        currentSession.product_service + (currentSession.details ? ` | ${currentSession.details}` : ''),
        0, // default requested_weight
        currentSession.budget,
        currentSession.customer_name,
        currentSession.contact_info,
        "employee", // placed_by_role
        currentSession.rso_name, // placed_by_name
        0, 0, // estimates
        "Enquiry received" // status
      );

      // Clear the session
      clearBotSession(user_id);

      return NextResponse.json({
        reply: `Success! The enquiry has been finalized and submitted into the system. Order ID: ${newOrderId}`
      });
    }

  } catch (error: any) {
    console.error("Bot Webhook Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
