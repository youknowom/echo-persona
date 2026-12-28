CREATE TABLE IF NOT EXISTS persona_souls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  persona_id uuid NOT NULL REFERENCES personas(id) ON DELETE CASCADE,
  version integer NOT NULL DEFAULT 1,
  soul_json jsonb NOT NULL,
  rendered_prompt text NOT NULL,
  change_note text NOT NULL DEFAULT 'Initial Soul created',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS persona_souls_persona_ver_idx ON persona_souls(persona_id, version DESC);

CREATE TABLE IF NOT EXISTS memory_consolidations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  persona_id uuid NOT NULL REFERENCES personas(id) ON DELETE CASCADE,
  summary text NOT NULL,
  merged_count integer NOT NULL DEFAULT 0,
  decayed_count integer NOT NULL DEFAULT 0,
  promoted_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS memory_consolidations_persona_idx ON memory_consolidations(persona_id, created_at DESC);

ALTER TABLE memories ADD COLUMN IF NOT EXISTS emotion_tag text;
ALTER TABLE memories ADD COLUMN IF NOT EXISTS importance_score integer NOT NULL DEFAULT 6;
ALTER TABLE memories ADD COLUMN IF NOT EXISTS is_consolidated boolean NOT NULL DEFAULT false;

ALTER TABLE personas ADD COLUMN IF NOT EXISTS voice_note_replies boolean NOT NULL DEFAULT true;
