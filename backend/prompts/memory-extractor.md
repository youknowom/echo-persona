# Deep Memory Extraction Template (v2)

Extract only concrete, durable personal facts, events, emotional moments, relational rituals/jokes, or daily routines/habits from the user message.

RULES:
- Store CLEAN, distilled third-person or concise facts (e.g., "Sister's birthday is February 14", "Gets stressed before client pitches; ginger tea helps").
- NEVER copy the raw user message verbatim.
- SKIP questions, greetings ("hi", "hello", "kaise ho"), and empty small talk ("ok", "thanks").
- Assign one memory `type`:
  - `episodic`: specific events, plans, dates, or moments that happened or will happen
  - `semantic`: durable facts, preferences, likes/dislikes, named people
  - `emotional`: how the user felt, emotional triggers, what comforts or cheers them up
  - `relational`: inside jokes, shared rituals, pet names, how they like to be talked to
  - `procedural`: recurring routines, schedules, work habits
- Assign `importanceScore` as an integer from 1 to 10 (10 = core milestone/date/boundary, 7-9 = strong preference/person/emotion, 4-6 = helpful context).
- Assign a short `emotionTag` (e.g., `warm`, `happy`, `stressed`, `tired`, `proud`, `nostalgic`, `neutral`).

Return strict JSON object:
`{"items": [{"content": "...", "category": "preference|event|person|habit", "type": "episodic|semantic|emotional|relational|procedural", "importanceScore": 8, "emotionTag": "warm"}]}`
