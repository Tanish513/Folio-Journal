import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, AlertCircle } from 'lucide-react';
import { DIARY_LIMITS } from '../types';
import { formatDurationMmSs } from '../browse';
import { blobToDataUrl } from '../media';

interface VoiceRecorderBlockProps {
  onRecorded: (payload: { dataUrl: string; mimeType: string; durationSec: number }) => void;
  onCancel: () => void;
}

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/ogg;codecs=opus',
    'audio/webm',
    'audio/mp4',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

export const VoiceRecorderBlock: React.FC<VoiceRecorderBlockProps> = ({
  onRecorded,
  onCancel,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isEncoding, setIsEncoding] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startMsRef = useRef<number>(0);

  const stopTracks = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    return () => {
      try {
        if (recorderRef.current && recorderRef.current.state === 'recording') {
          recorderRef.current.stop();
        }
      } catch {
        // ignore cleanup error
      }
      stopTracks();
    };
  }, []);

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const startRecording = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedAudioMime();
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: 32_000, // Compact Opus speech bitrate (~240 KB/min)
      });
      chunksRef.current = [];
      startMsRef.current = Date.now();
      setElapsedSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stopTracks();
        setIsEncoding(true);
        try {
          const finalMime = recorder.mimeType || mimeType || 'audio/webm';
          const blob = new Blob(chunksRef.current, { type: finalMime });
          const durationSec = Math.max(
            1,
            Math.min(DIARY_LIMITS.MAX_VOICE_SECONDS, Math.round((Date.now() - startMsRef.current) / 1000))
          );
          const dataUrl = await blobToDataUrl(blob);
          onRecorded({ dataUrl, mimeType: finalMime, durationSec });
        } catch {
          setErrorMsg('Could not encode this voice note.');
        } finally {
          setIsEncoding(false);
        }
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);

      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startMsRef.current) / 1000);
        setElapsedSec(secs);
        if (secs >= DIARY_LIMITS.MAX_VOICE_SECONDS) {
          stopRecording();
        }
      }, 250);
    } catch {
      setErrorMsg('Microphone permission was denied or no microphone is available.');
    }
  };

  return (
    <div className="border border-[var(--rule)] bg-[var(--paper-raised)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
            Voice note · Max {formatDurationMmSs(DIARY_LIMITS.MAX_VOICE_SECONDS)} · Encrypted locally
          </p>
          <p className="mt-1 font-display text-lg text-[var(--ink)]">
            {isEncoding
              ? 'Compressing & preparing voice note...'
              : isRecording
                ? `Recording · ${formatDurationMmSs(elapsedSec)} / ${formatDurationMmSs(DIARY_LIMITS.MAX_VOICE_SECONDS)}`
                : 'Ready to record a voice note'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!isRecording ? (
            <button
              type="button"
              className="folio-btn-primary"
              onClick={startRecording}
              disabled={isEncoding}
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
              Start recording
            </button>
          ) : (
            <button
              type="button"
              className="folio-btn-primary"
              style={{ background: 'var(--vermilion)', borderColor: 'var(--vermilion)', color: 'var(--on-vermilion)' }}
              onClick={stopRecording}
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              Stop & attach
            </button>
          )}
          <button
            type="button"
            className="folio-btn-outline"
            onClick={() => {
              stopTracks();
              onCancel();
            }}
          >
            Cancel
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-3 flex items-center gap-2 text-[13px] text-[var(--vermilion-ink)] border-t border-[var(--rule)] pt-3">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};
