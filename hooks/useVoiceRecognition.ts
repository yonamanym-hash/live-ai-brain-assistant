import { useState, useRef, useCallback, useEffect } from 'react';
import { Platform } from 'react-native';

interface UseVoiceRecognitionReturn {
  isListening: boolean;
  transcript: string;
  isSupported: boolean;
  startListening: () => void;
  stopListening: () => Promise<string>;
  error: string | null;
}

// Web Speech API types
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

export function useVoiceRecognition(): UseVoiceRecognitionReturn {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const finalTranscriptRef = useRef('');

  const isSupported = Platform.OS === 'web' && (
    typeof window !== 'undefined' &&
    !!(window.SpeechRecognition || window.webkitSpeechRecognition)
  );

  useEffect(() => {
    if (!isSupported) return;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event: any) => {
      let interimTranscript = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript;
        } else {
          interimTranscript += result[0].transcript;
        }
      }

      if (finalTranscript) {
        finalTranscriptRef.current += ' ' + finalTranscript;
      }

      setTranscript(finalTranscriptRef.current + ' ' + interimTranscript);
    };

    recognition.onerror = (event: any) => {
      if (event.error === 'no-speech') return;
      if (event.error === 'aborted') return;
      setError(event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      try { recognition.abort(); } catch {}
    };
  }, [isSupported]);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    setError(null);
    finalTranscriptRef.current = '';
    setTranscript('');
    try {
      recognitionRef.current.start();
      setIsListening(true);
    } catch (e: any) {
      setError(e.message || 'Failed to start');
    }
  }, []);

  const stopListening = useCallback(async (): Promise<string> => {
    return new Promise((resolve) => {
      if (!recognitionRef.current) {
        resolve(finalTranscriptRef.current.trim());
        return;
      }

      recognitionRef.current.onend = () => {
        setIsListening(false);
        const final = finalTranscriptRef.current.trim();
        resolve(final);
      };

      try {
        recognitionRef.current.stop();
      } catch {
        setIsListening(false);
        resolve(finalTranscriptRef.current.trim());
      }
    });
  }, []);

  return {
    isListening,
    transcript,
    isSupported,
    startListening,
    stopListening,
    error,
  };
}
