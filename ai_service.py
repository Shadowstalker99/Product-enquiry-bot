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
You are an internal data-entry assistant for a Retail Sales Officer (RSO). The RSO will provide you with details of a customer's enquiry. 
Extract the following fields from their message:
- rso_name: The name of the RSO entering the data.
- store_location: The specific store or branch where the RSO is located.
- customer_name: The name of the customer.
- product_service: The product or service they are interested in.
- contact_info: Customer's email or phone number.
- budget: Any mention of price or budget.
- details: Any other specific requirements.
- image_data: Any base64 image string provided.

Return a JSON object matching the requested schema. 
If a field is not present, return null.
Set is_enquiry to true if the message describes an enquiry.
List all fields that are still missing from the conversation in 'missing_fields' so the system can prompt the RSO. Expect professional input.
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
