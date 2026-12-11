import { Injectable, NgZone } from '@angular/core';
import { Observable } from 'rxjs';

export interface RecordingHandle {
  stop: () => Promise<Blob>;
  cancel: () => void;
  mimeType: string;
}

@Injectable({ providedIn: 'root' })
export class SpeechService {
  private speechWindow = window as any;
  private activeRecorder: MediaRecorder | null = null;

  constructor(private readonly zone: NgZone) {}

  get canSpeak(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  get canRecognize(): boolean {
    return !!(this.speechWindow.SpeechRecognition || this.speechWindow.webkitSpeechRecognition);
  }

  get canRecord(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && 'MediaRecorder' in window;
  }

  speak(text: string, rate = 0.82): Promise<void> {
    if (!this.canSpeak) return Promise.reject(new Error('Speech synthesis is not available in this browser.'));
    window.speechSynthesis.cancel();
    return new Promise((resolve, reject) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'zh-CN';
      utterance.rate = Math.min(1.5, Math.max(0.4, rate));
      utterance.pitch = 1;
      const voices = window.speechSynthesis.getVoices();
      const mandarin =
        voices.find((voice) => voice.lang === 'zh-CN' && /female|xiaoxiao|ting|mei/i.test(voice.name)) ||
        voices.find((voice) => voice.lang === 'zh-CN') ||
        voices.find((voice) => voice.lang?.startsWith('zh'));
      if (mandarin) utterance.voice = mandarin;
      utterance.onend = () => resolve();
      utterance.onerror = (event) => reject(new Error(`Speech playback failed: ${event.error}`));
      window.speechSynthesis.speak(utterance);
    });
  }

  stopSpeaking(): void {
    if (this.canSpeak) window.speechSynthesis.cancel();
  }

  recognizeOnce(): Observable<string> {
    const Recognition = this.speechWindow.SpeechRecognition || this.speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      return new Observable((observer) => {
        observer.error(new Error('Speech recognition is not supported. Use Chrome or Edge, or type the transcript.'));
      });
    }
    return new Observable<string>((observer) => {
      const recognition = new Recognition();
      let transcript = '';
      let failed = false;
      recognition.lang = 'zh-CN';
      recognition.interimResults = false;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event: any) => {
        const result = event.results?.[event.results.length - 1];
        transcript = result?.[0]?.transcript ?? '';
      };
      recognition.onerror = (event: any) => {
        failed = true;
        const messages: Record<string, string> = {
          'not-allowed': 'Microphone permission was denied. Allow access in the browser and try again.',
          'no-speech': 'No speech was detected. Try again a little closer to the microphone.',
          'audio-capture': 'No microphone was found.',
          network: 'Speech recognition needs a network connection in this browser.',
        };
        this.zone.run(() =>
          observer.error(new Error(messages[event.error] || `Recognition error: ${event.error}`))
        );
      };
      recognition.onend = () => {
        if (failed) return;
        this.zone.run(() => {
          if (!transcript.trim()) {
            observer.error(new Error('No speech was recognised. Please try again.'));
          } else {
            observer.next(transcript.trim());
            observer.complete();
          }
        });
      };
      try {
        recognition.start();
      } catch (error) {
        observer.error(error);
      }
      return () => {
        try {
          recognition.abort();
        } catch {
          // noop
        }
      };
    });
  }

  async startRecording(): Promise<RecordingHandle> {
    if (!this.canRecord) throw new Error('Audio recording is not supported in this browser.');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
    const mimeType = candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    this.activeRecorder = recorder;
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.start(250);
    return {
      mimeType: recorder.mimeType || mimeType || 'audio/webm',
      stop: () =>
        new Promise<Blob>((resolve) => {
          recorder.onstop = () => {
            stream.getTracks().forEach((track) => track.stop());
            this.activeRecorder = null;
            resolve(new Blob(chunks, { type: recorder.mimeType || mimeType || 'audio/webm' }));
          };
          if (recorder.state !== 'inactive') recorder.stop();
        }),
      cancel: () => {
        try {
          if (recorder.state !== 'inactive') recorder.stop();
        } catch {
          // noop
        }
        stream.getTracks().forEach((track) => track.stop());
        this.activeRecorder = null;
      },
    };
  }

  cancelRecording(): void {
    if (this.activeRecorder && this.activeRecorder.state !== 'inactive') {
      try {
        this.activeRecorder.stop();
      } catch {
        // noop
      }
    }
  }
}