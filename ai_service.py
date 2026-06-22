import os
import json
import time
from google import genai
from google.genai import types
from dotenv import load_dotenv
from models import AIResponse, EnquiryData

load_dotenv()

# Setup Gemini with the new SDK
client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

SYSTEM_PROMPT = """
You are an expert sales assistant. Your job is to extract product enquiry details from customer messages.
Fields to extract:
- customer_name: The name of the customer.
- product_service: The product or service they are interested in.
- contact_info: Email or phone number.
- budget: Any mention of price or budget.
- details: Any other specific requirements.

Return a JSON object matching the requested schema. 
If a field is not present, return null.
Set is_enquiry to true if the user is showing interest in a product or service.
List all fields that are still missing from the conversation in 'missing_fields'.
"""

def parse_message(message_text: str, context: str = "") -> AIResponse:
    max_retries = 3
    delay = 1.0
    
    for attempt in range(max_retries):
        try:
            prompt_content = f"{SYSTEM_PROMPT}\n\n"
            if context:
                prompt_content += f"Conversation history for context:\n{context}\n\n"
            prompt_content += f"User message to analyze: {message_text}"

            response = client.models.generate_content(
                model='gemini-2.5-flash',
                contents=prompt_content,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=AIResponse,
                ),
            )
            
            # Parse the JSON string
            return AIResponse.model_validate_json(response.text)
            
        except Exception as e:
            error_str = str(e)
            is_transient = "503" in error_str or "429" in error_str or "unavailable" in error_str.lower()
            
            if is_transient and attempt < max_retries - 1:
                print(f"Gemini Transient Error (Attempt {attempt + 1}/{max_retries}): {e}. Retrying in {delay}s...")
                time.sleep(delay)
                delay *= 2
            else:
                print(f"Gemini Error (Attempt {attempt + 1}/{max_retries}): {e}")
                return AIResponse(is_enquiry=False, confidence_score=0.0, data=None, missing_fields=[])
