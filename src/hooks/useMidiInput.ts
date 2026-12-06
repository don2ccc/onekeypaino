import { useCallback, useEffect, useRef, useState } from 'react';
import type { MidiDeviceInfo } from '../types/music';

interface UseMidiInputOptions {
  onNoteOn: (midi: number, velocity: number) => void;
  onNoteOff: (midi: number) => void;
}

export function useMidiInput({ onNoteOn, onNoteOff }: UseMidiInputOptions) {
  const [isSupported] = useState<boolean>(
    () => typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function'
  );
  const [status, setStatus] = useState<'idle' | 'requesting' | 'ready' | 'error' | 'unsupported'>(() =>
    typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function'
      ? 'idle'
      : 'unsupported'
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [devices, setDevices] = useState<MidiDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('all');
  const [sustainPressed, setSustainPressed] = useState(false);

  const midiAccessRef = useRef<MIDIAccess | null>(null);
  const onNoteOnRef = useRef(onNoteOn);
  const onNoteOffRef = useRef(onNoteOff);
  const selectedDeviceIdRef = useRef(selectedDeviceId);

  useEffect(() => {
    onNoteOnRef.current = onNoteOn;
  }, [onNoteOn]);

  useEffect(() => {
    onNoteOffRef.current = onNoteOff;
  }, [onNoteOff]);

  useEffect(() => {
    selectedDeviceIdRef.current = selectedDeviceId;
  }, [selectedDeviceId]);

  const handleMidiMessage = useCallback((event: MIDIMessageEvent, deviceId: string) => {
    if (
      selectedDeviceIdRef.current !== 'all' &&
      selectedDeviceIdRef.current !== deviceId
    ) {
      return;
    }

    const data = event.data;
    if (!data || data.length < 2) return;

    const statusByte = data[0];
    const command = statusByte & 0xf0;
    const note = data[1];
    const velocity = data.length > 2 ? data[2] : 0;

    // Note On (0x90) with velocity > 0
    if (command === 0x90 && velocity > 0) {
      onNoteOnRef.current(note, velocity / 127);
    } else if (command === 0x80 || (command === 0x90 && velocity === 0)) {
      onNoteOffRef.current(note);
    } else if (command === 0xb0 && note === 64) {
      // Sustain Pedal CC 64
      setSustainPressed(velocity >= 64);
    }
  }, []);

  const syncDevices = useCallback(
    (access: MIDIAccess) => {
      const list: MidiDeviceInfo[] = [];
      access.inputs.forEach((input) => {
        list.push({
          id: input.id,
          name: input.name || '未知 MIDI 键盘',
          manufacturer: input.manufacturer || '通用 MIDI 设备',
          state: input.state,
        });

        input.onmidimessage = (evt) => handleMidiMessage(evt, input.id);
      });

      setDevices(list);

      // If selected device disconnected, fall back to 'all'
      if (
        selectedDeviceIdRef.current !== 'all' &&
        !list.some((d) => d.id === selectedDeviceIdRef.current && d.state === 'connected')
      ) {
        setSelectedDeviceId('all');
      }
    },
    [handleMidiMessage]
  );

  const connectMidi = useCallback(async () => {
    if (!isSupported) {
      setStatus('unsupported');
      setErrorMessage('当前浏览器不支持 Web MIDI（请使用 Chrome / Edge / Arc 桌面端）。');
      return false;
    }

    try {
      setStatus('requesting');
      setErrorMessage(null);
      const access = await navigator.requestMIDIAccess({ sysex: false });
      midiAccessRef.current = access;
      setStatus('ready');
      syncDevices(access);

      access.onstatechange = () => {
        syncDevices(access);
      };
      return true;
    } catch (err) {
      setStatus('error');
      const message =
        err instanceof Error ? err.message : '无法获取 MIDI 访问权限';
      setErrorMessage(`MIDI 权限未开启或被拒绝（${message}）。`);
      return false;
    }
  }, [isSupported, syncDevices]);

  // Attempt silent initialization on mount so plugged-in pianos show up right away
  useEffect(() => {
    if (!isSupported) return;
    let cancelled = false;
    navigator
      .requestMIDIAccess({ sysex: false })
      .then((access) => {
        if (cancelled) return;
        midiAccessRef.current = access;
        setStatus('ready');
        syncDevices(access);
        access.onstatechange = () => {
          syncDevices(access);
        };
      })
      .catch(() => {
        // Wait for explicit user gesture if permission requires prompt
      });

    return () => {
      cancelled = true;
      if (midiAccessRef.current) {
        midiAccessRef.current.onstatechange = null;
        midiAccessRef.current.inputs.forEach((input) => {
          input.onmidimessage = null;
        });
      }
    };
  }, [isSupported, syncDevices]);

  const connectedDevices = devices.filter((d) => d.state === 'connected');
  const activeDeviceName =
    selectedDeviceId === 'all'
      ? connectedDevices[0]?.name ?? null
      : connectedDevices.find((d) => d.id === selectedDeviceId)?.name ?? null;

  return {
    isSupported,
    status,
    errorMessage,
    devices: connectedDevices,
    selectedDeviceId,
    setSelectedDeviceId,
    activeDeviceName,
    sustainPressed,
    connectMidi,
  };
}
