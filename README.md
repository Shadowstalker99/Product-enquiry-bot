# Product Enquiry AI System: Deep-Dive Technical Specification

## 1. Executive Summary
The Product Enquiry AI System is an advanced, multi-channel stateful sales assistant built to transform unstructured customer chat into high-fidelity, actionable sales leads. Supported across standard HTTP webhook protocols and **Microsoft Teams**, the system moves beyond simple "Q&A" bots by implementing a **Memory-First Architecture**. It processes, remembers, judges, and escalates enquiries dynamically, ensuring a high-touch user experience while maintaining robust human oversight.

---

## 2. Core Architecture & Engines

The system is structured as a synchronized interaction between four distinct engines: Memory, Cognition, Logic, and Channel Integration.

### A. The Memory Engine (Stateful Persistence)
Located in `database.py`, this engine handles persistence—ensuring the AI remembers context across sessions.
*   **Session Management**: Every interaction is keyed to a unique `user_id`. When a message arrives, the engine performs a "Context Lookup" to locate any existing open `DRAFT`.
*   **The "Relational State Machine"**: Tracks leads through statuses (`DRAFT`, `SUBMITTED`, `URGENT`) to manage the lifecycle of an enquiry.
*   **Surgical Data Merging (Dynamic SQL)**:
    *   **The Problem**: Overwriting whole database rows would erase fields collected in previous turns.
    *   **The Solution**: The `update_enquiry` function dynamically constructs SQL `UPDATE` clauses to only overwrite non-null updates provided by the cognitive engine.

### B. The Cognitive Engine (Structured Perception)
Located in `ai_service.py`, this engine parses messy customer text into structured machine-readable JSON schemas.
*   **Type-Safe Extraction Protocol**: Uses a Pydantic bridge (`models.py`) to serve as a schema mold.
*   **Response Schema Enforcement**: Passes the Pydantic schema to the Gemini 2.5 Flash SDK (`response_schema` parameter), forcing the model to return syntactically valid JSON.
*   **Confidence Scoring**: Produces self-assessments (0.0 to 1.0) indicating parsing accuracy.

### C. The Logic Controller (Decision Judgment)
Located in `main.py`, this engine applies business rules to control automated interactions.
*   **Defensive Escalation (Safety Valve)**: Escalates to `URGENT` and freezes automation if:
    *   AI parsing confidence is low (< 0.65).
    *   The user is stuck repeating themselves (Retry Count >= 2).
    *   The user is completely off-topic after opening a draft.
*   **Mandatory Field Nudging**: Enforces the **"Big Three" Mandatory Fields** (`product_service`, `contact_info`, and `budget`). It prompts the customer for missing details in a continuous feedback loop.
*   **Finalization**: Changes draft state to `SUBMITTED` once all mandatory fields are filled.

### D. The Channel Integration Engine (Multi-Channel Interface)
Located in `main.py`, this engine adapts the core logic to different external message brokers.
*   **FastAPI Webhook**: An HTTP REST endpoint at `/webhook` for custom web applications or simple chat integrations.
*   **Microsoft Teams Connector**: A bot integration at `/api/messages` built using the official Bot Framework SDK (`botbuilder-core`). It handles TurnContext extraction, deserializes Activity objects, and pushes responses back to MS Teams channels.

---

## 3. The Lifecycle of a Message (The Internal Chain)

```mermaid
sequenceDiagram
    participant Client as User / MS Teams
    participant Ingress as main.py (Endpoints)
    participant DB as database.py (SQLite)
    participant AI as ai_service.py (Gemini 2.5 Flash)
    
    Client->>Ingress: Inbound Message (Text, User ID)
    Ingress->>DB: Log message to chat_logs (Audit Trail)
    Ingress->>DB: Query for active 'DRAFT'
    DB-->>Ingress: Return draft state if exists
    Ingress->>AI: Send prompt + chat context
    AI-->>Ingress: Parse into structured JSON
    Ingress->>Ingress: Run Logic Controller (Confidence/Friction checks)
    alt State is Valid & Incomplete
        Ingress->>DB: Save updates (Surgical database patch)
        Ingress-->>Client: Nudge prompt (request missing fields)
    else State Escalated (Low confidence/Friction)
        Ingress->>DB: Mark status as 'URGENT'
        Ingress-->>Client: Fallback hand-off message
    else All Fields Gathered
        Ingress->>DB: Save updates & Mark status as 'SUBMITTED'
        Ingress-->>Client: Confirmation response
    end
```

---

## 4. The Oversight Layer (Admin View)

Accessible at `/admin`, the dashboard is a **Human-in-the-Loop** control panel.
*   **Live Statistics Dashboard**: High-level counters for total, draft, and urgent enquiries.
*   **Color-Coded Badges**: Color-coded badges (Green/Yellow/Red) representing the AI's confidence score to signal trust levels to agents.
*   **Search & Filters**: Supports table filtering by status (`DRAFT`, `SUBMITTED`, `URGENT`) and searching by user IDs/customer names.
*   **Conversational Logs Modal**: Agents can view the direct message stream from `chat_logs`, ensuring context is preserved prior to human intervention.

---

## 5. Technical Setup & Deployment

### Environment Configuration
Create a `.env` file in the project root:
```env
# Gemini API Settings
GEMINI_API_KEY=your_gemini_api_key_here

# Microsoft Teams Bot Settings (for production/adapter authentication)
MICROSOFT_APP_ID=your_microsoft_app_id_here
MICROSOFT_APP_PASSWORD=your_microsoft_app_password_here
```

### Dependencies Installation
Activate your virtual environment and install the required modules:
```bash
source venv/bin/activate
pip install fastapi uvicorn google-genai pydantic botbuilder-core
```

### Running the Server
```bash
uvicorn main:app --host 0.0.0.0 --port 8000
```

### Local Testing with Microsoft Teams
To test the Microsoft Teams Bot locally:
1. Run an ngrok tunnel: `ngrok http 8000`.
2. Configure a Teams bot channel or use the **Bot Framework Emulator** pointing to `http://localhost:8000/api/messages`.

---

## 6. Project Milestones & Roadmap

### Completed Features
*   [x] Core relational database schema & state transitions (`DRAFT`, `SUBMITTED`, `URGENT`).
*   [x] Structured data extraction leveraging the Google GenAI SDK and Gemini 2.5 Flash.
*   [x] Dynamic SQL engine preventing lead data erasure.
*   [x] Live interactive admin oversight dashboard with conversation audit logging.
*   [x] Microsoft Teams endpoint integration using Bot Framework.

### Upcoming Roadmap
*   [ ] **Direct Human Takeover**: Allow admins to reply directly to the chat interface from the Admin Dashboard.
*   [ ] **Lead Export Engine**: One-click CSV/JSON exporting of `SUBMITTED` enquiries.
*   [ ] **Automated Alerts**: Email or Slack alerts when a draft transitions to `URGENT`.

