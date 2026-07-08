import { useState, useRef, useCallback } from 'react';
import { Platform } from 'react-native';
import { blink } from '@/lib/blink';

interface UseTextToSpeechReturn {
  isSpeaking: boolean;
  /** Create an unlocked HTMLAudioElement. Call this synchronously inside a user-gesture handler. */
  unlockAudio: () => HTMLAudioElement;
  speak: (text: string, audioEl?: HTMLAudioElement) => Promise<void>;
  stopSpeaking: () => void;
  isSupported: boolean;
}

export function useTextToSpeech(): UseTextToSpeechReturn {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isSupported = Platform.OS === 'web' && typeof Audio !== 'undefined';

  const unlockAudio = useCallback((): HTMLAudioElement => {
    const audio = new Audio();
    audio.play().catch(() => {});
    return audio;
  }, []);

  const speak = useCallback(async (text: string, externalAudio?: HTMLAudioElement) => {
    if (!isSupported || !text.trim()) return;

    // Stop any current speech
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    setIsSpeaking(true);

    try {
      const audio = externalAudio || new Audio();
      // If we didn't get a pre-unlocked audio, unlock it now
      if (!externalAudio) {
        audio.play().catch(() => {});
      }

      const { url } = await blink.ai.generateSpeech({
        text: text.trim(),
        voice: 'onyx',
        speed: 1.1,
      });

      audio.src = url;
      audioRef.current = audio;

      // If audio already has a src (it was unlocked before), trigger playback
      await new Promise<void>((resolve, reject) => {
        audio.onended = () => {
          setIsSpeaking(false);
          audioRef.current = null;
          resolve();
        };
        audio.onerror = () => {
          setIsSpeaking(false);
          audioRef.current = null;
          reject(new Error('Audio playback failed'));
        };
        audio.play().catch(reject);
      });
    } catch (error) {
      console.error('TTS error:', error);
      setIsSpeaking(false);
      audioRef.current = null;
    }
  }, [isSupported]);

  const stopSpeaking = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setIsSpeaking(false);
    }
  }, []);

  return {
    isSpeaking,
    unlockAudio,
    speak,
    stopSpeaking,
    isSupported,
  };
}
