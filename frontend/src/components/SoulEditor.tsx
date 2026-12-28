"use client";

import { useEffect, useState } from "react";
import { Save, Sparkles } from "lucide-react";
import type { Persona, SoulDocument } from "@/types/persona";
import { echoApi } from "@/lib/apiClient";
import { useEchoStore } from "@/store/useEchoStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function SoulEditor({ persona }: { persona: Persona }) {
  const addToast = useEchoStore((s) => s.addToast);
  const loadPersonas = useEchoStore((s) => s.loadPersonas);

  const [soul, setSoul] = useState<SoulDocument | null>(persona.soul ?? null);
  const [version, setVersion] = useState<number>(persona.soulVersion ?? 1);
  const [loading, setLoading] = useState(!persona.soul);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    echoApi
      .getSoul(persona.id)
      .then((res) => {
        if (!active) return;
        setSoul(res.soul);
        setVersion(res.version);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [persona.id]);

  if (loading && !soul) {
    return (
      <div className="space-y-2.5">
        <div className="h-14 animate-pulse rounded-xl bg-white/[0.05]" />
        <div className="h-24 animate-pulse rounded-xl bg-white/[0.05]" />
      </div>
    );
  }

  if (!soul) {
    return (
      <p className="rounded-xl border border-white/[0.08] bg-[#1E1E22] p-3 text-[12px] text-[#F5F5F7]/60">
        No Soul document loaded yet.
      </p>
    );
  }

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await echoApi.saveSoul(persona.id, soul, "Edited in Profile Panel");
      setVersion(res.version);
      addToast(`Soul saved as v${res.version}`, "success");
      void loadPersonas();
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Failed to save Soul", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5" style={{ color: persona.accentColor }} />
          <span className="text-[12.5px] font-semibold text-[#F5F5F7]">
            Soul Identity
          </span>
        </div>
        <Badge variant="secondary" className="text-[10.5px]">
          v{version}
        </Badge>
      </div>

      <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-3">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#F5F5F7]/60">
            Pet name (how {persona.name} calls you)
          </label>
          <Input
            value={soul.identity.petName}
            onChange={(e) =>
              setSoul({ ...soul, identity: { ...soul.identity, petName: e.target.value } })
            }
            placeholder="e.g. Yaar, Beta, Om..."
            className="h-8 bg-[#141416] text-[12.5px]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#F5F5F7]/60">
              Script / Language
            </label>
            <select
              value={soul.identity.languageScript}
              onChange={(e) =>
                setSoul({
                  ...soul,
                  identity: {
                    ...soul.identity,
                    languageScript: e.target.value as SoulDocument["identity"]["languageScript"],
                  },
                })
              }
              className="h-8 w-full rounded-lg border border-white/[0.1] bg-[#141416] px-2 text-[12px] text-[#F5F5F7]"
            >
              <option value="roman-hinglish">Roman Hinglish</option>
              <option value="devanagari">Devanagari Hindi</option>
              <option value="english">English</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#F5F5F7]/60">
              Reply length
            </label>
            <select
              value={soul.identity.messageLength}
              onChange={(e) =>
                setSoul({
                  ...soul,
                  identity: {
                    ...soul.identity,
                    messageLength: e.target.value as SoulDocument["identity"]["messageLength"],
                  },
                })
              }
              className="h-8 w-full rounded-lg border border-white/[0.1] bg-[#141416] px-2 text-[12px] text-[#F5F5F7]"
            >
              <option value="short">Short</option>
              <option value="balanced">Balanced</option>
              <option value="detailed">Detailed</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#F5F5F7]/60">
            Who {persona.name} is
          </label>
          <textarea
            rows={3}
            value={soul.identity.description}
            onChange={(e) =>
              setSoul({ ...soul, identity: { ...soul.identity, description: e.target.value } })
            }
            placeholder="Describe her vibe, humor, how she talks..."
            className="w-full resize-none rounded-lg border border-white/[0.1] bg-[#141416] p-2 text-[12px] text-[#F5F5F7] placeholder:text-[#F5F5F7]/35 focus:outline-none focus:ring-1 focus:ring-white/25"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#F5F5F7]/60">
            How {persona.name} comforts you
          </label>
          <Input
            value={soul.voice.comfortStyle}
            onChange={(e) =>
              setSoul({ ...soul, voice: { ...soul.voice, comfortStyle: e.target.value } })
            }
            className="h-8 bg-[#141416] text-[12px]"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#F5F5F7]/60">
            Words never used (comma separated)
          </label>
          <Input
            value={soul.voice.forbiddenWords.join(", ")}
            onChange={(e) =>
              setSoul({
                ...soul,
                voice: {
                  ...soul.voice,
                  forbiddenWords: e.target.value
                    .split(",")
                    .map((w) => w.trim())
                    .filter(Boolean),
                },
              })
            }
            placeholder="e.g. sir, kindly"
            className="h-8 bg-[#141416] text-[12px]"
          />
        </div>

        <Button
          size="sm"
          disabled={saving}
          onClick={() => void handleSave()}
          className="w-full text-[12px] font-semibold text-white"
          style={{ background: persona.bubbleGradient }}
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? "Saving…" : `Save Soul (v${version + 1})`}
        </Button>
      </div>
    </div>
  );
}
