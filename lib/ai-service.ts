import { GoogleGenAI, Type, Schema } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const SYSTEM_PROMPT = `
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
`;

export type EnquiryData = {
  rso_name: string | null;
  store_location: string | null;
  customer_name: string | null;
  product_service: string | null;
  contact_info: string | null;
  budget: string | null;
  details: string | null;
  image_data: string | null;
};

export type AIResponse = {
  is_enquiry: boolean;
  extracted_data: EnquiryData;
  missing_fields: string[];
  confidence_score: number;
};

const responseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    is_enquiry: { type: Type.BOOLEAN },
    extracted_data: {
      type: Type.OBJECT,
      properties: {
        rso_name: { type: Type.STRING, nullable: true },
        store_location: { type: Type.STRING, nullable: true },
        customer_name: { type: Type.STRING, nullable: true },
        product_service: { type: Type.STRING, nullable: true },
        contact_info: { type: Type.STRING, nullable: true },
        budget: { type: Type.STRING, nullable: true },
        details: { type: Type.STRING, nullable: true },
        image_data: { type: Type.STRING, nullable: true },
      },
    },
    missing_fields: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    confidence_score: { type: Type.NUMBER },
  },
  required: ["is_enquiry", "extracted_data", "missing_fields", "confidence_score"],
};

export async function parseMessage(messageText: string, context: string = ""): Promise<AIResponse> {
  const maxRetries = 3;
  const delay = 1000;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      let promptContent = `${SYSTEM_PROMPT}\n\n`;
      if (context) {
        promptContent += `Conversation history for context:\n${context}\n\n`;
      }
      promptContent += `User message to analyze: ${messageText}`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: promptContent,
        config: {
          responseMimeType: 'application/json',
          responseSchema: responseSchema,
        },
      });

      if (!response.text) {
        throw new Error("No text returned from Gemini");
      }

      return JSON.parse(response.text) as AIResponse;
    } catch (e: any) {
      const errorStr = String(e);
      const isTransient = errorStr.includes('503') || errorStr.includes('429') || errorStr.toLowerCase().includes('unavailable');

      if (isTransient && attempt < maxRetries - 1) {
        console.warn(`Gemini Transient Error (Attempt ${attempt + 1}/${maxRetries}): ${e}. Retrying in ${delay}ms...`);
        await new Promise(res => setTimeout(res, delay));
      } else {
        throw e;
      }
    }
  }
  
  throw new Error("Failed to parse message after retries");
}
