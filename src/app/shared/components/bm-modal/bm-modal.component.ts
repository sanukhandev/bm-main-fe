import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  input,
  output,
} from '@angular/core';
import { CommonModule } from '@angular/common';

let nextModalId = 0;

@Component({
  selector: 'bm-modal',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isOpen()) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 bm-modal-backdrop font-sans"
        (click)="onBackdropClick()"
      >
        <div
          class="relative w-full bg-white border border-slate-200/90 shadow-2xl rounded-2xl overflow-hidden bm-modal-content max-h-[90dvh] flex flex-col"
          [ngClass]="sizeClass()"
          role="dialog"
          aria-modal="true"
          [attr.aria-labelledby]="titleId"
          (click)="$event.stopPropagation()"
        >
          <div class="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
            <div class="min-w-0">
              <h2 [id]="titleId" class="text-base font-bold text-slate-900 tracking-tight">
                {{ title() }}
              </h2>
              @if (subtitle()) {
                <p class="mt-0.5 text-xs text-slate-600">{{ subtitle() }}</p>
              }
            </div>

            <button
              type="button"
              (click)="requestClose()"
              [disabled]="busy()"
              aria-label="Close dialog"
              class="min-w-9 min-h-9 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition disabled:opacity-40 disabled:cursor-not-allowed shrink-0 text-lg leading-none"
            >
              ×
            </button>
          </div>

          <div class="px-4 sm:px-6 py-5 overflow-y-auto flex-1">
            @if (error()) {
              <div
                role="alert"
                class="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
              >
                {{ error() }}
              </div>
            }

            <ng-content></ng-content>
          </div>

          <div class="px-4 sm:px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3 shrink-0 empty:hidden">
            <ng-content select="[modal-footer]"></ng-content>
          </div>
        </div>
      </div>
    }
  `,
})
export class BmModalComponent {
  readonly titleId = `bm-modal-title-${++nextModalId}`;

  readonly isOpen = input<boolean>(false);
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly size = input<'sm' | 'md' | 'lg' | 'xl'>('md');
  readonly busy = input<boolean>(false);
  readonly error = input<string | null>(null);

  readonly closed = output<void>();

  readonly sizeClass = computed(() => {
    switch (this.size()) {
      case 'sm':
        return 'max-w-sm';
      case 'lg':
        return 'max-w-2xl';
      case 'xl':
        return 'max-w-4xl';
      default:
        return 'max-w-lg';
    }
  });

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isOpen() && !this.busy()) {
      this.closed.emit();
    }
  }

  onBackdropClick(): void {
    this.requestClose();
  }

  requestClose(): void {
    if (!this.busy()) {
      this.closed.emit();
    }
  }
}
