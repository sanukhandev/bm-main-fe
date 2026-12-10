import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import {
  ZaakiyApiService,
  ZaakiyConversationContext,
  ZaakiyFeedback,
  ZaakiyHistoryItem,
  ZaakiyNavigationAction,
  ZaakiyThreadSummary,
} from '../../core/api/zaakiy-api.service';
import { BmConfirmService } from '../../shared/components/bm-confirm-dialog/bm-confirm.service';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';

import { ZaakiyHeaderComponent } from './components/zaakiy-header.component';
import { ZaakiyEmptyStateComponent } from './components/zaakiy-empty-state.component';
import {
  ZaakiyMessageComponent,
  ZaakiyMessageModel,
  ZaakiyProposalUiState,
} from './components/zaakiy-message.component';
import { ZaakiyComposerComponent } from './components/zaakiy-composer.component';
import { ZaakiyThreadSidebarComponent } from './components/zaakiy-thread-sidebar.component';

@Component({
  selector: 'bm-zaakiy',
  standalone: true,
  imports: [
    CommonModule,
    ZaakiyHeaderComponent,
    ZaakiyEmptyStateComponent,
    ZaakiyMessageComponent,
    ZaakiyComposerComponent,
    ZaakiyThreadSidebarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="w-full h-[calc(100dvh-10.5rem)] min-h-[360px] sm:min-h-[520px] flex flex-col bg-white rounded-2xl border border-slate-200/80 overflow-hidden select-text">
      <!-- Screen-reader live status region (start/finish only) -->
      <div class="sr-only" aria-live="polite" aria-atomic="true">
        {{ liveStatus() }}
      </div>

      <!-- Minimal Top Bar -->
      <bm-zaakiy-header
        [activeBranch]="activeBranch()"
        [isStreaming]="loading()"
        [hasMessages]="messages().length > 0"
        [historyOpen]="historyOpen()"
        [threadCount]="threads().length"
        [canProposeActions]="canProposeActions()"
        (onReset)="resetChat()"
        (onToggleHistory)="toggleHistory()"
      />

      <div class="flex-1 flex flex-col lg:flex-row min-h-0 relative bg-white">
        <!-- Collapsible Left History Rail -->
        <bm-zaakiy-thread-sidebar
          [open]="historyOpen()"
          [loading]="threadsLoading()"
          [threads]="threads()"
          [activeThreadId]="activeThreadId()"
          (onSelectThread)="selectThread($event)"
          (onDeleteThread)="deleteThread($event)"
          (onNewChat)="resetChat()"
          (onClose)="historyOpen.set(false)"
        />

        <!-- Centered Chat Column -->
        <div class="flex-1 flex flex-col min-h-0 min-w-0 bg-white relative">
          <div
            #scrollContainer
            (scroll)="onScroll()"
            class="flex-1 overflow-y-auto px-4 sm:px-8 py-6"
          >
            @if (messages().length === 0) {
              <bm-zaakiy-empty-state (onSelectPrompt)="ask($event)" />
            } @else {
              <div class="max-w-3xl mx-auto space-y-8 pb-4">
                @for (message of messages(); track message.id ?? message.localId ?? $index) {
                  <bm-zaakiy-message
                    [message]="message"
                    [isLoading]="loading()"
                    [isLast]="$last"
                    [proposalStates]="proposalStates()"
                    (onSelectPrompt)="ask($event)"
                    (onNavigate)="navigate($event)"
                    (onConfirmProposal)="confirmProposal($event)"
                    (onRejectProposal)="rejectProposal($event)"
                    (onFeedback)="submitFeedback($event)"
                  />
                }
              </div>
            }
          </div>

          <!-- Jump to latest floating button -->
          @if (!isNearBottom() && messages().length > 0) {
            <div class="pointer-events-none absolute inset-x-0 bottom-28 flex justify-center z-10 px-4">
              <button
                type="button"
                (click)="jumpToLatest()"
                class="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-900 hover:bg-emerald-700 text-white text-xs font-medium shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 transition cursor-pointer"
              >
                <span>↓ Jump to latest</span>
              </button>
            </div>
          }

          <!-- Error Banner with Retry -->
          @if (error()) {
            <div class="max-w-3xl mx-auto w-full px-4 sm:px-8 mb-2">
              <div
                role="alert"
                class="rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-800 text-xs px-4 py-2.5 flex items-center justify-between gap-3"
              >
                <span class="min-w-0">{{ error() }}</span>
                <div class="flex items-center gap-2 shrink-0">
                  @if (lastPrompt() && !loading()) {
                    <button
                      type="button"
                      (click)="retryLastPrompt()"
                      class="px-2.5 py-1 rounded-full bg-rose-700 hover:bg-rose-800 text-white font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 transition cursor-pointer"
                    >
                      Retry
                    </button>
                  }
                  <button
                    type="button"
                    (click)="error.set(null)"
                    class="text-rose-700 hover:text-rose-950 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 rounded px-1.5 py-1 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          }

          <!-- Bottom Composer -->
          <div class="px-4 sm:px-8 pb-4 pt-2 bg-gradient-to-t from-white via-white to-transparent shrink-0">
            <div class="max-w-3xl mx-auto">
              <bm-zaakiy-composer
                [(draft)]="draft"
                [isLoading]="loading()"
                [voiceMode]="voiceMode()"
                [voiceRecording]="voiceRecording()"
                [voiceBusy]="voiceBusy()"
                [voiceStatus]="voiceStatus()"
                (onSend)="send()"
                (onStop)="stopStreaming()"
                (onToggleVoiceMode)="toggleVoiceMode()"
                (onToggleRecording)="toggleVoiceRecording()"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [],
})
export class ZaakiyComponent implements OnInit, OnDestroy {
  private zaakiy = inject(ZaakiyApiService);
  private auth = inject(AuthService);
  private branchContext = inject(BranchContextService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmService = inject(BmConfirmService);
  private toast = inject(BmToastService);

  private stream?: Subscription;
  private branchSubscription: Subscription;
  private queryParamsSubscription?: Subscription;
  private scrollRafId: number | null = null;
  private localSeq = 0;
  private voiceRecorder: MediaRecorder | null = null;
  private voiceChunks: BlobPart[] = [];
  private voiceStream: MediaStream | null = null;
  private voiceAudioContext: AudioContext | null = null;
  private voiceAnalyser: AnalyserNode | null = null;
  private voiceAudioSource: MediaStreamAudioSourceNode | null = null;
  private voiceSilenceTimer: ReturnType<typeof setInterval> | null = null;
  private voiceSpeechDetected = false;
  private voiceLastSoundAt = 0;
  private voiceRecordTimeout: ReturnType<typeof setTimeout> | null = null;
  private waitingAudio: HTMLAudioElement | null = null;
  private waitingClipCache = new Map<string, { audio: string; mimeType: string }>();
  private waitingAudioUrl: string | null = null;
  private waitingAudioRequest = 0;
  private spokenAudio: HTMLAudioElement | null = null;
  private spokenAudioUrl: string | null = null;
  private voiceRestartTimeout: ReturnType<typeof setTimeout> | null = null;
  private voiceSession = 0;

  conversationContext = signal<ZaakiyConversationContext | null>(null);
  activeThreadId = signal<string | null>(null);
  threads = signal<ZaakiyThreadSummary[]>([]);
  threadsLoading = signal(false);
  historyOpen = signal(false);
  proposalStates = signal<Record<string, ZaakiyProposalUiState>>({});
  isNearBottom = signal(true);
  liveStatus = signal('');
  lastPrompt = signal<string | null>(null);

  draft = '';
  loading = signal(false);
  voiceMode = signal(false);
  voiceRecording = signal(false);
  voiceBusy = signal(false);
  voiceStatus = signal('');
  private voiceLanguage = signal<'en-IN' | 'ml-IN' | 'ar-XA'>('en-IN');
  error = signal<string | null>(null);
  messages = signal<ZaakiyMessageModel[]>([]);

  readonly activeBranch = this.branchContext.activeBranch;
  readonly canProposeActions = computed(
    () =>
      this.auth.hasPermission('maintenance.manage') ||
      this.auth.hasPermission('customers.manage') ||
      this.auth.hasPermission('accounts.post') ||
      this.auth.hasPermission('agreements.manage'),
  );

  @ViewChild('scrollContainer') private scrollContainer?: ElementRef<HTMLElement>;

  constructor() {
    this.branchSubscription = this.branchContext.branchChanged$.subscribe(() => {
      this.resetChat();
      void this.refreshThreads();
    });
  }

  ngOnInit(): void {
    void this.refreshThreads();
    this.queryParamsSubscription = this.route.queryParams.subscribe((params) => {
      const initialQuery = params['q'];
      if (initialQuery && typeof initialQuery === 'string' && initialQuery.trim()) {
        const prompt = initialQuery.trim();
        void this.router.navigate([], {
          queryParams: { q: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
        this.ask(prompt);
      }
    });
  }

  toggleHistory(): void {
    const next = !this.historyOpen();
    this.historyOpen.set(next);
    if (next) {
      void this.refreshThreads();
    }
  }

  onScroll(): void {
    const el = this.scrollContainer?.nativeElement;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    this.isNearBottom.set(distanceFromBottom <= 80);
  }

  jumpToLatest(): void {
    this.isNearBottom.set(true);
    this.scheduleScrollToBottom(true);
  }

  async refreshThreads(): Promise<void> {
    if (!this.branchContext.activeBranchId()) {
      this.threads.set([]);
      return;
    }
    this.threadsLoading.set(true);
    try {
      this.threads.set(await this.zaakiy.listThreads());
    } catch (err) {
      this.toast.error((err as Error).message || 'Unable to load conversation history.');
    } finally {
      this.threadsLoading.set(false);
    }
  }

  async selectThread(uuid: string): Promise<void> {
    if (this.loading()) return;
    this.error.set(null);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      this.historyOpen.set(false);
    }
    try {
      const detail = await this.zaakiy.getThread(uuid);
      this.activeThreadId.set(detail.uuid);
      this.proposalStates.set({});
      this.lastPrompt.set(null);
      this.messages.set(
        detail.messages.map((msg) => ({
          id: msg.id,
          localId: this.nextLocalId(),
          role: msg.role,
          text: msg.text,
          voiceText: msg.voice_text ?? null,
          blocks: msg.blocks,
          actions: msg.actions,
          feedback: msg.feedback ?? null,
        })),
      );
      this.isNearBottom.set(true);
      this.scheduleScrollToBottom(true);
    } catch (err) {
      this.error.set((err as Error).message || 'Unable to load conversation.');
    }
  }

  async deleteThread(uuid: string): Promise<void> {
    const confirmed = await this.confirmService.confirm({
      title: 'Delete conversation',
      message: 'This conversation will be permanently removed from your history.',
      confirmLabel: 'Delete',
      isDanger: true,
    });
    if (!confirmed) return;

    try {
      await this.zaakiy.deleteThread(uuid);
      this.threads.update((items) => items.filter((item) => item.uuid !== uuid));
      if (this.activeThreadId() === uuid) {
        this.resetChat();
      }
      this.toast.success('Conversation deleted');
    } catch (err) {
      this.error.set((err as Error).message || 'Unable to delete conversation.');
    }
  }

  ask(prompt: string): void {
    this.draft = prompt;
    this.send();
  }

  send(responseLanguage?: 'en-IN' | 'ml-IN' | 'ar-XA'): void {
    const message = this.draft.trim();
    if (!message || this.loading()) return;

    const history = this.messages().map(({ role, text }): ZaakiyHistoryItem => ({ role, text }));
    this.draft = '';
    this.lastPrompt.set(message);

    this.messages.update((items) => [
      ...items,
      { localId: this.nextLocalId(), role: 'user', text: message, blocks: [] },
      {
        localId: this.nextLocalId(),
        role: 'model',
        text: '',
        blocks: [],
        actions: [],
        statusLabel: 'Analyzing branch data...',
      },
    ]);

    this.startStream(message, history, responseLanguage);
  }

  async toggleVoiceMode(): Promise<void> {
    if (this.voiceMode()) {
      this.voiceMode.set(false);
      this.voiceSession++;
      this.voiceRecorder?.state === 'recording' && this.voiceRecorder.stop();
      this.stopSilenceDetection(true);
      this.stopVoiceAudio();
      this.voiceBusy.set(false);
      this.voiceStatus.set('');
      return;
    }

    this.error.set(null);
    this.voiceMode.set(true);
    this.voiceSession++;
    if (typeof AudioContext !== 'undefined') {
      this.voiceAudioContext = new AudioContext();
      void this.voiceAudioContext.resume().catch(() => undefined);
    }
    await this.startVoiceRecording();
  }

  async toggleVoiceRecording(): Promise<void> {
    if (this.voiceRecording()) {
      this.voiceRecorder?.stop();
      return;
    }
    await this.startVoiceRecording();
  }

  private async startVoiceRecording(): Promise<void> {
    if (!this.voiceMode() || this.loading() || this.voiceBusy() || this.voiceRecording()) return;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('Voice mode is not supported by this browser.');
      }
      if (this.voiceAudioContext?.state === 'suspended') {
        await this.voiceAudioContext.resume().catch(() => undefined);
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!this.voiceMode()) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.voiceStream = stream;
      if (this.voiceAudioContext) {
        this.voiceAnalyser = this.voiceAudioContext.createAnalyser();
        this.voiceAnalyser.fftSize = 2048;
        this.voiceAudioSource = this.voiceAudioContext.createMediaStreamSource(stream);
        this.voiceAudioSource.connect(this.voiceAnalyser);
        this.startSilenceDetection();
      }
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
        .find((type) => MediaRecorder.isTypeSupported(type));
      this.voiceRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      this.voiceChunks = [];
      this.voiceRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) this.voiceChunks.push(event.data);
      };
      this.voiceRecorder.onstop = () => {
        if (this.voiceRecordTimeout) clearTimeout(this.voiceRecordTimeout);
        this.voiceRecordTimeout = null;
        this.stopSilenceDetection();
        const blob = new Blob(this.voiceChunks, { type: this.voiceRecorder?.mimeType || mimeType || 'audio/webm' });
        this.voiceStream?.getTracks().forEach((track) => track.stop());
        this.voiceStream = null;
        this.voiceRecorder = null;
        this.voiceRecording.set(false);
        if (this.voiceMode() && blob.size > 1000) void this.processVoiceInput(blob);
        else this.voiceStatus.set(this.voiceMode() ? 'No speech captured. Tap Mic to try again.' : '');
      };
      this.voiceRecorder.start(250);
      this.voiceRecording.set(true);
      this.voiceStatus.set('Listening… pause for one second or tap Stop to finish.');
      this.voiceRecordTimeout = setTimeout(() => this.voiceRecorder?.state === 'recording' && this.voiceRecorder.stop(), 60000);
    } catch (err) {
      this.voiceMode.set(false);
      if (this.voiceRecordTimeout) clearTimeout(this.voiceRecordTimeout);
      this.voiceRecordTimeout = null;
      this.voiceStream?.getTracks().forEach((track) => track.stop());
      this.voiceStream = null;
      this.voiceRecording.set(false);
      this.stopSilenceDetection(true);
      this.voiceError((err as Error).message || 'Microphone access is unavailable.');
    }
  }

  private async processVoiceInput(audio: Blob): Promise<void> {
    const session = this.voiceSession;
    this.voiceBusy.set(true);
    this.voiceStatus.set('Transcribing your voice…');
    try {
      const transcript = await this.zaakiy.transcribeSpeech(audio);
      if (!this.voiceMode() || session !== this.voiceSession) return;
      this.voiceLanguage.set(transcript.language);
      this.voiceStatus.set(this.waitingText(transcript.language));
      this.startWaitingAudio(transcript.language);
      this.voiceBusy.set(false);
      this.draft = transcript.text;
      this.send(transcript.language);
    } catch (err) {
      this.voiceBusy.set(false);
      this.voiceStatus.set((err as Error).message || 'Voice transcription failed.');
      if (this.voiceMode()) this.scheduleVoiceRestart();
    }
  }

  private waitingText(language: 'en-IN' | 'ml-IN' | 'ar-XA'): string {
    return ({
      'en-IN': 'I’m checking that for you. Please wait.',
      'ml-IN': 'ഞാൻ അത് പരിശോധിക്കുകയാണ്. ഒരു നിമിഷം കാത്തിരിക്കൂ.',
      'ar-XA': 'أتحقق من ذلك الآن. يرجى الانتظار لحظة.',
    })[language];
  }

  private startWaitingAudio(language: 'en-IN' | 'ml-IN' | 'ar-XA'): void {
    this.stopVoiceAudio();
    const requestId = this.waitingAudioRequest;
    void (async () => {
      let clip = this.waitingClipCache.get(language);
      if (!clip) {
        try {
          const generated = await this.zaakiy.synthesizeSpeech({ text: this.waitingText(language) });
          if (requestId !== this.waitingAudioRequest || !this.voiceMode()) return;
          clip = { audio: generated.audio, mimeType: generated.mime_type };
          this.waitingClipCache.set(language, clip);
        } catch {
          return;
        }
      }
      if (!clip) return;
      if (requestId !== this.waitingAudioRequest || !this.voiceMode()) return;
      const bytes = Uint8Array.from(atob(clip.audio), (char) => char.charCodeAt(0));
      this.waitingAudioUrl = URL.createObjectURL(new Blob([bytes], { type: clip.mimeType || 'audio/wav' }));
      this.waitingAudio = new Audio(this.waitingAudioUrl);
      this.waitingAudio.loop = true;
      void this.waitingAudio.play().catch(() => undefined);
    })();
  }

  private startSilenceDetection(): void {
    if (!this.voiceAnalyser) return;
    const samples = new Float32Array(this.voiceAnalyser.fftSize);
    this.voiceSpeechDetected = false;
    this.voiceLastSoundAt = 0;
    this.voiceSilenceTimer = setInterval(() => {
      const analyser = this.voiceAnalyser;
      if (!analyser || this.voiceRecorder?.state !== 'recording') return;
      analyser.getFloatTimeDomainData(samples);
      const rms = Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
      const now = performance.now();
      if (rms >= 0.015) {
        this.voiceSpeechDetected = true;
        this.voiceLastSoundAt = now;
      } else if (this.voiceSpeechDetected && now - this.voiceLastSoundAt >= 1000) {
        this.voiceRecorder.stop();
      }
    }, 100);
  }

  private stopSilenceDetection(closeContext = false): void {
    if (this.voiceSilenceTimer) clearInterval(this.voiceSilenceTimer);
    this.voiceSilenceTimer = null;
    this.voiceAudioSource?.disconnect();
    this.voiceAudioSource = null;
    this.voiceAnalyser = null;
    if (closeContext && this.voiceAudioContext) {
      void this.voiceAudioContext.close();
      this.voiceAudioContext = null;
    }
  }

  private async speakVoiceAnswer(text: string): Promise<void> {
    if (!this.voiceMode()) return;
    const session = this.voiceSession;
    this.voiceBusy.set(true);
    this.voiceStatus.set('Preparing spoken response…');
    try {
      const result = await this.zaakiy.synthesizeSpeech({ text });
      if (!this.voiceMode() || session !== this.voiceSession) return;
      this.stopVoiceAudio();
      const bytes = Uint8Array.from(atob(result.audio), (char) => char.charCodeAt(0));
      this.spokenAudioUrl = URL.createObjectURL(new Blob([bytes], { type: result.mime_type || 'audio/wav' }));
      this.spokenAudio = new Audio(this.spokenAudioUrl);
      this.voiceStatus.set('Zaakiy is speaking…');
      this.spokenAudio.onended = () => {
        this.stopVoiceAudio();
        this.voiceBusy.set(false);
        this.voiceStatus.set('');
        this.scheduleVoiceRestart();
      };
      await this.spokenAudio.play();
    } catch (err) {
      this.voiceBusy.set(false);
      this.stopVoiceAudio();
      this.voiceStatus.set((err as Error).message || 'Unable to play the spoken response.');
      this.scheduleVoiceRestart();
    }
  }

  private scheduleVoiceRestart(): void {
    if (!this.voiceMode()) return;
    if (this.voiceRestartTimeout) clearTimeout(this.voiceRestartTimeout);
    this.voiceRestartTimeout = setTimeout(() => void this.startVoiceRecording(), 500);
  }

  private stopVoiceAudio(): void {
    this.waitingAudioRequest++;
    this.waitingAudio?.pause();
    this.waitingAudio = null;
    if (this.waitingAudioUrl) URL.revokeObjectURL(this.waitingAudioUrl);
    this.waitingAudioUrl = null;
    this.spokenAudio?.pause();
    this.spokenAudio = null;
    if (this.spokenAudioUrl) URL.revokeObjectURL(this.spokenAudioUrl);
    this.spokenAudioUrl = null;
  }

  private voiceError(message: string): void {
    this.error.set(message);
    this.voiceStatus.set('');
  }

  retryLastPrompt(): void {
    const prompt = this.lastPrompt();
    if (!prompt || this.loading()) return;

    const current = this.messages();
    const withoutTrailingAssistant =
      current.length > 0 && current[current.length - 1].role === 'model'
        ? current.slice(0, -1)
        : current;

    // Exclude the trailing user message (which matches the prompt being retried) from history
    const historySource =
      withoutTrailingAssistant.length > 0 &&
      withoutTrailingAssistant[withoutTrailingAssistant.length - 1].role === 'user'
        ? withoutTrailingAssistant.slice(0, -1)
        : withoutTrailingAssistant;

    const history = historySource.map(({ role, text }): ZaakiyHistoryItem => ({ role, text }));

    this.messages.set([
      ...withoutTrailingAssistant,
      {
        localId: this.nextLocalId(),
        role: 'model',
        text: '',
        blocks: [],
        actions: [],
        statusLabel: 'Analyzing branch data...',
      },
    ]);

    this.startStream(prompt, history);
  }

  async confirmProposal(event: { proposalId: string; overrides: Record<string, unknown> }): Promise<void> {
    this.proposalStates.update((states) => ({
      ...states,
      [event.proposalId]: { ...states[event.proposalId], submitting: true, error: null },
    }));
    try {
      const result = await this.zaakiy.confirmAction(event.proposalId, event.overrides);
      this.proposalStates.update((states) => ({
        ...states,
        [event.proposalId]: {
          submitting: false,
          error: null,
          status: 'executed',
          result_label: result.label,
          result_route: result.route,
        },
      }));
    } catch (err) {
      this.proposalStates.update((states) => ({
        ...states,
        [event.proposalId]: {
          ...states[event.proposalId],
          submitting: false,
          error: (err as Error).message || 'Unable to execute this proposal.',
        },
      }));
    }
  }

  async rejectProposal(proposalId: string): Promise<void> {
    this.proposalStates.update((states) => ({
      ...states,
      [proposalId]: { ...states[proposalId], submitting: true, error: null },
    }));
    try {
      await this.zaakiy.rejectAction(proposalId);
      this.proposalStates.update((states) => ({
        ...states,
        [proposalId]: { submitting: false, error: null, status: 'rejected' },
      }));
    } catch (err) {
      this.proposalStates.update((states) => ({
        ...states,
        [proposalId]: {
          ...states[proposalId],
          submitting: false,
          error: (err as Error).message || 'Unable to reject this proposal.',
        },
      }));
    }
  }

  async submitFeedback(event: { messageId: number; feedback: ZaakiyFeedback }): Promise<void> {
    try {
      const saved = await this.zaakiy.submitFeedback(event.messageId, event.feedback);
      this.messages.update((items) =>
        items.map((item) => (item.id === saved.id ? { ...item, feedback: saved.feedback } : item)),
      );
    } catch (err) {
      this.error.set((err as Error).message || 'Unable to submit feedback.');
    }
  }

  stopStreaming(): void {
    if (this.stream) {
      this.stream.unsubscribe();
      this.stream = undefined;
    }
    if (this.loading()) {
      this.loading.set(false);
      this.liveStatus.set('Zaakiy stopped responding.');
      this.cleanupOrFinalizeLastAssistant();
    }
  }

  resetChat(): void {
    if (this.voiceMode()) void this.toggleVoiceMode();
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      this.historyOpen.set(false);
    }
    this.stopStreaming();
    this.activeThreadId.set(null);
    this.messages.set([]);
    this.proposalStates.set({});
    this.error.set(null);
    this.lastPrompt.set(null);
    this.draft = '';
    this.conversationContext.set(null);
    this.isNearBottom.set(true);
  }

  navigate(url: string): void {
    this.router.navigateByUrl(url);
  }

  ngOnDestroy(): void {
    this.voiceMode.set(false);
    this.voiceSession++;
    this.voiceRecorder?.state === 'recording' && this.voiceRecorder.stop();
    this.voiceStream?.getTracks().forEach((track) => track.stop());
    this.stopSilenceDetection(true);
    this.stopVoiceAudio();
    if (this.voiceRestartTimeout) clearTimeout(this.voiceRestartTimeout);
    if (this.voiceRecordTimeout) clearTimeout(this.voiceRecordTimeout);
    this.stopStreaming();
    this.branchSubscription.unsubscribe();
    this.queryParamsSubscription?.unsubscribe();
    if (this.scrollRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.scrollRafId);
      this.scrollRafId = null;
    }
  }

  private startStream(message: string, history: ZaakiyHistoryItem[], responseLanguage?: 'en-IN' | 'ml-IN' | 'ar-XA'): void {
    this.error.set(null);
    this.loading.set(true);
    this.liveStatus.set('Zaakiy is generating a response.');
    this.isNearBottom.set(true);
    this.scheduleScrollToBottom(true);

    this.stream?.unsubscribe();
    this.stream = this.zaakiy
      .stream(message, history, this.conversationContext(), this.activeThreadId(), responseLanguage)
      .subscribe({
        next: (event) => {
          if (event.type === 'status' && event.label) {
            this.messages.update((items) =>
              items.map((item, index) =>
                index === items.length - 1 ? { ...item, statusLabel: event.label } : item,
              ),
            );
          }
          if (event.type === 'done') {
            this.conversationContext.set(event.context ?? null);
            if (event.threadId) {
              this.activeThreadId.set(event.threadId);
            }
            this.messages.update((items) =>
              items.map((item, index) =>
                index === items.length - 1
                  ? {
                      ...item,
                      statusLabel: undefined,
                      ...(event.messageId ? { id: event.messageId } : {}),
                    }
                  : item,
              ),
            );
            void this.refreshThreads();
          }
          if (event.type === 'navigation') {
            const incoming: ZaakiyNavigationAction[] = event.items?.length
              ? event.items
              : event.label && event.url
                ? [{ label: event.label, url: event.url, ...(event.query ? { query: event.query } : {}) }]
                : [];
            if (incoming.length > 0) {
              const actionKey = (a: ZaakiyNavigationAction) => `${a.url}|${JSON.stringify(a.query ?? {})}`;
              this.messages.update((items) =>
                items.map((item, index) => {
                  if (index !== items.length - 1) return item;
                  const existing = item.actions ?? [];
                  const merged = [...existing];
                  for (const action of incoming) {
                    if (!merged.some((a) => actionKey(a) === actionKey(action))) {
                      merged.push(action);
                    }
                  }
                  return { ...item, actions: merged };
                }),
              );
            }
          }
          if (event.type === 'token' && event.text) {
            this.messages.update((items) =>
              items.map((item, index) =>
                index === items.length - 1
                  ? { ...item, text: item.text + event.text, statusLabel: undefined }
                  : item,
              ),
            );
            this.scheduleScrollToBottom();
          }
          if (event.voiceText !== undefined) {
            this.messages.update((items) =>
              items.map((item, index) => index === items.length - 1 ? { ...item, voiceText: event.voiceText } : item),
            );
          }
          if (event.block) {
            this.messages.update((items) =>
              items.map((item, index) =>
                index === items.length - 1 ? { ...item, blocks: [...item.blocks, event.block!] } : item,
              ),
            );
            this.scheduleScrollToBottom();
          }
        },
        error: (err: Error) => {
          this.loading.set(false);
          this.error.set(err.message || 'Zaakiy is temporarily unavailable.');
          this.liveStatus.set('Zaakiy encountered an error.');
          this.cleanupOrFinalizeLastAssistant();
        },
        complete: () => {
          this.loading.set(false);
          this.liveStatus.set('Zaakiy finished responding.');
          this.scheduleScrollToBottom();
          if (this.voiceMode()) {
            const lastAssistant = this.messages().at(-1);
            if (lastAssistant?.role === 'model') void this.speakVoiceAnswer(lastAssistant.voiceText || lastAssistant.text);
            else this.scheduleVoiceRestart();
          }
        },
      });
  }

  private cleanupOrFinalizeLastAssistant(): void {
    this.messages.update((items) => {
      if (items.length === 0) return items;
      const last = items[items.length - 1];
      if (last.role !== 'model') return items;
      const isEmpty =
        !last.text.trim() && last.blocks.length === 0 && (!last.actions || last.actions.length === 0);
      if (isEmpty) {
        return items.slice(0, -1);
      }
      return items.map((item, index) =>
        index === items.length - 1 ? { ...item, statusLabel: undefined } : item,
      );
    });
  }

  private nextLocalId(): string {
    return `zaakiy-msg-${++this.localSeq}`;
  }

  private scheduleScrollToBottom(force = false): void {
    if (!force && !this.isNearBottom()) return;
    if (this.scrollRafId !== null) return;
    const run = () => {
      this.scrollRafId = null;
      const el = this.scrollContainer?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    };
    if (typeof requestAnimationFrame === 'function') {
      this.scrollRafId = requestAnimationFrame(run);
    } else {
      run();
    }
  }
}
