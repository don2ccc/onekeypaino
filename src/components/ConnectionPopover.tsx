import React from 'react';
import { Check, Headphones, Mic, MicOff, Piano, RefreshCw, Volume2, VolumeX, X } from 'lucide-react';
import type { InputSourceMode, MidiDeviceInfo } from '../types/music';

interface ConnectionPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  inputSource: InputSourceMode;
  onChangeInputSource: (mode: InputSourceMode) => void;
  // MIDI
  midiSupported: boolean;
  midiStatus: 'idle' | 'requesting' | 'ready' | 'error' | 'unsupported';
  midiError: string | null;
  midiDevices: MidiDeviceInfo[];
  selectedMidiId: string;
  onSelectMidiId: (id: string) => void;
  onConnectMidi: () => void;
  // Audio Pitch
  audioListening: boolean;
  audioDevices: Array<{ deviceId: string; label: string }>;
  selectedAudioId: string;
  onSelectAudioId: (id: string) => void;
  audioError: string | null;
  detectedFreq: number | null;
  onStartAudio: (id?: string) => void;
  onStopAudio: () => void;
  // Synth sound
  soundEnabled: boolean;
  onToggleSound: () => void;
  autoPlayPromptSound: boolean;
  onToggleAutoPlayPrompt: () => void;
}

export const ConnectionPopover: React.FC<ConnectionPopoverProps> = ({
  isOpen,
  onClose,
  inputSource,
  onChangeInputSource,
  midiSupported,
  midiStatus,
  midiError,
  midiDevices,
  selectedMidiId,
  onSelectMidiId,
  onConnectMidi,
  audioListening,
  audioDevices,
  selectedAudioId,
  onSelectAudioId,
  audioError,
  detectedFreq,
  onStartAudio,
  onStopAudio,
  soundEnabled,
  onToggleSound,
  autoPlayPromptSound,
  onToggleAutoPlayPrompt,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end p-4 sm:p-6 bg-black/15 dark:bg-black/40"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="电钢琴连接与音频设置"
        onClick={(e) => e.stopPropagation()}
        className="mt-12 w-full max-w-[400px] rounded-2xl frosted-popover bg-white/85 dark:bg-zinc-900/88 border border-white/70 dark:border-white/12 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.28)] p-5 text-zinc-900 dark:text-zinc-100"
      >
        <div className="flex items-center justify-between pb-3.5 border-b border-black/[0.06] dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <Piano className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]" />
            <h2 className="text-[15px] font-semibold tracking-tight">
              连接电钢琴
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭设置面板"
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Input Source Segmented Switch */}
        <div className="mt-4">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
            信号接入方式
          </div>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/[0.05] dark:bg-white/[0.07]">
            <button
              type="button"
              onClick={() => onChangeInputSource('midi')}
              className={`py-1.5 px-3 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                inputSource === 'midi'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              USB / MIDI 直连
            </button>
            <button
              type="button"
              onClick={() => onChangeInputSource('audio')}
              className={`py-1.5 px-3 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                inputSource === 'audio'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              HDMI / 音频识别
            </button>
          </div>
        </div>

        {/* MIDI Panel */}
        {inputSource === 'midi' && (
          <div className="mt-4 space-y-3">
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              使用 USB-B / Type-C 线或 MIDI 转接线连接电钢琴后，可零延迟精准识别多音和弦与力度。
            </p>

            {!midiSupported && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                当前浏览器不支持 Web MIDI API，建议使用桌面端 Chrome、Edge 或 Arc 浏览器。
              </div>
            )}

            {midiError && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {midiError}
              </div>
            )}

            {midiSupported && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    已检测设备 ({midiDevices.length})
                  </span>
                  <button
                    type="button"
                    onClick={onConnectMidi}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0071E3] dark:text-[#0A84FF] hover:opacity-80 transition-opacity"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        midiStatus === 'requesting' ? 'animate-spin' : ''
                      }`}
                    />
                    刷新扫描
                  </button>
                </div>

                {midiDevices.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 px-3.5 py-4 text-center">
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      暂未检测到 MIDI 电钢琴
                    </p>
                    <button
                      type="button"
                      onClick={onConnectMidi}
                      className="mt-2.5 px-3.5 py-1.5 rounded-lg bg-[#0071E3] hover:bg-[#0062C4] text-white text-xs font-medium transition-colors"
                    >
                      授权并扫描 MIDI
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectMidiId('all')}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs transition-colors ${
                        selectedMidiId === 'all'
                          ? 'bg-[#0071E3]/12 text-[#0071E3] dark:text-[#3898FF] font-medium'
                          : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.05] text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      <span>全部已连接 MIDI 设备</span>
                      {selectedMidiId === 'all' && <Check className="w-3.5 h-3.5" />}
                    </button>
                    {midiDevices.map((dev) => (
                      <button
                        key={dev.id}
                        type="button"
                        onClick={() => onSelectMidiId(dev.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs transition-colors ${
                          selectedMidiId === dev.id
                            ? 'bg-[#0071E3]/12 text-[#0071E3] dark:text-[#3898FF] font-medium'
                            : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.05] text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        <span className="truncate pr-2">
                          {dev.name}
                          <span className="text-zinc-400 dark:text-zinc-500 ml-1.5">
                            · {dev.manufacturer}
                          </span>
                        </span>
                        {selectedMidiId === dev.id && (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Audio Pitch Detection Panel */}
        {inputSource === 'audio' && (
          <div className="mt-4 space-y-3">
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              若您的电钢琴通过 HDMI 采集卡、线路输入或外放声音接入，可开启实时音频音高识别（建议单音练习）。
            </p>

            {audioError && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {audioError}
              </div>
            )}

            {audioDevices.length > 0 && (
              <div>
                <label
                  htmlFor="audio-input-select"
                  className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5"
                >
                  选择音频输入源
                </label>
                <select
                  id="audio-input-select"
                  value={selectedAudioId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    onSelectAudioId(nextId);
                    if (audioListening) {
                      onStartAudio(nextId);
                    }
                  }}
                  className="w-full rounded-xl bg-black/[0.04] dark:bg-white/[0.07] border border-black/[0.08] dark:border-white/[0.1] px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
                >
                  <option value="default">系统默认音频输入</option>
                  {audioDevices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono-tabular">
                {audioListening
                  ? detectedFreq
                    ? `识别频率 · ${detectedFreq} Hz`
                    : '监听中 · 请弹奏单音'
                  : '音频监听已暂停'}
              </div>
              {audioListening ? (
                <button
                  type="button"
                  onClick={onStopAudio}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium transition-colors"
                >
                  <MicOff className="w-3.5 h-3.5" />
                  停止监听
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onStartAudio()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0071E3] hover:bg-[#0062C4] text-white text-xs font-medium transition-colors"
                >
                  <Mic className="w-3.5 h-3.5" />
                  开启音频识别
                </button>
              )}
            </div>
          </div>
        )}

        {/* Built-in Audio Feedback Options */}
        <div className="mt-5 pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-zinc-500" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-zinc-400" />
              )}
              <span>网页内置钢琴音色</span>
            </div>
            <button
              type="button"
              onClick={onToggleSound}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                soundEnabled
                  ? 'bg-[#0071E3]/12 text-[#0071E3] dark:text-[#3898FF]'
                  : 'bg-black/[0.05] dark:bg-white/[0.08] text-zinc-500'
              }`}
            >
              {soundEnabled ? '已开启' : '已静音'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
              <Headphones className="w-3.5 h-3.5 text-zinc-500" />
              <span>出题时自动提示音高</span>
            </div>
            <button
              type="button"
              onClick={onToggleAutoPlayPrompt}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                autoPlayPromptSound
                  ? 'bg-[#0071E3]/12 text-[#0071E3] dark:text-[#3898FF]'
                  : 'bg-black/[0.05] dark:bg-white/[0.08] text-zinc-500'
              }`}
            >
              {autoPlayPromptSound ? '开启' : '关闭'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
