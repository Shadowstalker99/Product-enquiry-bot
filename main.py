from fastapi import FastAPI, Request, Response
from fastapi.responses import FileResponse
from pydantic import BaseModel
import os
import ai_service
import database
import models
from botbuilder.core import (
    BotFrameworkAdapter,
    BotFrameworkAdapterSettings,
    TurnContext,
)
from botbuilder.schema import Activity

app = FastAPI()

# Initialize Database on startup
@app.on_event("startup")
def startup_event():
    database.init_db()

# --- Teams Bot Configuration ---
SETTINGS = BotFrameworkAdapterSettings(
    os.getenv("MICROSOFT_APP_ID"), 
    os.getenv("MICROSOFT_APP_PASSWORD")
)
ADAPTER = BotFrameworkAdapter(SETTINGS)

class ChatMessage(BaseModel):
    user_id: str
    text: str

@app.get("/")
def read_root():
    return {"status": "online", "system": "Product Enquiry AI - Stateful"}

def process_customer_message(user_id: str, text: str) -> str:
    """Core logic to handle enquiry state and AI parsing, shared by all channels."""
    # 0. Log the customer message
    database.log_chat(user_id, "customer", text)
    
    # 1. Check for existing Draft
    existing_draft = database.get_draft_enquiry(user_id)
    
    # Retrieve previous conversation logs for context
    logs = database.get_chat_logs(user_id)
    context_str = ""
    for log in logs[:-1]:
        context_str += f"{log['sender']}: {log['message']}\n"
    
    # 2. Brain: Parse the message with context
    ai_result = ai_service.parse_message(text, context_str)
    print(f"DEBUG: is_enquiry={ai_result.is_enquiry}, confidence={ai_result.confidence_score}")
    
    reply_text = ""

    # 3. Logic: Decide how to respond
    if not ai_result.is_enquiry and not existing_draft:
        reply_text = "Hi! I'm your assistant. Are you looking for a quote or info on our products?"
    
    # Case: We have an existing draft and the user is providing more info
    elif existing_draft:
        enquiry_id = existing_draft['id']
        
        # --- URGENT Triggers ---
        if ai_result.confidence_score < 0.65 or existing_draft['retry_count'] >= 2 or not ai_result.is_enquiry:
            database.mark_enquiry_urgent(enquiry_id)
            reply_text = "I'm having a little trouble understanding. A human agent has been notified and will review your request shortly."
        else:
            # Merge new info from AI into existing draft
            updates = {"confidence_score": ai_result.confidence_score}
            if ai_result.data:
                updates.update({
                    "customer_name": ai_result.data.customer_name or existing_draft['customer_name'],
                    "product_service": ai_result.data.product_service or existing_draft['product_service'],
                    "contact_info": ai_result.data.contact_info or existing_draft['contact_info'],
                    "budget": ai_result.data.budget or existing_draft['budget'],
                    "details": ai_result.data.details or existing_draft['details']
                })
            
            # Update the database
            database.update_enquiry(enquiry_id, updates, increment_retry=True)
            
            # Check if now complete (including budget)
            updated_draft = database.get_draft_enquiry(user_id)
            if updated_draft['product_service'] and updated_draft['contact_info'] and updated_draft['budget']:
                database.finalize_enquiry(enquiry_id)
                reply_text = f"Perfect! I've updated your enquiry for {updated_draft['product_service']}. We will reach out soon."
            else:
                # Still missing something
                missing = []
                if not updated_draft['product_service']: missing.append("product/service")
                if not updated_draft['contact_info']: missing.append("email/phone")
                if not updated_draft['budget']: missing.append("budget")
                reply_text = f"Thanks! I still need your {', '.join(missing)} to finish the request."

    # Case: New Enquiry
    else:
        # --- URGENT Triggers for New Enquiry ---
        if ai_result.confidence_score < 0.65:
            # Create a new draft and immediately mark it as urgent
            database.create_enquiry(user_id, ai_result.data, ai_result.confidence_score)
            new_draft = database.get_draft_enquiry(user_id)
            database.mark_enquiry_urgent(new_draft['id'])
            reply_text = "I'm having a little trouble understanding. A human agent has been notified and will review your request shortly."
        else:
            # Create a new draft
            database.create_enquiry(user_id, ai_result.data, ai_result.confidence_score)
            new_draft = database.get_draft_enquiry(user_id)
            
            if not ai_result.missing_fields:
                database.finalize_enquiry(new_draft['id'])
                reply_text = f"Got it! I've recorded your enquiry for {ai_result.data.product_service}."
            else:
                reply_text = f"I've started a request for you. Could you please provide your {', '.join(ai_result.missing_fields)}?"

    # 4. Log the system reply and return
    database.log_chat(user_id, "system", reply_text)
    return reply_text

@app.post("/webhook")
async def chat_endpoint(msg: ChatMessage):
    reply = process_customer_message(msg.user_id, msg.text)
    return {"reply": reply}

# --- Teams Bot Endpoint ---
@app.post("/api/messages")
async def messages_endpoint(request: Request):
    # Main bot logic wrapper for Bot Framework
    if "application/json" in request.headers.get("Content-Type", ""):
        body = await request.json()
    else:
        return Response(status_code=415)

    activity = Activity().deserialize(body)
    auth_header = request.headers.get("Authorization", "")

    async def aux_func(turn_context: TurnContext):
        if activity.type == "message":
            user_id = activity.from_property.id
            text = activity.text
            # Use the shared core logic
            reply_text = process_customer_message(user_id, text)
            await turn_context.send_activity(reply_text)

    try:
        response = await ADAPTER.process_activity(activity, auth_header, aux_func)
        if response:
            return Response(content=response.body, status_code=response.status)
        return Response(status_code=201)
    except Exception as e:
        print(f"Teams Error: {e}")
        return Response(status_code=500)

# --- Admin View Endpoints ---
@app.get("/admin")
def admin_page():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    return FileResponse(os.path.join(base_dir, "admin.html"))

@app.get("/admin/enquiries")
def get_all_enquiries(status: str = None):
    enquiries = database.get_all_enquiries(status)
    return {"enquiries": enquiries}

@app.get("/admin/enquiries/{enquiry_id}")
def get_enquiry(enquiry_id: int):
    enquiry = database.get_enquiry_by_id(enquiry_id)
    if not enquiry:
        return {"error": "Enquiry not found"}
    return {"enquiry": enquiry}

@app.get("/admin/users/{user_id}/logs")
def get_user_chat_logs(user_id: str):
    logs = database.get_chat_logs(user_id)
    return {"logs": logs}
