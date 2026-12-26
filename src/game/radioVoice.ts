/**
 * Client-side military radio voice synthesizer powered by the Web Speech API.
 * Uses distinct pitch/rate/voice profiles per callsign so radio traffic sounds
 * like multiple operators & pilots speaking over a tactical net.
 */

interface CallsignVoiceProfile {
  pitch: number;
  rate: number;
  volume: number;
}

const CALLSIGN_PROFILES: Record<string, CallsignVoiceProfile> = {
  OVERLORD: { pitch: 0.78, rate: 1.06, volume: 0.92 },
  TOWER: { pitch: 1.04, rate: 1.12, volume: 0.88 },
  'VIPER-1': { pitch: 0.92, rate: 1.18, volume: 0.92 },
  BATTERY: { pitch: 0.86, rate: 1.14, volume: 0.86 },
  'ENG-OPS': { pitch: 1.12, rate: 1.1, volume: 0.84 },
  LOGISTICS: { pitch: 1.0, rate: 1.08, volume: 0.8 },
  'STRIKE-WARN': { pitch: 0.96, rate: 1.22, volume: 0.96 },
};

function formatForSpeech(sender: string, text: string): string {
  const spokenSender = sender
    .replace('ENG-OPS', 'Engineering Ops')
    .replace('STRIKE-WARN', 'Strike Warning')
    .replace('VIPER-1', 'Viper One');

  const cleaned = text
    .replace(/\+\$(\d+)/g, '$1 dollars')
    .replace(/\$(\d+)/g, '$1 dollars')
    .replace(/\+(\d+)%/g, 'plus $1 percent')
    .replace(/09\/27/g, 'zero nine two seven')
    .replace(/\bHP\b/g, 'integrity')
    .replace(/\bEMP\b/g, 'E M P')
    .replace(/\bSAMs?\b/g, (m) => (m.endsWith('s') ? 'Sams' : 'Sam'))
    .replace(/\bMk (\d+)/g, 'Mark $1')
    .replace(/\bT(\d+)\b/g, 'Tier $1')
    .replace(/\bP-(\d+)\b/g, 'Pad $1')
    .replace(/\bRTB\b/g, 'returning to base')
    .replace(/\bCRIMSON-29\b/g, 'Crimson two nine')
    .replace(/\bVIGIL-400\b/g, 'Vigil four hundred')
    .replace(/\bPHALANX-20\b/g, 'Phalanx twenty')
    .replace(/\b(\d+)s\b/g, '$1 seconds')
    .replace(/—/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();

  return `${spokenSender}. ${cleaned}`;
}

export class RadioVoiceEngine {
  private enabled = true;
  private muted = false;
  private cachedVoice: SpeechSynthesisVoice | null = null;
  private lastSpokenAt = 0;

  private isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  private pickVoice(): SpeechSynthesisVoice | null {
    if (!this.isSupported()) return null;
    if (this.cachedVoice) return this.cachedVoice;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;
    this.cachedVoice =
      voices.find((v) => /en[-_](US|GB)/i.test(v.lang) && /(Google|Samantha|Daniel|Alex|Microsoft|David|Mark)/i.test(v.name)) ??
      voices.find((v) => /^en/i.test(v.lang)) ??
      voices[0];
    return this.cachedVoice;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.cancel();
  }

  public toggleEnabled(): boolean {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.cancel();
  }

  public speak(sender: string, text: string, urgent = false): void {
    if (!this.enabled || this.muted || !this.isSupported()) return;

    const now = performance.now();
    // Throttle routine chatter slightly so overlapping events stay crisp
    if (!urgent && now - this.lastSpokenAt < 900) return;
    this.lastSpokenAt = now;

    try {
      const synth = window.speechSynthesis;
      if (urgent) {
        synth.cancel();
      } else if (synth.pending && synth.speaking) {
        // Keep queue short (never pile up stale radio messages)
        return;
      }

      const utter = new SpeechSynthesisUtterance(formatForSpeech(sender, text));
      const profile = CALLSIGN_PROFILES[sender] ?? { pitch: 0.95, rate: 1.1, volume: 0.85 };
      const voice = this.pickVoice();
      if (voice) utter.voice = voice;
      utter.lang = voice?.lang || 'en-US';
      utter.pitch = profile.pitch;
      utter.rate = profile.rate;
      utter.volume = profile.volume;

      // Tiny delay lets the radio squelch chirp play first
      window.setTimeout(() => {
        if (!this.enabled || this.muted || !this.isSupported()) return;
        try {
          synth.speak(utter);
        } catch {
          // ignore autoplay/browser synthesis restrictions
        }
      }, 95);
    } catch {
      // ignore unsupported synthesis edge cases
    }
  }

  public cancel(): void {
    if (!this.isSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }

  public dispose(): void {
    this.cancel();
  }
}
