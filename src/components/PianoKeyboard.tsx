import React, { useMemo } from 'react';
import type { KeyHintMode, KeyboardRangeId, PracticeMode } from '../types/music';
import {
  KEYBOARD_RANGES,
  buildMusicalNote,
  isBlackKey,
} from '../utils/musicTheory';

interface PianoKeyboardProps {
  rangeId: KeyboardRangeId;
  practiceMode: PracticeMode;
  keyHintMode: KeyHintMode;
  targetMidi: number | null;
  activeMidis: Set<number>;
  lastWrongMidi: number | null;
  feedbackState: 'idle' | 'correct' | 'wrong';
  showKeyLabels: boolean;
  onKeyDown: (midi: number) => void;
  onKeyUp: (midi: number) => void;
}

interface WhiteKeyItem {
  midi: number;
  label: string;
  isMiddleC: boolean;
  isC: boolean;
}

interface BlackKeyItem {
  midi: number;
  label: string;
  leftPercent: number;
}

export const PianoKeyboard: React.FC<PianoKeyboardProps> = ({
  rangeId,
  practiceMode,
  keyHintMode,
  targetMidi,
  activeMidis,
  lastWrongMidi,
  feedbackState,
  showKeyLabels,
  onKeyDown,
  onKeyUp,
}) => {
  const { minMidi, maxMidi } = KEYBOARD_RANGES[rangeId];

  const { whiteKeys, blackKeys } = useMemo(() => {
    const whites: WhiteKeyItem[] = [];
    const blacks: Array<{ midi: number; whiteIndexBefore: number; label: string }> =
      [];

    for (let midi = minMidi; midi <= maxMidi; midi++) {
      const note = buildMusicalNote(midi);
      if (!isBlackKey(midi)) {
        whites.push({
          midi,
          label: note.name,
          isMiddleC: midi === 60,
          isC: note.letter === 'C',
        });
      } else {
        blacks.push({
          midi,
          whiteIndexBefore: whites.length - 1,
          label: note.name,
        });
      }
    }

    const totalWhites = whites.length;
    const blackItems: BlackKeyItem[] = blacks.map((b) => {
      // Realistic piano black-key offset around the boundary between white keys
      const pc = b.midi % 12;
      let boundaryShift = 0;
      if (pc === 1) boundaryShift = -0.06; // C#
      if (pc === 3) boundaryShift = 0.06; // D#
      if (pc === 6) boundaryShift = -0.08; // F#
      if (pc === 8) boundaryShift = 0.0; // G#
      if (pc === 10) boundaryShift = 0.08; // A#

      const centerWhiteUnits = b.whiteIndexBefore + 1 + boundaryShift;
      return {
        midi: b.midi,
        label: b.label,
        leftPercent: (centerWhiteUnits / totalWhites) * 100,
      };
    });

    return { whiteKeys: whites, blackKeys: blackItems };
  }, [minMidi, maxMidi]);

  const shouldRevealTarget =
    practiceMode === 'drill' &&
    targetMidi !== null &&
    (keyHintMode === 'always' ||
      (keyHintMode === 'on_error' && feedbackState === 'wrong') ||
      feedbackState === 'correct');

  const blackWidthPercent = (0.62 / whiteKeys.length) * 100;

  return (
    <div className="w-full select-none">
      <div
        className={`piano-scroll w-full overflow-x-auto pb-1 ${
          rangeId === '88' ? 'cursor-ew-resize md:cursor-default' : ''
        }`}
      >
        <div
          className="relative mx-auto rounded-2xl bg-zinc-900/90 dark:bg-black/80 p-2 sm:p-2.5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.12),0_18px_38px_-14px_rgba(15,23,42,0.35)] border border-white/25 dark:border-white/10"
          style={{
            minWidth:
              rangeId === '88'
                ? '1080px'
                : rangeId === '61'
                  ? '780px'
                  : '580px',
          }}
        >
          {/* Red felt strip along top of piano keybed like an acoustic grand */}
          <div className="h-1 w-full rounded-full bg-gradient-to-r from-rose-900/70 via-red-800/80 to-rose-900/70 mb-1.5" />

          <div className="relative flex h-[142px] sm:h-[164px] w-full">
            {/* White Keys */}
            {whiteKeys.map((wk, idx) => {
              const isActive = activeMidis.has(wk.midi);
              const isTarget = shouldRevealTarget && targetMidi === wk.midi;
              const isCorrect =
                feedbackState === 'correct' && targetMidi === wk.midi;
              const isWrong =
                (feedbackState === 'wrong' && lastWrongMidi === wk.midi) ||
                (isActive &&
                  practiceMode === 'drill' &&
                  targetMidi !== null &&
                  wk.midi !== targetMidi);

              let bgStyle =
                'bg-gradient-to-b from-[#FFFFFF] via-[#FBFBFB] to-[#EFEFF2] dark:from-[#F4F4F6] dark:via-[#ECECEF] dark:to-[#DFDFE4] text-zinc-500';
              if (isCorrect) {
                bgStyle =
                  'bg-gradient-to-b from-emerald-100 via-emerald-200 to-emerald-300 text-emerald-900 ring-2 ring-inset ring-emerald-500';
              } else if (isWrong) {
                bgStyle =
                  'bg-gradient-to-b from-rose-100 via-rose-200 to-rose-300 text-rose-900 ring-2 ring-inset ring-rose-500';
              } else if (isActive) {
                bgStyle =
                  'bg-gradient-to-b from-sky-100 via-sky-200 to-sky-300 text-sky-900 ring-2 ring-inset ring-sky-500';
              } else if (isTarget) {
                bgStyle =
                  'bg-gradient-to-b from-sky-50 via-sky-100 to-sky-200/90 text-sky-800 ring-2 ring-inset ring-[#0071E3]';
              }

              return (
                <button
                  key={wk.midi}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    onKeyDown(wk.midi);
                  }}
                  onPointerUp={() => onKeyUp(wk.midi)}
                  onPointerCancel={() => onKeyUp(wk.midi)}
                  aria-label={`钢琴键 ${wk.label}`}
                  className={`relative flex-1 h-full flex flex-col justify-end items-center pb-2 transition-transform duration-75 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] ${bgStyle} ${
                    idx === 0 ? 'rounded-l-lg' : ''
                  } ${idx === whiteKeys.length - 1 ? 'rounded-r-lg' : ''} ${
                    idx < whiteKeys.length - 1
                      ? 'border-r border-zinc-300/90 dark:border-zinc-400/70'
                      : ''
                  } ${
                    isActive
                      ? 'translate-y-[2px] shadow-inner'
                      : 'shadow-[inset_0_-4px_6px_rgba(0,0,0,0.06)] hover:brightness-[0.985]'
                  }`}
                >
                  {/* Target indicator dot */}
                  {isTarget && (
                    <span
                      className={`mb-1.5 w-2 h-2 rounded-full ${
                        isCorrect
                          ? 'bg-emerald-600'
                          : 'bg-[#0071E3]'
                      }`}
                    />
                  )}

                  {/* Note labels */}
                  {(showKeyLabels || wk.isC || isTarget || isActive || isWrong) && (
                    <span
                      className={`font-mono-tabular leading-none tracking-tight ${
                        rangeId === '88' ? 'text-[9px]' : 'text-[10px] sm:text-[11px]'
                      } ${
                        wk.isMiddleC || isTarget || isActive || isWrong
                          ? 'font-semibold'
                          : 'font-medium opacity-75'
                      }`}
                    >
                      {wk.isMiddleC && !isTarget && !isActive ? 'C4' : wk.label}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Black Keys */}
            {blackKeys.map((bk) => {
              const isActive = activeMidis.has(bk.midi);
              const isTarget = shouldRevealTarget && targetMidi === bk.midi;
              const isCorrect =
                feedbackState === 'correct' && targetMidi === bk.midi;
              const isWrong =
                (feedbackState === 'wrong' && lastWrongMidi === bk.midi) ||
                (isActive &&
                  practiceMode === 'drill' &&
                  targetMidi !== null &&
                  bk.midi !== targetMidi);

              let blackStyle =
                'bg-gradient-to-b from-zinc-700 via-zinc-900 to-zinc-950 border-x border-b border-black text-zinc-300 shadow-[0_4px_8px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.2)]';
              if (isCorrect) {
                blackStyle =
                  'bg-gradient-to-b from-emerald-500 to-emerald-700 border border-emerald-400 text-white shadow-[0_0_14px_rgba(16,185,129,0.55)]';
              } else if (isWrong) {
                blackStyle =
                  'bg-gradient-to-b from-rose-500 to-rose-700 border border-rose-400 text-white shadow-[0_0_14px_rgba(244,63,94,0.55)]';
              } else if (isActive) {
                blackStyle =
                  'bg-gradient-to-b from-sky-500 to-sky-700 border border-sky-300 text-white shadow-[0_0_14px_rgba(14,165,233,0.55)]';
              } else if (isTarget) {
                blackStyle =
                  'bg-gradient-to-b from-[#0071E3] to-[#0051A8] border border-sky-300 text-white shadow-[0_0_16px_rgba(0,113,227,0.6)]';
              }

              return (
                <button
                  key={bk.midi}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    onKeyDown(bk.midi);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    onKeyUp(bk.midi);
                  }}
                  onPointerCancel={() => onKeyUp(bk.midi)}
                  aria-label={`钢琴黑键 ${bk.label}`}
                  style={{
                    left: `${bk.leftPercent}%`,
                    width: `${blackWidthPercent}%`,
                    transform: isActive
                      ? 'translateX(-50%) translateY(2px)'
                      : 'translateX(-50%)',
                  }}
                  className={`absolute top-0 z-10 h-[62%] rounded-b-md flex flex-col justify-end items-center pb-2 transition-transform duration-75 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${blackStyle}`}
                >
                  {(isTarget || isActive || isWrong) && (
                    <span className="font-mono-tabular text-[9px] font-semibold leading-none tracking-tighter">
                      {bk.label.replace(/[0-9]/g, '')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
