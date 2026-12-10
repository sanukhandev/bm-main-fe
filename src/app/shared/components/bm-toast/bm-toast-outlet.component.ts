import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BmToastService, BmToastType } from './bm-toast.service';
import { BmConfirmService } from '../bm-confirm-dialog/bm-confirm.service';
import { BmConfirmDialogComponent } from '../bm-confirm-dialog/bm-confirm-dialog.component';

@Component({
  selector: 'bm-toast-outlet',
  standalone: true,
  imports: [CommonModule, BmConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="fixed top-20 right-4 z-[80] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none print:hidden"
      aria-live="polite"
      aria-atomic="false"
    >
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          class="pointer-events-auto rounded-xl border shadow-lg px-4 py-3 flex items-start gap-3 animate-fade-in"
          [ngClass]="cardClass(toast.type)"
          [attr.role]="toast.type === 'error' ? 'alert' : 'status'"
        >
          <span
            class="w-2 h-2 rounded-full mt-1.5 shrink-0"
            [ngClass]="dotClass(toast.type)"
            aria-hidden="true"
          ></span>
          <div class="min-w-0 flex-1">
            <div class="text-xs font-bold leading-snug">{{ toast.title }}</div>
            @if (toast.detail) {
              <div class="text-xs opacity-90 mt-0.5 leading-relaxed">{{ toast.detail }}</div>
            }
          </div>
          <button
            type="button"
            (click)="toastService.dismiss(toast.id)"
            aria-label="Dismiss notification"
            class="shrink-0 -mr-1 -mt-1 min-w-8 min-h-8 rounded-lg inline-flex items-center justify-center text-current/70 hover:text-current hover:bg-black/5 transition cursor-pointer text-base leading-none"
          >
            ×
          </button>
        </div>
      }
    </div>

    <bm-confirm-dialog
      [isOpen]="confirmService.state() !== null"
      [title]="confirmService.state()?.title ?? 'Confirm Action'"
      [message]="confirmService.state()?.message ?? ''"
      [confirmLabel]="confirmService.state()?.confirmLabel ?? 'Confirm'"
      [isDanger]="confirmService.state()?.isDanger ?? false"
      (confirm)="confirmService.resolve(true)"
      (cancel)="confirmService.resolve(false)"
    />
  `,
})
export class BmToastOutletComponent {
  readonly toastService = inject(BmToastService);
  readonly confirmService = inject(BmConfirmService);

  cardClass(type: BmToastType): string {
    switch (type) {
      case 'success':
        return 'bg-emerald-50 border-emerald-200 text-emerald-900';
      case 'error':
        return 'bg-rose-50 border-rose-200 text-rose-900';
      case 'warning':
        return 'bg-amber-50 border-amber-200 text-amber-900';
      default:
        return 'bg-white border-slate-200 text-slate-900';
    }
  }

  dotClass(type: BmToastType): string {
    switch (type) {
      case 'success':
        return 'bg-emerald-600';
      case 'error':
        return 'bg-rose-600';
      case 'warning':
        return 'bg-amber-600';
      default:
        return 'bg-slate-600';
    }
  }
}
