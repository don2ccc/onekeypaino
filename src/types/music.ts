export type PracticeMode = 'drill' | 'record';

export type ClefMode = 'grand' | 'treble' | 'bass';

export type AccidentalMode = 'naturals' | 'sharps_flats';

export type KeyHintMode = 'always' | 'on_error' | 'hidden';

export type KeyboardRangeId = '37' | '49' | '61' | '88';

export type AccidentalType = 'none' | 'sharp' | 'flat';

export type InputSourceMode = 'midi' | 'audio';

export interface MusicalNote {
  midi: number;
  letter: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
  accidental: AccidentalType;
  octave: number;
  diatonicIndex: number; // octave * 7 + letterIndex
  name: string; // e.g., "C4", "F♯4", "B♭3"
  solfege: string; // e.g., "Do", "Fa♯", "Si♭"
  preferredClef: 'treble' | 'bass';
}

export interface NoteLogEntry {
  id: string;
  midi: number;
  noteName: string;
  solfege: string;
  timestamp: number;
  outcome: 'hit' | 'miss' | 'recorded';
  reactionMs?: number;
  targetName?: string;
}

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  state: 'connected' | 'disconnected';
}
