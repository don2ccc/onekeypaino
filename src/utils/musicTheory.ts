import type {
  AccidentalMode,
  AccidentalType,
  ClefMode,
  KeyboardRangeId,
  MusicalNote,
} from '../types/music';

const LETTERS: Array<'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'> = [
  'C',
  'D',
  'E',
  'F',
  'G',
  'A',
  'B',
];

const SOLFEGE_MAP: Record<'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B', string> = {
  C: 'Do',
  D: 'Re',
  E: 'Mi',
  F: 'Fa',
  G: 'Sol',
  A: 'La',
  B: 'Si',
};

const LETTER_TO_SEMITONE: Record<'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B', number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

// Standard keyboard ranges (MIDI numbers)
export const KEYBOARD_RANGES: Record<
  KeyboardRangeId,
  { label: string; shortLabel: string; minMidi: number; maxMidi: number }
> = {
  '37': { label: '37 键 (C3–C6)', shortLabel: '37键', minMidi: 48, maxMidi: 84 },
  '49': { label: '49 键 (C2–C6)', shortLabel: '49键', minMidi: 36, maxMidi: 84 },
  '61': { label: '61 键 (C2–C7)', shortLabel: '61键', minMidi: 36, maxMidi: 96 },
  '88': { label: '88 键全钢琴 (A0–C8)', shortLabel: '88键', minMidi: 21, maxMidi: 108 },
};

const SEMITONE_SPELLING_SHARP: Array<{
  letter: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
  accidental: AccidentalType;
}> = [
  { letter: 'C', accidental: 'none' },
  { letter: 'C', accidental: 'sharp' },
  { letter: 'D', accidental: 'none' },
  { letter: 'D', accidental: 'sharp' },
  { letter: 'E', accidental: 'none' },
  { letter: 'F', accidental: 'none' },
  { letter: 'F', accidental: 'sharp' },
  { letter: 'G', accidental: 'none' },
  { letter: 'G', accidental: 'sharp' },
  { letter: 'A', accidental: 'none' },
  { letter: 'A', accidental: 'sharp' },
  { letter: 'B', accidental: 'none' },
];

const SEMITONE_SPELLING_FLAT: Array<{
  letter: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
  accidental: AccidentalType;
}> = [
  { letter: 'C', accidental: 'none' },
  { letter: 'D', accidental: 'flat' },
  { letter: 'D', accidental: 'none' },
  { letter: 'E', accidental: 'flat' },
  { letter: 'E', accidental: 'none' },
  { letter: 'F', accidental: 'none' },
  { letter: 'G', accidental: 'flat' },
  { letter: 'G', accidental: 'none' },
  { letter: 'A', accidental: 'flat' },
  { letter: 'A', accidental: 'none' },
  { letter: 'B', accidental: 'flat' },
  { letter: 'B', accidental: 'none' },
];

export function isBlackKey(midi: number): boolean {
  const pc = ((midi % 12) + 12) % 12;
  return pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10;
}

export function accidentalSymbol(acc: AccidentalType): string {
  if (acc === 'sharp') return '♯';
  if (acc === 'flat') return '♭';
  return '';
}

export function buildMusicalNote(
  midi: number,
  preferFlat = false,
  clefOverride?: 'treble' | 'bass'
): MusicalNote {
  const octave = Math.floor(midi / 12) - 1;
  const pc = ((midi % 12) + 12) % 12;
  const table = preferFlat ? SEMITONE_SPELLING_FLAT : SEMITONE_SPELLING_SHARP;
  const { letter, accidental } = table[pc];
  const letterIndex = LETTERS.indexOf(letter);
  const diatonicIndex = octave * 7 + letterIndex;
  const accGlyph = accidentalSymbol(accidental);
  const name = `${letter}${accGlyph}${octave}`;
  const solfege = `${SOLFEGE_MAP[letter]}${accGlyph}`;
  const preferredClef = clefOverride ?? (midi >= 60 ? 'treble' : 'bass');

  return {
    midi,
    letter,
    accidental,
    octave,
    diatonicIndex,
    name,
    solfege,
    preferredClef,
  };
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function frequencyToMidi(freq: number): number {
  return Math.round(69 + 12 * Math.log2(freq / 440));
}

export function getPracticeBounds(
  clefMode: ClefMode,
  rangeId: KeyboardRangeId
): { minMidi: number; maxMidi: number } {
  const kb = KEYBOARD_RANGES[rangeId];
  // Practical sight-reading bounds intersected with displayed keyboard range
  let targetMin = 48; // C3
  let targetMax = 84; // C6

  if (clefMode === 'treble') {
    targetMin = 57; // A3 (2 ledger lines below treble)
    targetMax = 84; // C6 (2 ledger lines above treble)
  } else if (clefMode === 'bass') {
    targetMin = 40; // E2 (1 ledger line below bass)
    targetMax = 64; // E4 (2 ledger lines above bass)
  } else {
    targetMin = 40; // E2
    targetMax = 84; // C6
  }

  const minMidi = Math.max(kb.minMidi, targetMin);
  const maxMidi = Math.min(kb.maxMidi, targetMax);

  if (minMidi >= maxMidi) {
    return { minMidi: kb.minMidi, maxMidi: kb.maxMidi };
  }
  return { minMidi, maxMidi };
}

export function generateRandomNote(
  clefMode: ClefMode,
  accidentalMode: AccidentalMode,
  rangeId: KeyboardRangeId,
  previousMidi?: number | null
): MusicalNote {
  const { minMidi, maxMidi } = getPracticeBounds(clefMode, rangeId);
  const candidates: number[] = [];

  for (let m = minMidi; m <= maxMidi; m++) {
    if (accidentalMode === 'naturals' && isBlackKey(m)) {
      continue;
    }
    candidates.push(m);
  }

  const filtered =
    candidates.length > 1 && previousMidi != null
      ? candidates.filter((m) => m !== previousMidi)
      : candidates;

  const chosenMidi =
    filtered[Math.floor(Math.random() * filtered.length)] ?? 60;

  // Choose sharp or flat spelling naturally when black key
  const preferFlat = isBlackKey(chosenMidi) ? Math.random() < 0.45 : false;

  let preferredClef: 'treble' | 'bass' = chosenMidi >= 60 ? 'treble' : 'bass';
  if (clefMode === 'treble') preferredClef = 'treble';
  if (clefMode === 'bass') preferredClef = 'bass';
  // In grand staff mode, Middle C (60) and nearby B3/D4 can occasionally appear in either clef for realistic reading
  if (clefMode === 'grand' && chosenMidi >= 58 && chosenMidi <= 62) {
    preferredClef = Math.random() < 0.5 ? 'treble' : 'bass';
  }

  return buildMusicalNote(chosenMidi, preferFlat, preferredClef);
}

/**
 * Returns ledger line diatonic indices required for a note on a given clef.
 * Treble lines: E4(30), G4(32), B4(34), D5(36), F5(38)
 * Bass lines: G2(18), B2(20), D3(22), F3(24), A3(26)
 */
export function getLedgerLineIndices(
  diatonicIndex: number,
  clef: 'treble' | 'bass'
): number[] {
  const bottomLine = clef === 'treble' ? 30 : 18;
  const topLine = clef === 'treble' ? 38 : 26;
  const lines: number[] = [];

  if (diatonicIndex < bottomLine) {
    for (let idx = bottomLine - 2; idx >= diatonicIndex; idx -= 2) {
      lines.push(idx);
    }
  } else if (diatonicIndex > topLine) {
    for (let idx = topLine + 2; idx <= diatonicIndex; idx += 2) {
      lines.push(idx);
    }
  }

  return lines;
}

export function getDiatonicIndex(
  letter: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B',
  octave: number
): number {
  return octave * 7 + LETTERS.indexOf(letter);
}

export function getSemitoneFromLetter(
  letter: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B',
  octave: number,
  accidental: AccidentalType
): number {
  const base = (octave + 1) * 12 + LETTER_TO_SEMITONE[letter];
  if (accidental === 'sharp') return base + 1;
  if (accidental === 'flat') return base - 1;
  return base;
}

// Computer keyboard mapping (2 octaves around C4-E5) for instant mouse-free testing
export const QWERTY_TO_MIDI: Record<string, number> = {
  KeyZ: 48, // C3
  KeyS: 49, // C#3
  KeyX: 50, // D3
  KeyD: 51, // D#3
  KeyC: 52, // E3
  KeyV: 53, // F3
  KeyG: 54, // F#3
  KeyB: 55, // G3
  KeyH: 56, // G#3
  KeyN: 57, // A3
  KeyJ: 58, // A#3
  KeyM: 59, // B3
  KeyQ: 60, // C4
  Digit2: 61, // C#4
  KeyW: 62, // D4
  Digit3: 63, // D#4
  KeyE: 64, // E4
  KeyR: 65, // F4
  Digit5: 66, // F#4
  KeyT: 67, // G4
  Digit6: 68, // G#4
  KeyY: 69, // A4
  Digit7: 70, // A#4
  KeyU: 71, // B4
  KeyI: 72, // C5
  Digit9: 73, // C#5
  KeyO: 74, // D5
  Digit0: 75, // D#5
  KeyP: 76, // E5
};
