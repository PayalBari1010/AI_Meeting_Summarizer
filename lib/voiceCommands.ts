export type VoiceCommand =
  | { type: 'navigate'; route: string }
  | { type: 'leave_call' }
  | { type: 'end_call' }
  | { type: 'mute' }
  | { type: 'unmute' }
  | { type: 'camera_off' }
  | { type: 'camera_on' }
  | { type: 'start_recording' }
  | { type: 'stop_recording' }
  | { type: 'show_participants' }
  | { type: 'hide_participants' }
  | { type: 'layout'; value: 'grid' | 'speaker-left' | 'speaker-right' }
  | { type: 'unknown' };

const routeAliases: Record<string, string> = {
  home: '/',
  'go home': '/',
  homepage: '/',
  upcoming: '/upcoming',
  'up coming': '/upcoming',
  previous: '/previous',
  history: '/previous',
  recordings: '/recordings',
  'personal room': '/personal-room',
  personal: '/personal-room',
  summaries: '/summaries',
  summary: '/summaries',
};

export function parseCommand(raw: string): VoiceCommand {
  const text = (raw || '').toLowerCase().trim();
  if (!text) return { type: 'unknown' };

  // navigation
  if (/^(go to|open|navigate to)\s+/.test(text)) {
    const t = text.replace(/^(go to|open|navigate to)\s+/, '').trim();
    const match = Object.entries(routeAliases).find(([k]) => t.includes(k));
    if (match) return { type: 'navigate', route: match[1] };
  }
  if (routeAliases[text]) return { type: 'navigate', route: routeAliases[text] };

  // meeting controls
  if (/^(leave|exit) (the )?(call|meeting)$/.test(text)) return { type: 'leave_call' };
  if (/^(end|finish|terminate) (the )?(call|meeting)$/.test(text)) return { type: 'end_call' };
  if (/^(mute( my)? (mic|microphone)|mute)$/.test(text)) return { type: 'mute' };
  if (/^(unmute( my)? (mic|microphone)|unmute)$/.test(text)) return { type: 'unmute' };
  if (/^(turn off|disable) (camera|video)$/.test(text)) return { type: 'camera_off' };
  if (/^(turn on|enable) (camera|video)$/.test(text)) return { type: 'camera_on' };
  if (/^(start|begin|enable) recording$/.test(text)) return { type: 'start_recording' };
  if (/^(stop|end|disable) recording$/.test(text)) return { type: 'stop_recording' };
  if (/^(show|open) participants$/.test(text)) return { type: 'show_participants' };
  if (/^(hide|close) participants$/.test(text)) return { type: 'hide_participants' };
  if (/^layout (grid|speaker left|speaker right)$/.test(text)) {
    const val = text.replace('layout ', '');
    if (val === 'grid') return { type: 'layout', value: 'grid' };
    if (val === 'speaker left') return { type: 'layout', value: 'speaker-left' };
    if (val === 'speaker right') return { type: 'layout', value: 'speaker-right' };
  }

  return { type: 'unknown' };
}

export function dispatchVoiceCommand(cmd: VoiceCommand) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('voice-command', { detail: cmd }));
}


