# Echo Persona — Product Plan & Architecture

> **Vision:** A private, deeply personal AI companion and living memory archive where users can create virtual personas—or preserve the voice, personality, and memories of loved ones who have passed—and talk with them naturally through text, voice notes, and real-time voice calls.

---

## 1. What We Are Building

**Echo Persona** bridges the gap between static memory archives (photos, old chats, voice memos) and generic AI chatbots. Instead of a robotic assistant, each persona feels like a real, continuous relationship:

1. **Persona Studio (Identity & Personality):**
   - Create a **Memorial Archive** (loved one who passed away), **Virtual Partner**, **Friend**, or **Mentor**.
   - Configure speaking style, catchphrases, backstory, and personality sliders (Warmth, Humor, Curiosity).
2. **Voice Cloning & Live Calling:**
   - Upload a short audio sample (15–60s `.wav` / `.mp3`) or legacy voice recordings to clone the person's voice.
   - Seamless switching between text chat, playable voice notes, and **real-time low-latency voice calls** with a living animated avatar.
3. **Knowledge, Skills & File Ingestion:**
   - Upload WhatsApp/iMessage chat exports, journals, letters, PDFs, notes, and photos.
   - Define custom skills, habits, and interests so the persona responds with authentic phrasing and domain knowledge.
4. **Long-Term Episodic Memory:**
   - Automatically extracts and stores key facts, preferences, dates, and inside jokes from conversations.
   - Users can view, pin, edit, or delete memories inside the **Memory Vault**—or confirm inline when the AI asks *"Save this moment to memory?"*.
5. **Proactive Follow-Ups:**
   - The persona doesn't just wait to be prompted—it initiates natural check-ins and follow-up questions based on stored memories (e.g., *"Hey, how did your product pitch go today?"*).

---

## 2. UI / UX & Motion Design

Our interface combines three proven design patterns while avoiding generic "AI slop":

- **Muse AI Spatial 3-Column Dark Layout (`#141414` / `#181818` / `#161616`):**
  - **Left Icon Rail:** Slim `56px` navigation rail for Chats, Search, Memories, Proactive Follow-ups, Personas, Files, and `+ New`.
  - **Collapsible Persona Slider (Claude / ChatGPT style):** Smoothly slides open to switch between created personas.
  - **Right Profile & Timeline Inspector:** Centered **living animated avatar** (subtle breathing motion, voice/thinking aura ring), `Connected` status, 4-tab segmented pill (`Activity`, `Voice & Consent`, `Memory Vault`, `Files & Skills`), and collapsible `Today` / `Yesterday` timelines.
- **Messaging Thread (Apple Messages / WhatsApp / Instagram DM style):**
  - Grouped message bubbles with dynamic corner radii, `Read` receipts, Tapback emoji reactions, quoted replies, and playable voice-note waveforms.
  - Floating bottom pill composer (`+` attachment, `Message`, `Mic` / Send arrow).
- **3-Layer Progressive Disclosure & Multitasking:**
  - Proactive messages show a clean `Recalled 1 memory` pill that expands inline to reveal the exact memory source.
  - Live voice calls can be **minimized** into a floating live orb pill so users can browse chats and memories mid-call.

---

## 3. Tech Stack

### Frontend (Implemented in `/frontend`)
| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | Next.js 16 (App Router) + React 19 | Fast SSR/static shell & API routes |
| **Language** | TypeScript 5 | End-to-end type safety |
| **Styling** | Tailwind CSS v4 | Matte dark design tokens & responsive layout |
| **Animation** | Framer Motion | Spring physics, slider transitions, living avatar & orb |
| **Icons** | Lucide React | Crisp monochrome iconography |

### Backend & AI Layer (Planned)
| Layer | Recommended Stack | Purpose |
| :--- | :--- | :--- |
| **LLM Brain** | Gemini / OpenAI / Claude (via API) | Persona roleplay, reasoning & proactive follow-ups |
| **Episodic Memory** | Mem0 or Zep + `pgvector` (Supabase) | Long-term memory extraction, retrieval & pinning |
| **RAG / File Ingestion** | LangChain / LlamaIndex + Supabase Storage | Parsing WhatsApp `.txt` exports, PDFs, notes & letters |
| **Voice Cloning & TTS** | ElevenLabs / Cartesia / PlayHT | High-fidelity cloned voice synthesis & voice notes |
| **Real-Time Voice Call** | LiveKit / Daily / Gemini Live API (WebRTC) | Full-duplex, low-latency streaming audio calls |
| **Database & Auth** | Supabase (PostgreSQL + Auth + RLS) | Encrypted user accounts, personas, messages & files |
| **Proactive Scheduler** | Upstash QStash / Inngest / Cron | Triggering timed follow-ups & push notifications |

---

## 4. High-Level System Architecture

```mermaid
flowchart LR
    U["User (Web / Mobile)"] --> UI["Next.js Frontend"]
    UI -->|"Text / Files"| API["API Gateway (/api/chat, /api/persona)"]
    UI <-->|"WebRTC Audio"| RTC["LiveKit / Gemini Live"]
    API --> LLM["LLM Persona Engine"]
    API --> MEM["Memory Vault (Mem0 + pgvector)"]
    API --> RAG["File & Chat Export Indexer"]
    API --> TTS["Voice Cloning & TTS (ElevenLabs / Cartesia)"]
    RTC --> TTS
    RTC --> LLM
    SCHED["Proactive Scheduler (Inngest / QStash)"] -->|"Checks upcoming events"| MEM
    SCHED -->|"Sends follow-up"| UI
```

---

## 5. Development Roadmap

- **Phase 1 — Frontend UI/UX Prototype (Done):**
  - 3-column dark spatial layout, collapsible persona slider, animated avatar, iMessage/WhatsApp/IG chat thread, Tapback reactions, quoted replies, voice-note player, 3-step Persona Studio, and minimizable Live Voice Call screen.
- **Phase 2 — Core AI Chat & Memory Backend:**
  - Connect `/api/chat` to an LLM with system prompts built from persona bio, traits, and skills.
  - Wire PostgreSQL + `pgvector` (Supabase) for persistent chats, file uploads, and automatic memory extraction.
- **Phase 3 — Voice Cloning & Real-Time Calls:**
  - Integrate ElevenLabs / Cartesia for voice-sample cloning and playable voice notes.
  - Connect WebRTC streaming for live, full-duplex voice calls synced with the `PresenceOrb`.
- **Phase 4 — Proactive Follow-Ups & Mobile App:**
  - Background job scheduler to generate context-aware follow-up questions.
  - Wrap or port shared APIs to React Native / Expo for native iOS & Android push notifications and lock-screen calling.

---

## 6. Privacy, Consent & Safety Guardrails

- **Voice Cloning Consent:** Explicit ownership/stewardship verification required before cloning any voice.
- **Private & Encrypted Archives:** Strict Row-Level Security (RLS) so uploaded personal chats, journals, and voice recordings are never shared or used for public model training.
- **Healthy Memorial Guardrails:** Gentle UX boundaries for memorial personas to support remembrance without encouraging unhealthy emotional dependency.
