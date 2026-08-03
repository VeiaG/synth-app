export const theme = {
  bg: '#0f1116',
  gridLine: 'rgba(255,255,255,0.06)',
  gridBar: 'rgba(255,255,255,0.16)',
  loopShade: 'rgba(0,0,0,0.45)',
  loopEdge: '#ffb454',
  hitLine: 'rgba(255,255,255,0.55)',
  right: '#4a9eff',
  rightDim: '#2b5f9e',
  left: '#3ddc84',
  leftDim: '#25834f',
  missed: '#ff5c5c',
  wrong: '#ff3b3b',
  unsure: '#ffb454',
  folded: '#6fd8ff',
  whiteKey: '#f3f4f6',
  whiteKeyEdge: '#c8ccd4',
  blackKey: '#1b1e26',
  blackKeyEdge: '#000',
  text: '#e8eaf0',
  textDim: 'rgba(232,234,240,0.6)',
  waiting: '#ffb454',
  staffLine: 'rgba(232,234,240,0.42)',
  /** Ключі, тактові риски, розмір — структура запису, не самі ноти. */
  staffInk: 'rgba(232,234,240,0.85)',
  staffRest: 'rgba(232,234,240,0.5)',
  staffPlayhead: 'rgba(255,255,255,0.7)',
} as const;

export function handColor(hand: 'left' | 'right', dim = false): string {
  if (hand === 'right') return dim ? theme.rightDim : theme.right;
  return dim ? theme.leftDim : theme.left;
}
