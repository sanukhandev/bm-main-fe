import { Injectable, inject } from '@angular/core';
import { ZaakiyApiService } from './zaakiy-api.service';

interface LiveServerMessage {
  setupComplete?: boolean | Record<string, unknown>;
  serverContent?: {
    modelTurn?: { parts?: Array<{ inlineData?: { data?: string } }> };
    turnComplete?: boolean;
  };
  error?: { message?: string } | unknown;
}

@Injectable({ providedIn: 'root' })
export class ZaakiyLiveAudioService {
  private readonly api = inject(ZaakiyApiService);
  private socket: WebSocket | null = null;
  private audioContext: AudioContext | null = null;
  private ready: Promise<void> | null = null;
  private tail: Promise<void> = Promise.resolve();
  private scheduledUntil = 0;
  private activeSources = 0;
  private turnComplete = false;
  private connectionGeneration = 0;
  private finishTurn: (() => void) | null = null;
  private failTurn: ((error: Error) => void) | null = null;
  private onAudioStart: (() => void) | null = null;

  prepare(): void {
    this.audioContext ??= new AudioContext();
    void this.audioContext.resume().catch(() => undefined);
  }

  speak(text: string, onAudioStart?: () => void): Promise<void> {
    const turn = this.tail.catch(() => undefined).then(() => this.speakTurn(text, onAudioStart));
    this.tail = turn;
    return turn;
  }

  stop(): void {
    this.connectionGeneration++;
    this.socket?.close();
    this.socket = null;
    this.ready = null;
    this.finishTurn = null;
    this.onAudioStart = null;
    this.failTurn?.(new Error('Voice playback stopped.'));
    this.failTurn = null;
    this.audioContext?.close().catch(() => undefined);
    this.audioContext = null;
    this.scheduledUntil = 0;
    this.activeSources = 0;
    this.turnComplete = false;
    this.tail = Promise.resolve();
  }

  private async speakTurn(text: string, onAudioStart?: () => void): Promise<void> {
    await this.connect();
    const socket = this.socket;
    if (!socket || socket.readyState !== WebSocket.OPEN) throw new Error('Gemini Live voice disconnected.');

    return new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Gemini Live voice response timed out.')), 60000);
      this.onAudioStart = onAudioStart ?? null;
      this.finishTurn = () => { clearTimeout(timeout); this.finishTurn = null; this.failTurn = null; this.onAudioStart = null; resolve(); };
      this.failTurn = (error) => { clearTimeout(timeout); this.finishTurn = null; this.failTurn = null; this.onAudioStart = null; reject(error); };
      this.turnComplete = false;
      socket.send(JSON.stringify({
        clientContent: {
          turns: [{ role: 'user', parts: [{ text: `Read this response aloud exactly as written:\n\n${text.slice(0, 8000)}` }] }],
          turnComplete: true,
        },
      }));
    });
  }

  private async connect(): Promise<void> {
    if (this.socket?.readyState === WebSocket.OPEN) return;
    if (this.ready) return this.ready;

    const generation = this.connectionGeneration;
    this.ready = (async () => {
      const token = await this.api.createLiveVoiceToken();
      if (generation !== this.connectionGeneration) throw new Error('Voice playback stopped.');
      const socket = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(token)}`);
      socket.binaryType = 'arraybuffer';
      this.socket = socket;
      this.prepare();

      const decoder = new TextDecoder();

      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Gemini Live connection timed out.')), 15000);
        let setupSettled = false;
        const fail = (error: Error) => {
          if (!setupSettled) {
            setupSettled = true;
            clearTimeout(timeout);
            reject(error);
          }
          this.failTurn?.(error);
        };
        const handlePayload = (raw: string) => {
          let message: LiveServerMessage;
          try {
            message = JSON.parse(raw) as LiveServerMessage;
          } catch {
            fail(new Error('Gemini Live returned an invalid response.'));
            return;
          }
          if (message.setupComplete) { setupSettled = true; clearTimeout(timeout); resolve(); return; }
          const serverContent = message.serverContent;
          const parts = serverContent?.modelTurn?.parts;
          if (Array.isArray(parts)) for (const part of parts) {
            const encoded = part.inlineData?.data;
            if (typeof encoded === 'string') this.playPcm(encoded);
          }
          if (serverContent?.turnComplete) {
            this.turnComplete = true;
            this.finishIfReady();
          }
          if (message.error) fail(new Error('Gemini Live could not generate speech.'));
        };

        socket.onopen = () => socket.send(JSON.stringify({ setup: {
          model: 'models/gemini-4-live',
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
          },
          systemInstruction: { parts: [{ text: 'Speak the supplied response aloud exactly as written, in its original language. Do not add, omit, translate, or answer its content. Use a warm, natural, reassuring conversational tone.' }] },
        } }));
        socket.onmessage = (event) => {
          if (typeof event.data === 'string') {
            handlePayload(event.data);
          } else if (event.data instanceof ArrayBuffer) {
            handlePayload(decoder.decode(event.data));
          } else if (event.data instanceof Blob) {
            void event.data.text().then(handlePayload, () => fail(new Error('Gemini Live returned an invalid response.')));
          } else {
            handlePayload(String(event.data));
          }
        };
        socket.onerror = () => fail(new Error('Gemini Live connection failed.'));
        socket.onclose = () => {
          if (!setupSettled) { setupSettled = true; clearTimeout(timeout); reject(new Error('Gemini Live connection closed during setup.')); }
          if (this.socket === socket) {
            this.socket = null;
            this.ready = null;
          }
          this.failTurn?.(new Error('Gemini Live voice disconnected.'));
        };
      });
    })().catch((error) => {
      if (generation === this.connectionGeneration) {
        this.ready = null;
        this.socket?.close();
        this.socket = null;
      }
      throw error;
    });
    return this.ready;
  }

  private playPcm(encoded: string): void {
    if (!this.audioContext) return;
    if (this.audioContext.state === 'suspended') {
      void this.audioContext.resume().catch(() => undefined);
    }
    const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
    const sampleCount = Math.floor(bytes.byteLength / 2);
    if (!sampleCount) return;
    if (this.onAudioStart) {
      const notify = this.onAudioStart;
      this.onAudioStart = null;
      notify();
    }
    const samples = new Int16Array(bytes.buffer, bytes.byteOffset, sampleCount);
    const buffer = this.audioContext.createBuffer(1, sampleCount, 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) channel[i] = samples[i] / 32768;
    const source = this.audioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(this.audioContext.destination);
    const startAt = Math.max(this.audioContext.currentTime, this.scheduledUntil);
    this.scheduledUntil = startAt + buffer.duration;
    this.activeSources++;
    source.onended = () => { this.activeSources--; this.finishIfReady(); };
    source.start(startAt);
  }

  private finishIfReady(): void {
    if (this.turnComplete && this.activeSources === 0) this.finishTurn?.();
  }
}
