# Episodic Memory Extraction Template (v1)

Extract only concrete, durable personal facts, habits, preferences, named relationships, or upcoming milestones from the user message.
Skip trivial greetings ("hi", "ok", "thanks").
Return strict JSON array:
`[{ "content": "...", "category": "preference|event|person|habit", "type": "episodic|semantic|preference", "importance": 0.1_to_1.0 }]`
