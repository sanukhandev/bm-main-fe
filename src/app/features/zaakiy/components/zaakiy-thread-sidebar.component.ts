import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  HostListener,
  Input,
  Output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ZaakiyThreadSummary } from '../../../core/api/zaakiy-api.service';
import { formatUaeDate } from '../../../shared/utils/uae-formatters';

@Component({
  selector: 'bm-zaakiy-thread-sidebar',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open) {
      <!-- Mobile Backdrop -->
      <div
        class="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
        (click)="onClose.emit()"
        aria-hidden="true"
      ></div>

      <aside
        aria-label="Conversation history"
        class="fixed inset-y-0 left-0 z-50 w-72 lg:static lg:z-auto lg:w-64 border-r border-slate-200/80 bg-slate-50 lg:bg-slate-50/70 flex flex-col shrink-0 shadow-xl lg:shadow-none select-text"
      >
        <div class="p-3 flex items-center gap-2">
          <button
            type="button"
            (click)="onNewChat.emit()"
            class="flex-1 px-3.5 py-2 rounded-full bg-white hover:bg-slate-100 border border-slate-200/90 text-slate-700 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 transition flex items-center gap-2 cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            <span>New chat</span>
          </button>

          <button
            type="button"
            (click)="onClose.emit()"
            aria-label="Close conversation history"
            class="lg:hidden w-9 h-9 rounded-full flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 transition cursor-pointer shrink-0"
          >
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div class="px-4 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
          Recent
        </div>

        <div class="flex-1 overflow-y-auto px-2 pb-3 space-y-1">
          @if (loading) {
            <div class="space-y-2 px-2 py-2" aria-label="Loading conversations">
              @for (item of skeletonRows; track item) {
                <div class="rounded-xl p-2 space-y-1.5">
                  <div class="h-3.5 w-4/5 rounded animate-skeleton"></div>
                  <div class="h-2.5 w-1/3 rounded animate-skeleton"></div>
                </div>
              }
            </div>
          } @else if (threads.length === 0) {
            <div class="px-3 py-4 text-xs text-slate-600">
              No recent chats yet.
            </div>
          } @else {
            @for (thread of threads; track thread.uuid) {
              <div
                class="group flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs transition"
                [ngClass]="{
                  'bg-emerald-50/90 text-emerald-900 font-medium border border-emerald-200/60': activeThreadId === thread.uuid,
                  'hover:bg-slate-200/50 text-slate-700': activeThreadId !== thread.uuid
                }"
              >
                <button
                  type="button"
                  (click)="onSelectThread.emit(thread.uuid)"
                  [attr.aria-current]="activeThreadId === thread.uuid ? 'true' : null"
                  class="flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                  [title]="thread.title"
                >
                  <div class="truncate">{{ thread.title }}</div>
                  @if (thread.last_message_at) {
                    <div class="text-[10px] font-normal text-slate-600 mt-0.5 tabular-nums">
                      {{ formatDate(thread.last_message_at) }}
                    </div>
                  }
                </button>
                <button
                  type="button"
                  (click)="onDeleteThread.emit(thread.uuid); $event.stopPropagation()"
                  [attr.aria-label]="'Delete conversation ' + thread.title"
                  title="Delete conversation"
                  class="opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus:opacity-100 min-w-8 min-h-8 flex items-center justify-center text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 transition cursor-pointer shrink-0"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            }
          }
        </div>
      </aside>
    }
  `,
  styles: [],
})
export class ZaakiyThreadSidebarComponent {
  readonly skeletonRows = [0, 1, 2, 3];

  @Input() open = false;
  @Input() loading = false;
  @Input() threads: ZaakiyThreadSummary[] = [];
  @Input() activeThreadId: string | null = null;

  @Output() onSelectThread = new EventEmitter<string>();
  @Output() onDeleteThread = new EventEmitter<string>();
  @Output() onNewChat = new EventEmitter<void>();
  @Output() onClose = new EventEmitter<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open) {
      this.onClose.emit();
    }
  }

  formatDate(value: string | null): string {
    return formatUaeDate(value);
  }
}
