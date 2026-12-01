import { useCallback, useEffect, useRef, useState } from 'react';
import type { FemaleVoiceName, LanguageMode } from '../types/maya';

interface UseMayaVoiceOptions {
  language: LanguageMode;
  voice: FemaleVoiceName;
  voiceSpeed: number;
  extendedThinking: boolean;
  onInputTranscript?: (text: string) => void;
  onOutputTranscript?: (text: string) => void;
  onToolEvent?: (name: string, data: unknown) => void;
  onError?: (msg: string) => void;
}

function downsampleTo16k(input: Float32Array, inputSampleRate: number): Float32Array {
  if (inputSampleRate === 16000) return input;
  const ratio = inputSampleRate / 16000;
  const newLength = Math.max(1, Math.round(input.length / ratio));
  const result = new Float32Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = input[idx] ?? 0;
    const b = input[Math.min(idx + 1, input.length - 1)] ?? a;
    result[i] = a + (b - a) * frac;
  }
  return result;
}

function float32ToPcm16Base64(input: Float32Array, inputSampleRate: number): string {
  const resampled = downsampleTo16k(input, inputSampleRate);
  const buffer = new ArrayBuffer(resampled.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < resampled.length; i++) {
    const s = Math.max(-1, Math.min(1, resampled[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const float32 = new Float32Array(bytes.byteLength / 2);
  for (let i = 0; i < float32.length; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

export function useMayaVoice(options: UseMayaVoiceOptions) {
  const [isConnected, setIsConnected] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioLevels, setAudioLevels] = useState<number[]>(() => new Array(32).fill(0.08));

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const inputAnalyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);
  const isMutedRef = useRef(false);
  const voiceSpeedRef = useRef(options.voiceSpeed);
  const currentTtsAudioRef = useRef<HTMLAudioElement | null>(null);

  const callbacksRef = useRef(options);
  callbacksRef.current = options;

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    voiceSpeedRef.current = options.voiceSpeed;
  }, [options.voiceSpeed]);

  const stopOutputPlayback = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    if (currentTtsAudioRef.current) {
      currentTtsAudioRef.current.pause();
      currentTtsAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const ensureOutputAudioContext = useCallback(() => {
    if (!outputCtxRef.current) {
      outputCtxRef.current = new AudioContext({ sampleRate: 24000 });
      const analyser = outputCtxRef.current.createAnalyser();
      analyser.fftSize = 64;
      analyser.connect(outputCtxRef.current.destination);
      outputAnalyserRef.current = analyser;
    }
    if (outputCtxRef.current.state === 'suspended') {
      void outputCtxRef.current.resume();
    }
    return outputCtxRef.current;
  }, []);

  const schedulePcmPlayback = useCallback(
    (base64Pcm: string) => {
      const ctx = ensureOutputAudioContext();
      const floatData = base64Pcm16ToFloat32(base64Pcm);
      const audioBuffer = ctx.createBuffer(1, floatData.length, 24000);
      audioBuffer.getChannelData(0).set(floatData);

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.playbackRate.value = Math.max(0.75, Math.min(1.4, voiceSpeedRef.current || 1));

      if (outputAnalyserRef.current) {
        source.connect(outputAnalyserRef.current);
      } else {
        source.connect(ctx.destination);
      }

      const now = ctx.currentTime;
      const startAt = Math.max(now + 0.02, nextStartTimeRef.current);
      source.start(startAt);
      const effectiveDuration = audioBuffer.duration / source.playbackRate.value;
      nextStartTimeRef.current = startAt + effectiveDuration;

      activeSourcesRef.current.add(source);
      setIsSpeaking(true);

      source.onended = () => {
        activeSourcesRef.current.delete(source);
        if (activeSourcesRef.current.size === 0) {
          setIsSpeaking(false);
        }
      };
    },
    [ensureOutputAudioContext]
  );

  const disconnectLive = useCallback(() => {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (inputCtxRef.current) {
      void inputCtxRef.current.close();
      inputCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'close' }));
        wsRef.current.close();
      } catch {
        // ignore close
      }
      wsRef.current = null;
    }
    stopOutputPlayback();
    setIsConnected(false);
    setIsListening(false);
  }, [stopOutputPlayback]);

  const startLiveVoice = useCallback(async () => {
    if (isConnected) {
      disconnectLive();
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Browser microphone API unavailable. Use HTTPS or the Desktop App.');
      }

      // Unlock output AudioContext immediately inside user click gesture
      ensureOutputAudioContext();

      // Request mic cleanly without rigid sampleRate constraints that fail on some Windows drivers
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const inputCtx = new AudioContext();
      if (inputCtx.state === 'suspended') {
        await inputCtx.resume();
      }
      inputCtxRef.current = inputCtx;

      const source = inputCtx.createMediaStreamSource(stream);
      const analyser = inputCtx.createAnalyser();
      analyser.fftSize = 64;
      inputAnalyserRef.current = analyser;

      // Silent gain node prevents microphone echo while keeping ScriptProcessorNode active
      const silentGain = inputCtx.createGain();
      silentGain.gain.value = 0;

      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      source.connect(analyser);
      analyser.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(inputCtx.destination);

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'init',
            language: callbacksRef.current.language,
            voice: callbacksRef.current.voice,
            extendedThinking: callbacksRef.current.extendedThinking,
          })
        );
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.type === 'ready') {
          setIsConnected(true);
          setIsListening(true);
        } else if (msg.type === 'audio' && msg.data) {
          schedulePcmPlayback(msg.data);
        } else if (msg.type === 'interrupted') {
          stopOutputPlayback();
        } else if (msg.type === 'inputTranscript' && msg.text) {
          callbacksRef.current.onInputTranscript?.(msg.text);
        } else if (msg.type === 'outputTranscript' && msg.text) {
          callbacksRef.current.onOutputTranscript?.(msg.text);
        } else if (msg.type === 'toolEvent') {
          callbacksRef.current.onToolEvent?.(msg.name, msg.data);
        } else if (msg.type === 'error') {
          callbacksRef.current.onError?.(msg.message || 'Voice connection error.');
          disconnectLive();
        } else if (msg.type === 'closed') {
          disconnectLive();
        }
      };

      ws.onerror = () => {
        callbacksRef.current.onError?.('Live voice WebSocket connection failed.');
        disconnectLive();
      };

      processor.onaudioprocess = (e) => {
        if (isMutedRef.current) return;
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          const base64 = float32ToPcm16Base64(
            e.inputBuffer.getChannelData(0),
            inputCtx.sampleRate
          );
          wsRef.current.send(JSON.stringify({ type: 'audio', data: base64 }));
        }
      };
    } catch (err) {
      callbacksRef.current.onError?.(
        err instanceof Error
          ? err.message
          : 'Microphone permission denied or unavailable.'
      );
      disconnectLive();
    }
  }, [
    disconnectLive,
    ensureOutputAudioContext,
    isConnected,
    schedulePcmPlayback,
    stopOutputPlayback,
  ]);

  const sendLiveText = useCallback((text: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'text', text }));
      return true;
    }
    return false;
  }, []);

  const sendLiveVideoFrame = useCallback((base64Jpeg: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      const cleaned = base64Jpeg.replace(/^data:image\/\w+;base64,/, '');
      wsRef.current.send(JSON.stringify({ type: 'video', data: cleaned }));
    }
  }, []);

  const playWavBase64 = useCallback(
    (wavBase64: string) => {
      stopOutputPlayback();
      try {
        const ctx = ensureOutputAudioContext();
        const binary = atob(wavBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        void ctx
          .decodeAudioData(bytes.buffer.slice(0))
          .then((audioBuffer) => {
            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.playbackRate.value = Math.max(
              0.75,
              Math.min(1.4, voiceSpeedRef.current || 1)
            );
            if (outputAnalyserRef.current) {
              source.connect(outputAnalyserRef.current);
            } else {
              source.connect(ctx.destination);
            }
            activeSourcesRef.current.add(source);
            setIsSpeaking(true);
            source.onended = () => {
              activeSourcesRef.current.delete(source);
              if (activeSourcesRef.current.size === 0) {
                setIsSpeaking(false);
              }
            };
            source.start(0);
          })
          .catch(() => {
            // Fallback to HTMLAudioElement if Web Audio decode fails
            const audio = new Audio(`data:audio/wav;base64,${wavBase64}`);
            audio.playbackRate = Math.max(0.75, Math.min(1.4, voiceSpeedRef.current || 1));
            currentTtsAudioRef.current = audio;
            setIsSpeaking(true);
            audio.onended = () => {
              setIsSpeaking(false);
              currentTtsAudioRef.current = null;
            };
            void audio.play().catch(() => setIsSpeaking(false));
          });
      } catch {
        setIsSpeaking(false);
      }
    },
    [ensureOutputAudioContext, stopOutputPlayback]
  );

  // Live audio visualizer loop
  useEffect(() => {
    let rafId = 0;
    const bins = new Uint8Array(32);

    const tick = () => {
      const analyser = isSpeaking ? outputAnalyserRef.current : inputAnalyserRef.current;
      if (analyser && (isListening || isSpeaking) && !isMutedRef.current) {
        analyser.getByteFrequencyData(bins);
        const normalized = Array.from(bins).map((v) =>
          Math.max(0.08, Math.min(1, v / 220))
        );
        setAudioLevels(normalized);
      } else if (isSpeaking) {
        const t = performance.now() / 160;
        setAudioLevels(
          Array.from({ length: 32 }, (_, i) =>
            0.22 + 0.45 * Math.abs(Math.sin(t + i * 0.45))
          )
        );
      } else {
        setAudioLevels((prev) =>
          prev.map(
            (v, i) => 0.08 + (v - 0.08) * 0.8 + 0.015 * Math.sin(i + performance.now() / 900)
          )
        );
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isListening, isSpeaking]);

  useEffect(() => {
    return () => {
      disconnectLive();
    };
  }, [disconnectLive]);

  return {
    isConnected,
    isListening,
    isMuted,
    setIsMuted,
    isSpeaking,
    audioLevels,
    startLiveVoice,
    disconnectLive,
    interruptSpeech: stopOutputPlayback,
    sendLiveText,
    sendLiveVideoFrame,
    playWavBase64,
  };
}
