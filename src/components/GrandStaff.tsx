import React from 'react';
import type { ClefMode, MusicalNote, PracticeMode } from '../types/music';
import { accidentalSymbol, getLedgerLineIndices } from '../utils/musicTheory';

interface GrandStaffProps {
  clefMode: ClefMode;
  practiceMode: PracticeMode;
  targetNote: MusicalNote | null;
  playedNotes: MusicalNote[];
  feedbackState: 'idle' | 'correct' | 'wrong';
}

const STEP = 8; // Half-space between staff line and adjacent space

function TrebleClefGlyph({ x, bottomLineY }: { x: number; bottomLineY: number }) {
  // Positioned so the G-curl centers cleanly on line 2 (bottomLineY - 16)
  // Scale factor calibrated to standard 64px staff height
  const gLineY = bottomLineY - 16;
  return (
    <g transform={`translate(${x}, ${gLineY - 40}) scale(0.95)`}>
      <path
        d="M17.8 66.4c-4.7 0-8.6-3.1-8.6-7.6 0-3.7 2.8-6.4 6.2-6.4 3.1 0 5.4 2.3 5.4 5.2 0 2.5-1.7 4.3-3.9 4.5 1.3 1.4 3.1 2.1 5 2.1 4.6 0 7.1-3.5 7.1-9.3 0-3.5-.7-7.7-1.6-12.5-2.1.4-4.1.6-5.9.6-9.8 0-16.5-6.6-16.5-15.4 0-8.1 5.6-14.6 13.7-21.1-.8-4.7-1.4-9.3-1.4-13.1 0-7.7 3.7-13.5 8.5-13.5 4 0 6.8 4.4 6.8 10.6 0 6.8-4.4 12.8-10.8 17.8l1.9 9.7c1.1-.2 2.2-.3 3.2-.3 7.5 0 12.7 5.3 12.7 12.4 0 5.8-3.6 10.5-9.1 12.2 1 5.1 1.7 9.6 1.7 13.3 0 8.5-4.7 14.3-12.4 14.3zm1.9-53.5c3.8-3.2 6.5-7.4 6.5-11.9 0-3.4-1.3-5.7-3.4-5.7-2.6 0-4.6 3.5-4.6 8.4 0 2.9.4 6 1.5 9.2zm3.7 31.8c3.6-1.3 5.9-4.5 5.9-8.3 0-4.5-3.3-7.8-7.7-7.8-.9 0-1.9.1-2.8.4l2.7 15.7h1.9zm-5.2.3l-2.6-15c-4.7 1.8-7.4 5.7-7.4 10.2 0 5.5 4.4 9.5 10.7 9.5 1.1 0 2.3-.1 3.4-.3l-1.5-8.4c-1.8.4-3.7 1.7-3.7 4 0 1.4.8 2.6 1.9 3.1-2.5-.2-4.6-2-4.6-4.7 0-2.8 1.9-5 4.7-5.6l.8 4.4 2.6-.5z"
        className="fill-zinc-800 dark:fill-zinc-100"
      />
    </g>
  );
}

function BassClefGlyph({ x, bottomLineY }: { x: number; bottomLineY: number }) {
  // Line 4 (F3) is bottomLineY - 48
  const fLineY = bottomLineY - 48;
  return (
    <g>
      {/* Main F-clef curve */}
      <path
        d={`M ${x + 12} ${fLineY + 2}
           C ${x + 5} ${fLineY + 2}, ${x + 2} ${fLineY - 4}, ${x + 2} ${fLineY - 10}
           C ${x + 2} ${fLineY - 19}, ${x + 10} ${fLineY - 25}, ${x + 20} ${fLineY - 25}
           C ${x + 31} ${fLineY - 25}, ${x + 38} ${fLineY - 17}, ${x + 38} ${fLineY - 6}
           C ${x + 38} ${fLineY + 11}, ${x + 24} ${fLineY + 25}, ${x + 4} ${fLineY + 34}
           L ${x + 3} ${fLineY + 32}
           C ${x + 19} ${fLineY + 22}, ${x + 30} ${fLineY + 9}, ${x + 30} ${fLineY - 5}
           C ${x + 30} ${fLineY - 14}, ${x + 25} ${fLineY - 20}, ${x + 18} ${fLineY - 20}
           C ${x + 12} ${fLineY - 20}, ${x + 8} ${fLineY - 15}, ${x + 8} ${fLineY - 10}
           C ${x + 8} ${fLineY - 9}, ${x + 9} ${fLineY - 8}, ${x + 11} ${fLineY - 8}
           A 5.2 5.2 0 1 1 ${x + 6} ${fLineY - 2}
           Z`}
        className="fill-zinc-800 dark:fill-zinc-100"
      />
      {/* Anchor dot on F3 line */}
      <circle
        cx={x + 10.5}
        cy={fLineY - 8}
        r={4.8}
        className="fill-zinc-800 dark:fill-zinc-100"
      />
      {/* Two colon dots straddling F3 line (line 4) */}
      <circle
        cx={x + 46}
        cy={fLineY - 6.5}
        r={3.2}
        className="fill-zinc-800 dark:fill-zinc-100"
      />
      <circle
        cx={x + 46}
        cy={fLineY + 6.5}
        r={3.2}
        className="fill-zinc-800 dark:fill-zinc-100"
      />
    </g>
  );
}

interface StaffNoteRenderProps {
  note: MusicalNote;
  clef: 'treble' | 'bass';
  bottomLineY: number;
  cx: number;
  variant: 'target' | 'correct' | 'wrong' | 'played';
}

function StaffNote({
  note,
  clef,
  bottomLineY,
  cx,
  variant,
}: StaffNoteRenderProps) {
  const baseDiatonic = clef === 'treble' ? 30 : 18;
  const y = bottomLineY - (note.diatonicIndex - baseDiatonic) * STEP;
  const ledgerIndices = getLedgerLineIndices(note.diatonicIndex, clef);

  const colorClass =
    variant === 'correct'
      ? 'fill-emerald-600 stroke-emerald-600 dark:fill-emerald-400 dark:stroke-emerald-400'
      : variant === 'wrong'
        ? 'fill-rose-500 stroke-rose-500 dark:fill-rose-400 dark:stroke-rose-400'
        : variant === 'played'
          ? 'fill-sky-600 stroke-sky-600 dark:fill-sky-400 dark:stroke-sky-400'
          : 'fill-zinc-900 stroke-zinc-900 dark:fill-white dark:stroke-white';

  const middleLineDiatonic = clef === 'treble' ? 34 : 22;
  const stemDown = note.diatonicIndex >= middleLineDiatonic;
  const stemHeight = 42;
  const stemX = stemDown ? cx - 9.2 : cx + 9.2;
  const stemY2 = stemDown ? y + stemHeight : y - stemHeight;

  const accGlyph = accidentalSymbol(note.accidental);

  return (
    <g className="transition-all duration-150">
      {/* Ledger lines */}
      {ledgerIndices.map((idx) => {
        const ly = bottomLineY - (idx - baseDiatonic) * STEP;
        return (
          <line
            key={idx}
            x1={cx - 19}
            x2={cx + 19}
            y1={ly}
            y2={ly}
            strokeWidth={1.6}
            className="stroke-zinc-400 dark:stroke-zinc-500"
          />
        );
      })}

      {/* Subtle focus halo for target note */}
      {(variant === 'target' || variant === 'correct') && (
        <ellipse
          cx={cx}
          cy={y}
          rx={18}
          ry={13}
          className={
            variant === 'correct'
              ? 'fill-emerald-500/20 dark:fill-emerald-400/20'
              : 'fill-sky-500/12 dark:fill-sky-400/15'
          }
        />
      )}

      {/* Accidental symbol */}
      {accGlyph && (
        <text
          x={cx - 24}
          y={y + 8}
          textAnchor="middle"
          className={`select-none font-semibold ${
            variant === 'correct'
              ? 'fill-emerald-600 dark:fill-emerald-400'
              : variant === 'wrong'
                ? 'fill-rose-500 dark:fill-rose-400'
                : variant === 'played'
                  ? 'fill-sky-600 dark:fill-sky-400'
                  : 'fill-zinc-900 dark:fill-white'
          }`}
          style={{ fontSize: '25px', fontFamily: 'Georgia, serif' }}
        >
          {accGlyph}
        </text>
      )}

      {/* Note head (classic tilted oval) */}
      <ellipse
        cx={cx}
        cy={y}
        rx={10.2}
        ry={7.2}
        transform={`rotate(-18 ${cx} ${y})`}
        className={colorClass}
        strokeWidth={1.2}
      />

      {/* Note stem */}
      <line
        x1={stemX}
        y1={y}
        x2={stemX}
        y2={stemY2}
        strokeWidth={2}
        strokeLinecap="round"
        className={colorClass}
      />
    </g>
  );
}

export const GrandStaff: React.FC<GrandStaffProps> = ({
  clefMode,
  practiceMode,
  targetNote,
  playedNotes,
  feedbackState,
}) => {
  const isGrand = clefMode === 'grand';
  const viewWidth = 560;
  const viewHeight = isGrand ? 304 : 186;

  const staffLeft = 54;
  const staffRight = 524;

  const trebleBottomY = isGrand ? 116 : 124; // E4
  const bassBottomY = isGrand ? 248 : 124; // G2

  const renderStaffLines = (bottomY: number, prefix: string) =>
    [0, 2, 4, 6, 8].map((offset) => {
      const y = bottomY - offset * STEP;
      return (
        <line
          key={`${prefix}-${offset}`}
          x1={staffLeft}
          x2={staffRight}
          y1={y}
          y2={y}
          strokeWidth={1.3}
          className="stroke-zinc-400/75 dark:stroke-zinc-500/75"
        />
      );
    });

  // Determine which notes appear on Treble vs Bass
  const getNoteClef = (note: MusicalNote): 'treble' | 'bass' => {
    if (clefMode === 'treble') return 'treble';
    if (clefMode === 'bass') return 'bass';
    return note.preferredClef;
  };

  // Compute chord horizontal offsets so adjacent seconds don't overlap in Free Record mode
  const sortWithSpread = (notes: MusicalNote[]) => {
    const sorted = [...notes].sort((a, b) => a.diatonicIndex - b.diatonicIndex);
    return sorted.map((note, idx) => {
      const prev = idx > 0 ? sorted[idx - 1] : null;
      const isCluster = prev && Math.abs(note.diatonicIndex - prev.diatonicIndex) <= 1;
      return {
        note,
        dx: isCluster ? 21 : 0,
      };
    });
  };

  const wrongNotes =
    practiceMode === 'drill' && targetNote
      ? playedNotes.filter((n) => n.midi !== targetNote.midi)
      : [];

  return (
    <div className="w-full flex flex-col items-center justify-center">
      <svg
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
        className="w-full max-w-[540px] h-auto overflow-visible select-none"
        role="img"
        aria-label="五线谱音符显示区域"
      >
        {/* Left and right vertical system barlines */}
        {isGrand ? (
          <>
            {/* Grand staff curly brace */}
            <path
              d={`M ${staffLeft - 10} ${trebleBottomY - 64}
                 C ${staffLeft - 26} ${trebleBottomY - 40}, ${staffLeft - 14} ${(trebleBottomY + bassBottomY - 64) / 2 - 12}, ${staffLeft - 30} ${(trebleBottomY + bassBottomY - 64) / 2}
                 C ${staffLeft - 14} ${(trebleBottomY + bassBottomY - 64) / 2 + 12}, ${staffLeft - 26} ${bassBottomY - 24}, ${staffLeft - 10} ${bassBottomY}
                 C ${staffLeft - 20} ${bassBottomY - 26}, ${staffLeft - 8} ${(trebleBottomY + bassBottomY - 64) / 2 + 10}, ${staffLeft - 24} ${(trebleBottomY + bassBottomY - 64) / 2}
                 C ${staffLeft - 8} ${(trebleBottomY + bassBottomY - 64) / 2 - 10}, ${staffLeft - 20} ${trebleBottomY - 38}, ${staffLeft - 10} ${trebleBottomY - 64} Z`}
              className="fill-zinc-700/80 dark:fill-zinc-300/80"
            />
            <line
              x1={staffLeft}
              x2={staffLeft}
              y1={trebleBottomY - 64}
              y2={bassBottomY}
              strokeWidth={1.8}
              className="stroke-zinc-600/80 dark:stroke-zinc-400/80"
            />
            <line
              x1={staffRight}
              x2={staffRight}
              y1={trebleBottomY - 64}
              y2={bassBottomY}
              strokeWidth={1.8}
              className="stroke-zinc-500/70 dark:stroke-zinc-500/70"
            />
          </>
        ) : (
          <>
            <line
              x1={staffLeft}
              x2={staffLeft}
              y1={trebleBottomY - 64}
              y2={trebleBottomY}
              strokeWidth={1.8}
              className="stroke-zinc-600/80 dark:stroke-zinc-400/80"
            />
            <line
              x1={staffRight}
              x2={staffRight}
              y1={trebleBottomY - 64}
              y2={trebleBottomY}
              strokeWidth={1.8}
              className="stroke-zinc-500/70 dark:stroke-zinc-500/70"
            />
          </>
        )}

        {/* Treble staff */}
        {(clefMode === 'grand' || clefMode === 'treble') && (
          <g>
            {renderStaffLines(trebleBottomY, 'treble')}
            <TrebleClefGlyph x={staffLeft + 14} bottomLineY={trebleBottomY} />
          </g>
        )}

        {/* Bass staff */}
        {(clefMode === 'grand' || clefMode === 'bass') && (
          <g>
            {renderStaffLines(bassBottomY, 'bass')}
            <BassClefGlyph x={staffLeft + 16} bottomLineY={bassBottomY} />
          </g>
        )}

        {/* Subtle vertical center guide for visual balance */}
        <line
          x1={296}
          x2={296}
          y1={isGrand ? trebleBottomY - 72 : trebleBottomY - 72}
          y2={isGrand ? bassBottomY + 12 : trebleBottomY + 12}
          strokeDasharray="3 5"
          strokeWidth={1}
          className="stroke-zinc-300/60 dark:stroke-zinc-700/50"
        />

        {/* Target note in Drill Mode */}
        {practiceMode === 'drill' && targetNote && (
          <StaffNote
            note={targetNote}
            clef={getNoteClef(targetNote)}
            bottomLineY={
              getNoteClef(targetNote) === 'treble' ? trebleBottomY : bassBottomY
            }
            cx={296}
            variant={feedbackState === 'correct' ? 'correct' : 'target'}
          />
        )}

        {/* Wrong note comparison in Drill Mode */}
        {practiceMode === 'drill' &&
          wrongNotes.map((wn, index) => {
            const clef = getNoteClef(wn);
            const bottomY = clef === 'treble' ? trebleBottomY : bassBottomY;
            return (
              <g key={`wrong-${wn.midi}-${index}`}>
                <StaffNote
                  note={wn}
                  clef={clef}
                  bottomLineY={bottomY}
                  cx={372 + index * 26}
                  variant="wrong"
                />
              </g>
            );
          })}

        {/* Free Record Mode: render all live played notes */}
        {practiceMode === 'record' &&
          (() => {
            const trebleNotes = sortWithSpread(
              playedNotes.filter((n) => getNoteClef(n) === 'treble')
            );
            const bassNotes = sortWithSpread(
              playedNotes.filter((n) => getNoteClef(n) === 'bass')
            );

            return (
              <>
                {trebleNotes.map(({ note, dx }) => (
                  <StaffNote
                    key={`rec-t-${note.midi}`}
                    note={note}
                    clef="treble"
                    bottomLineY={trebleBottomY}
                    cx={296 + dx}
                    variant="played"
                  />
                ))}
                {bassNotes.map(({ note, dx }) => (
                  <StaffNote
                    key={`rec-b-${note.midi}`}
                    note={note}
                    clef="bass"
                    bottomLineY={bassBottomY}
                    cx={296 + dx}
                    variant="played"
                  />
                ))}
              </>
            );
          })()}
      </svg>
    </div>
  );
};
