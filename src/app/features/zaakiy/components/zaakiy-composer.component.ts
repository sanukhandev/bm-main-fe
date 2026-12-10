import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'bm-zaakiy-composer',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form (ngSubmit)="submit()" class="space-y-2">
      <!-- Live Voice Mode Dock -->
      @if (voiceMode) {
        <div
          role="region"
          aria-label="Zaakiy Voice Mode"
          class="bm-voice-dock rounded-2xl bg-[#0F172A] text-white border px-3.5 py-3 sm:px-4 shadow-lg transition-all duration-200"
          [ngClass]="{
            'border-rose-500/60 shadow-rose-950/20': voicePhase === 'listening',
            'border-emerald-500/60 shadow-emerald-950/25': voicePhase === 'speaking',
            'border-slate-700/80': voicePhase !== 'listening' && voicePhase !== 'speaking'
          }"
        >
          <div class="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
            <!-- Left: Live Visualizer + Phase Status -->
            <div class="flex items-center gap-3 min-w-0 flex-1">
              <div
                class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                [ngClass]="{
                  'bg-rose-500/15 border-rose-500/40': voicePhase === 'listening',
                  'bg-emerald-500/15 border-emerald-500/40': voicePhase === 'speaking' || voicePhase === 'transcribing' || voicePhase === 'thinking',
                  'bg-slate-800 border-slate-700': voicePhase === 'idle'
                }"
                aria-hidden="true"
              >
                @if (voicePhase === 'listening') {
                  <div class="flex items-center gap-0.5 h-5">
                    @for (mult of eqMultipliers; track $index) {
                      <span
                        class="w-1 rounded-full bg-rose-400 transition-[height] duration-75"
                        [style.height.px]="barHeight(mult)"
                      ></span>
                    }
                  </div>
                } @else if (voicePhase === 'speaking') {
                  <div class="flex items-center gap-0.5 h-5">
                    <span class="bm-voice-bar w-1 rounded-full bg-emerald-400" style="animation-delay: 0ms"></span>
                    <span class="bm-voice-bar w-1 rounded-full bg-emerald-300" style="animation-delay: 140ms"></span>
                    <span class="bm-voice-bar w-1 rounded-full bg-emerald-400" style="animation-delay: 280ms"></span>
                    <span class="bm-voice-bar w-1 rounded-full bg-emerald-300" style="animation-delay: 420ms"></span>
                  </div>
                } @else if (voicePhase === 'transcribing' || voicePhase === 'thinking') {
                  <svg class="h-4 w-4 animate-spin text-emerald-400" viewBox="0 0 24 24" fill="none">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3"></circle>
                    <path class="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"></path>
                  </svg>
                } @else {
                  <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19 10v2a7 7 0 01-14 0v-2M12 19v4M8 23h8" />
                  </svg>
                }
              </div>

              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="inline-flex items-center gap-1.5 text-xs font-semibold tracking-tight text-white">
                    <span
                      class="w-1.5 h-1.5 rounded-full shrink-0"
                      [ngClass]="{
                        'bg-rose-400 animate-pulse': voicePhase === 'listening',
                        'bg-emerald-400 animate-pulse': voicePhase === 'speaking' || voicePhase === 'transcribing' || voicePhase === 'thinking',
                        'bg-slate-400': voicePhase === 'idle'
                      }"
                    ></span>
                    {{ phaseTitle() }}
                  </span>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-slate-800 text-emerald-300 border border-slate-700/80">
                    {{ voiceLanguage }}
                  </span>
                </div>
                <p class="text-[11px] text-slate-300 truncate mt-0.5" aria-live="polite">
                  {{ voiceStatus || defaultPhaseHint() }}
                </p>
              </div>
            </div>

            <!-- Right: Contextual Voice Controls -->
            <div class="flex items-center gap-1.5 shrink-0 ml-auto">
              @if (voiceRecording) {
                <button
                  type="button"
                  (click)="onToggleRecording.emit()"
                  aria-label="Finish voice input"
                  class="min-h-9 px-3 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 transition cursor-pointer"
                >
                  <span class="w-2.5 h-2.5 rounded-[2px] bg-white shrink-0" aria-hidden="true"></span>
                  <span>Done</span>
                </button>
              } @else if (voicePhase === 'speaking') {
                <button
                  type="button"
                  (click)="onInterruptVoice.emit()"
                  aria-label="Interrupt Zaakiy and speak"
                  class="min-h-9 px-3 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 transition cursor-pointer"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19 10v2a7 7 0 01-14 0v-2" />
                  </svg>
                  <span>Interrupt</span>
                </button>
              } @else {
                <button
                  type="button"
                  (click)="onToggleRecording.emit()"
                  [disabled]="isLoading || voiceBusy"
                  aria-label="Start voice input"
                  class="min-h-9 px-3 rounded-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19 10v2a7 7 0 01-14 0v-2" />
                  </svg>
                  <span>Speak</span>
                </button>
              }

              <button
                type="button"
                (click)="onToggleVoiceMode.emit()"
                aria-label="Exit voice mode"
                title="Exit voice mode"
                class="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 transition cursor-pointer"
              >
                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Soft Pill Input -->
      <div
        class="flex items-end gap-2 rounded-[28px] bg-slate-100/85 hover:bg-slate-100 focus-within:bg-white border border-slate-200/70 focus-within:border-emerald-600/60 focus-within:shadow-md px-3.5 py-2 transition-all duration-200"
      >
        <textarea
          #inputArea
          [ngModel]="draft"
          (ngModelChange)="draftChange.emit($event)"
          (input)="autoResize()"
          name="message"
          rows="1"
          (keydown.enter)="onEnter($event)"
          [placeholder]="voiceMode ? 'Voice mode active — or type a message…' : 'Ask Zaakiy'"
          aria-label="Ask Zaakiy"
          class="flex-1 min-w-0 resize-none border-0 bg-transparent px-2 py-2 text-base sm:text-[15px] text-slate-800 placeholder-slate-500 focus:outline-none max-h-36 min-h-[40px] leading-snug select-text"
        ></textarea>

        <div class="flex items-center gap-1.5 shrink-0 pb-0.5">
          @if (!voiceMode) {
            <button
              type="button"
              (click)="onToggleVoiceMode.emit()"
              [attr.aria-pressed]="false"
              aria-label="Enable voice mode"
              title="Start live voice conversation"
              class="min-w-10 min-h-10 sm:px-3.5 rounded-full inline-flex items-center justify-center gap-1.5 text-slate-700 bg-white/80 hover:bg-emerald-50 hover:text-emerald-800 border border-slate-200/90 hover:border-emerald-300 shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 transition cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-emerald-700 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M19 10v2a7 7 0 01-14 0v-2M12 19v4M8 23h8" />
              </svg>
              <span class="hidden sm:inline text-xs font-semibold">Voice</span>
            </button>
          }
          @if (isLoading) {
            <button
              type="button"
              (click)="onStop.emit()"
              aria-label="Stop generating"
              title="Stop generating"
              class="min-w-10 min-h-10 rounded-full bg-slate-900 hover:bg-slate-700 text-white flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 transition cursor-pointer"
            >
              <span class="w-3 h-3 rounded-[2px] bg-white"></span>
            </button>
          } @else {
            <button
              type="submit"
              [disabled]="!draft.trim()"
              aria-label="Send message to Zaakiy"
              class="min-w-10 min-h-10 rounded-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 transition cursor-pointer"
              [ngClass]="{
                'bg-slate-900 hover:bg-emerald-700 text-white shadow-xs': draft.trim(),
                'bg-transparent text-slate-500 cursor-not-allowed opacity-60': !draft.trim()
              }"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2.25"
                aria-hidden="true"
              >
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 19V5m0 0l-6 6m6-6l6 6" />
              </svg>
            </button>
          }
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 px-2 text-[11px] select-text">
        <span class="text-slate-500">Enter to send · Shift+Enter for new line</span>
        <span class="text-slate-600">
          Zaakiy uses verified branch ERP data. Proposed actions always require your confirmation.
        </span>
      </div>
    </form>
  `,
  styles: [
    `
      .bm-voice-dock {
        animation: bmVoiceDockIn 180ms cubic-bezier(0.16, 1, 0.3, 1) both;
      }

      @keyframes bmVoiceDockIn {
        from {
          opacity: 0;
          transform: translateY(6px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      .bm-voice-bar {
        height: 6px;
        animation: bmVoiceWave 900ms ease-in-out infinite;
      }

      @keyframes bmVoiceWave {
        0%,
        100% {
          height: 5px;
        }
        50% {
          height: 18px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .bm-voice-dock,
        .bm-voice-bar {
          animation: none;
        }
        .bm-voice-bar {
          height: 12px;
        }
      }
    `,
  ],
})
export class ZaakiyComposerComponent implements OnChanges {
  readonly eqMultipliers = [0.55, 0.9, 1.15, 0.85, 0.5] as const;

  @Input() draft = '';
  @Output() draftChange = new EventEmitter<string>();
  @Input() isLoading = false;
  @Input() voiceMode = false;
  @Input() voiceRecording = false;
  @Input() voiceBusy = false;
  @Input() voicePhase: 'idle' | 'listening' | 'transcribing' | 'thinking' | 'speaking' = 'idle';
  @Input() voiceLevel = 0;
  @Input() voiceLanguage = 'English';
  @Input() voiceStatus = '';
  @Output() onSend = new EventEmitter<void>();
  @Output() onStop = new EventEmitter<void>();
  @Output() onToggleVoiceMode = new EventEmitter<void>();
  @Output() onToggleRecording = new EventEmitter<void>();
  @Output() onInterruptVoice = new EventEmitter<void>();

  barHeight(multiplier: number): number {
    const level = Math.max(0.08, Math.min(1, this.voiceLevel));
    return Math.round(4 + level * 16 * multiplier);
  }

  phaseTitle(): string {
    switch (this.voicePhase) {
      case 'listening':
        return 'Listening';
      case 'transcribing':
        return 'Transcribing';
      case 'thinking':
        return 'Checking ERP data';
      case 'speaking':
        return 'Zaakiy is speaking';
      default:
        return 'Voice ready';
    }
  }

  defaultPhaseHint(): string {
    switch (this.voicePhase) {
      case 'listening':
        return 'Speak naturally — pause briefly when finished.';
      case 'transcribing':
        return 'Understanding your voice request…';
      case 'thinking':
        return 'Fetching verified branch figures…';
      case 'speaking':
        return 'Tap Interrupt anytime to ask a follow-up.';
      default:
        return 'Tap Speak to start a voice turn.';
    }
  }

  @ViewChild('inputArea') inputRef?: ElementRef<HTMLTextAreaElement>;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isLoading'] && changes['isLoading'].previousValue === true && changes['isLoading'].currentValue === false) {
      queueMicrotask(() => {
        this.inputRef?.nativeElement.focus();
      });
    }
    if (changes['draft'] && !this.draft) {
      this.resetHeight();
    }
  }

  autoResize(): void {
    const el = this.inputRef?.nativeElement;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }

  onEnter(event: Event): void {
    const kb = event as KeyboardEvent;
    if (kb.isComposing || kb.keyCode === 229) return;
    if (!kb.shiftKey) {
      kb.preventDefault();
      this.submit();
    }
  }

  submit(): void {
    if (this.draft.trim() && !this.isLoading) {
      this.onSend.emit();
      this.resetHeight();
    }
  }

  private resetHeight(): void {
    const el = this.inputRef?.nativeElement;
    if (el) {
      el.style.height = 'auto';
    }
  }
}
