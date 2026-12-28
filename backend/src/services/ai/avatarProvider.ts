import crypto from "node:crypto";

export interface GeneratedAvatarBundle {
  provider: string;
  isMock: boolean;
  portraitUrl: string;
  loops: {
    idle: string;
    talking: string;
    happy: string;
    listening: string;
  };
  note: string;
}

export interface AvatarGenerationProvider {
  readonly name: string;
  generateFromPhoto(params: {
    personaName: string;
    photoUrl?: string | null;
    relationship: "partner" | "friend" | "mentor" | "memorial";
  }): Promise<GeneratedAvatarBundle>;
}

/**
 * Free/local mock provider: reuses the uploaded portrait (or app's default portrait)
 * with existing video/CSS motion loops. Clearly labeled isMock=true so UI never lies.
 */
export class MockAvatarGenerationProvider implements AvatarGenerationProvider {
  public readonly name = "mock";

  async generateFromPhoto(params: {
    personaName: string;
    photoUrl?: string | null;
    relationship: "partner" | "friend" | "mentor" | "memorial";
  }): Promise<GeneratedAvatarBundle> {
    const id = crypto.randomBytes(3).toString("hex");
    return {
      provider: `mock-${id}`,
      isMock: true,
      portraitUrl: params.photoUrl?.trim() || "/avatar/portrait.png",
      loops: {
        idle: "/avatar/avatar-idle.mp4",
        talking: "/avatar/avatar-talking.mp4",
        happy: "/avatar/avatar-happy.mp4",
        listening: "/avatar/avatar-listening.mp4",
      },
      note: "Mock avatar engine active (CSS/video motion states). Plug an image/video generator via AVATAR_PROVIDER later.",
    };
  }
}

export function createAvatarProvider(): AvatarGenerationProvider {
  return new MockAvatarGenerationProvider();
}
