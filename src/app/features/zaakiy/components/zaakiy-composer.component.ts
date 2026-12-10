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
    <form (ngSubmit)="submit()" class="space-y-1.5">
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
          placeholder="Ask Zaakiy"
          aria-label="Ask Zaakiy"
          class="flex-1 min-w-0 resize-none border-0 bg-transparent px-2 py-2 text-base sm:text-[15px] text-slate-800 placeholder-slate-500 focus:outline-none max-h-36 min-h-[40px] leading-snug select-text"
        ></textarea>

        <div class="flex items-center gap-1.5 shrink-0 pb-0.5">
          <button
            type="button"
            (click)="onToggleVoiceMode.emit()"
            [attr.aria-pressed]="voiceMode"
            [attr.aria-label]="voiceMode ? 'Disable voice mode' : 'Enable voice mode'"
            [title]="voiceMode ? 'Disable voice mode' : 'Enable voice mode'"
            class="min-w-10 min-h-10 px-3 rounded-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 transition cursor-pointer"
            [ngClass]="voiceMode ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:bg-slate-200'"
          >
            <span class="text-[11px] font-semibold">{{ voiceMode ? 'Voice on' : 'Voice mode' }}</span>
          </button>
          @if (voiceMode) {
            <button
              type="button"
              (click)="onToggleRecording.emit()"
              [disabled]="isLoading || voiceBusy"
              [attr.aria-label]="voiceRecording ? 'Finish voice input' : 'Start voice input'"
              [title]="voiceRecording ? 'Finish voice input' : 'Start voice input'"
              class="min-w-10 min-h-10 rounded-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 transition cursor-pointer disabled:opacity-50"
              [ngClass]="voiceRecording ? 'bg-rose-600 text-white animate-pulse' : 'text-slate-700 hover:bg-slate-200'"
            >
              @if (voiceRecording) { Stop } @else { Mic }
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
        <span class="text-slate-500">{{ voiceStatus || 'Enter to send · Shift+Enter for new line' }}</span>
        <span class="text-slate-600">
          Zaakiy uses verified branch ERP data. Proposed actions always require your confirmation.
        </span>
      </div>
    </form>
  `,
  styles: [],
})
export class ZaakiyComposerComponent implements OnChanges {
  @Input() draft = '';
  @Output() draftChange = new EventEmitter<string>();
  @Input() isLoading = false;
  @Input() voiceMode = false;
  @Input() voiceRecording = false;
  @Input() voiceBusy = false;
  @Input() voiceStatus = '';
  @Output() onSend = new EventEmitter<void>();
  @Output() onStop = new EventEmitter<void>();
  @Output() onToggleVoiceMode = new EventEmitter<void>();
  @Output() onToggleRecording = new EventEmitter<void>();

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
