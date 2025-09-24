import { useState, useEffect, useRef, useCallback } from 'react';

declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

type SpeechToTextError = 'not-supported' | 'aborted' | 'no-speech' | 'network' | 'audio-capture' | 'not-allowed' | 'service-not-allowed' | 'bad-grammar' | 'language-not-supported' | 'microphone-denied';

interface SpeechToTextOptions {
  interimResults?: boolean;
  continuous?: boolean;
}

export const useSpeechToText = (
    onTranscript: (transcript: string) => void, 
    lang: string,
    options?: SpeechToTextOptions,
    onInterimTranscript?: (transcript: string) => void,
) => {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<SpeechToTextError | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('not-supported');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = options?.continuous || false;
    recognition.interimResults = options?.interimResults || false;
    recognition.lang = lang;

    recognition.onresult = (event: any) => {
      let finalTranscript = '';
      let interimTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }
      
      if (finalTranscript) {
        onTranscript(finalTranscript);
      }
      if (onInterimTranscript && interimTranscript) {
        onInterimTranscript(interimTranscript);
      }
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('microphone-denied');
      } else {
        setError(event.error as SpeechToTextError);
      }
    };
    
    recognition.onend = () => {
        setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
      }
    };
  }, [lang, onTranscript, options?.interimResults, options?.continuous, onInterimTranscript]);

  const startListening = useCallback(() => {
    if (recognitionRef.current && !isListening) {
      try {
        setError(null);
        recognitionRef.current.start();
        setIsListening(true);
      } catch (err) {
        console.error("Error starting speech recognition:", err);
      }
    }
  }, [isListening]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current && isListening) {
        recognitionRef.current.stop();
        setIsListening(false);
    }
  }, [isListening]);

  return { isListening, error, startListening, stopListening };
};