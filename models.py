from pydantic import BaseModel
from typing import Optional, List

class EnquiryData(BaseModel):
    customer_name: Optional[str]
    product_service: Optional[str]
    contact_info: Optional[str]
    budget: Optional[str]
    details: Optional[str]

class AIResponse(BaseModel):
    is_enquiry: bool
    confidence_score: float
    data: Optional[EnquiryData] = None
    missing_fields: List[str] = []
