export const voiceService = {
  /**
   * Simulated microphone dictation drafts for the composer mic button.
   * Replace with Web Speech API / Whisper streaming later.
   */
  sampleDictations: [
    "Aaj shaam ko thoda walk pe jaane ka mann hai, tum kya kehti ho?",
    "Just finished the UI polish—ek baar dekh ke batao kaisa lag raha hai!",
    "Kal subah 10 baje ek important call hai, yaad dilana.",
  ],

  getSimulatedDictation(index = 0): string {
    return this.sampleDictations[index % this.sampleDictations.length];
  },

  generateWaveform(length = 16): number[] {
    return Array.from({ length }, (_, i) => 25 + ((i * 37) % 65));
  },
};
