import { useCallback, useEffect, useRef, useState } from 'react';
import { frequencyToMidi } from '../utils/musicTheory';

interface UseAudioPitchOptions {
  onNoteOn: (midi: number, velocity: number) => void;
  onNoteOff: (midi: number) => void;
}

interface AudioDeviceOption {
  deviceId: string;
  label: string;
}

/**
 * Autocorrelation pitch detector for users routing digital piano audio
 * through HDMI audio capture / line-in / microphone instead of USB-MIDI.
 */
function detectPitchAutocorrelation(
  buffer: Float32Array,
  sampleRate: number
): { freq: number; clarity: number; rms: number } | null {
  const size = buffer.length;
  let rms = 0;
  for (let i = 0; i < size; i++) {
    const val = buffer[i];
    rms += val * val;
  }
  rms = Math.sqrt(rms / size);
  if (rms < 0.014) return null;

  const minLag = Math.floor(sampleRate / 1200); // ~D6
  const maxLag = Math.floor(sampleRate / 55); // ~A1
  if (maxLag >= size / 2) return null;

  let bestLag = -1;
  let bestCorr = 0;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < size - lag; i++) {
      const a = buffer[i];
      const b = buffer[i + lag];
      sum += a * b;
      normA += a * a;
      normB += b * b;
    }
    const denom = Math.sqrt(normA * normB);
    const corr = denom > 0 ? sum / denom : 0;
    if (corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
    }
  }

  if (bestLag === -1 || bestCorr < 0.88) return null;

  return {
    freq: sampleRate / bestLag,
    clarity: bestCorr,
    rms,
  };
}

export function useAudioPitch({ onNoteOn, onNoteOff }: UseAudioPitchOptions) {
  const [isListening, setIsListening] = useState(false);
  const [audioDevices, setAudioDevices] = useState<AudioDeviceOption[]>([]);
  const [selectedAudioId, setSelectedAudioId] = useState<string>('default');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [detectedFreq, setDetectedFreq] = useState<number | null>(null);

  const ctxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const activeMidiRef = useRef<number | null>(null);
  const candidateMidiRef = useRef<{ midi: number; count: number }>({
    midi: -1,
    count: 0,
  });
  const silenceFramesRef = useRef(0);

  const onNoteOnRef = useRef(onNoteOn);
  const onNoteOffRef = useRef(onNoteOff);

  useEffect(() => {
    onNoteOnRef.current = onNoteOn;
  }, [onNoteOn]);

  useEffect(() => {
    onNoteOffRef.current = onNoteOff;
  }, [onNoteOff]);

  const stopListening = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (ctxRef.current) {
      void ctxRef.current.close();
      ctxRef.current = null;
    }
    if (activeMidiRef.current !== null) {
      onNoteOffRef.current(activeMidiRef.current);
      activeMidiRef.current = null;
    }
    candidateMidiRef.current = { midi: -1, count: 0 };
    setDetectedFreq(null);
    setIsListening(false);
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const all = await navigator.mediaDevices.enumerateDevices();
    const inputs = all
      .filter((d) => d.kind === 'audioinput')
      .map((d, idx) => ({
        deviceId: d.deviceId,
        label: d.label || `音频输入 ${idx + 1}`,
      }));
    setAudioDevices(inputs);
  }, []);

  const startListening = useCallback(
    async (deviceIdOverride?: string) => {
      try {
        stopListening();
        setErrorMessage(null);

        if (!navigator.mediaDevices?.getUserMedia) {
          setErrorMessage('当前环境不支持音频输入采集。');
          return false;
        }

        const targetId = deviceIdOverride ?? selectedAudioId;
        const constraints: MediaStreamConstraints = {
          audio: {
            deviceId:
              targetId && targetId !== 'default'
                ? { exact: targetId }
                : undefined,
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;
        await refreshDevices();

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const ctx = new AudioCtx();
        ctxRef.current = ctx;

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        source.connect(analyser);

        const buffer = new Float32Array(analyser.fftSize);
        setIsListening(true);

        const tick = () => {
          analyser.getFloatTimeDomainData(buffer);
          const result = detectPitchAutocorrelation(buffer, ctx.sampleRate);

          if (result) {
            silenceFramesRef.current = 0;
            const midi = frequencyToMidi(result.freq);
            if (midi >= 21 && midi <= 108) {
              setDetectedFreq(Math.round(result.freq));
              if (candidateMidiRef.current.midi === midi) {
                candidateMidiRef.current.count += 1;
              } else {
                candidateMidiRef.current = { midi, count: 1 };
              }

              // Require 3 consecutive stable frames (~50ms) to avoid transient overtone misfires
              if (
                candidateMidiRef.current.count >= 3 &&
                activeMidiRef.current !== midi
              ) {
                if (activeMidiRef.current !== null) {
                  onNoteOffRef.current(activeMidiRef.current);
                }
                activeMidiRef.current = midi;
                const velocity = Math.min(1, Math.max(0.35, result.rms * 5));
                onNoteOnRef.current(midi, velocity);
              }
            }
          } else {
            silenceFramesRef.current += 1;
            if (silenceFramesRef.current > 6 && activeMidiRef.current !== null) {
              onNoteOffRef.current(activeMidiRef.current);
              activeMidiRef.current = null;
              candidateMidiRef.current = { midi: -1, count: 0 };
              setDetectedFreq(null);
            }
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '音频权限被拒绝';
        setErrorMessage(`无法开启音频识别（${msg}）。`);
        stopListening();
        return false;
      }
    },
    [refreshDevices, selectedAudioId, stopListening]
  );

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  return {
    isListening,
    audioDevices,
    selectedAudioId,
    setSelectedAudioId,
    errorMessage,
    detectedFreq,
    startListening,
    stopListening,
    refreshDevices,
  };
}
