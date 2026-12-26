import { Mic, MicOff, Radio } from 'lucide-react';
import type { RadioMessage, RadioTone } from '../game/types';

interface RadioFeedProps {
  messages: RadioMessage[];
  voiceEnabled: boolean;
  muted: boolean;
  onToggleVoice: () => void;
}

const TONE_CLASSES: Record<RadioTone, string> = {
  info: 'text-slate-300',
  alert: 'text-red-400',
  success: 'text-emerald-400',
  command: 'text-amber-400',
};

const TONE_BORDER: Record<RadioTone, string> = {
  info: 'border-l-slate-400',
  alert: 'border-l-red-500',
  success: 'border-l-emerald-500',
  command: 'border-l-amber-400',
};

export function RadioFeed({ messages, voiceEnabled, muted, onToggleVoice }: RadioFeedProps) {
  if (messages.length === 0) return null;
  const voiceActive = voiceEnabled && !muted;

  return (
    <div
      data-testid="radio-feed"
      className="pointer-events-none flex flex-col gap-1 w-full max-w-[380px]"
    >
      <div className="flex items-center gap-1.5">
        <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold tracking-[0.16em] text-emerald-300 bg-[#0d141b]/92 border border-slate-700/70 rounded px-2 py-0.5">
          <Radio className="w-3 h-3 text-emerald-400" />
          <span>TACTICAL COMMS · CH 04</span>
        </div>
        <button
          type="button"
          tabIndex={-1}
          data-testid="toggle-voice-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleVoice();
          }}
          aria-label={voiceEnabled ? 'Disable spoken radio commands' : 'Enable spoken radio commands'}
          title={muted ? 'Audio muted — unmute [M] to hear radio voice' : 'Toggle spoken radio commands'}
          className={`pointer-events-auto flex items-center gap-1 text-[10px] font-mono font-bold tracking-[0.12em] rounded px-2 py-0.5 border transition-colors cursor-pointer whitespace-nowrap ${
            voiceActive
              ? 'bg-[#0d141b]/92 border-emerald-500/60 text-emerald-300 hover:border-emerald-400'
              : 'bg-[#0d141b]/92 border-slate-700/70 text-slate-400 hover:text-slate-200'
          }`}
        >
          {voiceActive ? <Mic className="w-3 h-3" /> : <MicOff className="w-3 h-3" />}
          <span>{voiceEnabled ? 'VOICE ON' : 'VOICE OFF'}</span>
        </button>
      </div>
      <div className="flex flex-col gap-1">
        {messages.map((msg, idx) => {
          const isLatest = idx === messages.length - 1;
          return (
            <div
              key={msg.id}
              className={`bg-[#0d141b]/92 border border-slate-700/70 border-l-2 ${TONE_BORDER[msg.tone]} rounded-r px-2.5 py-1 text-[11px] leading-snug transition-opacity ${
                isLatest ? 'opacity-100' : 'opacity-85'
              }`}
            >
              <span className="font-mono text-[10px] text-slate-400 mr-1.5 tabular-nums">
                {msg.timestamp}
              </span>
              <span className={`font-mono font-bold mr-1.5 ${TONE_CLASSES[msg.tone]}`}>
                {msg.sender}:
              </span>
              <span className="text-slate-100">{msg.text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
