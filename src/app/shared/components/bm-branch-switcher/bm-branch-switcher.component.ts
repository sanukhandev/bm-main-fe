import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { BranchContextService } from '../../../core/branch-context/branch-context.service';
import { Branch } from '../../../core/branch-context/branch.models';

@Component({
  selector: 'bm-branch-switcher',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative inline-block text-left">
      <button
        type="button"
        (click)="toggleOpen()"
        [disabled]="availableBranches().length <= 1"
        [attr.aria-expanded]="isOpen()"
        aria-haspopup="listbox"
        class="inline-flex items-center gap-2 px-3 h-[36px] rounded-[10px] bg-white border border-slate-200 text-xs font-semibold text-slate-900 hover:bg-slate-50 transition-all shadow-2xs"
        [class.cursor-default]="availableBranches().length <= 1"
      >
        <span class="w-2 h-2 rounded-full bg-emerald-600 shrink-0" aria-hidden="true"></span>
        <span class="font-bold text-slate-900">{{ activeBranch()?.code || 'N/A' }}</span>
        <span class="text-slate-300" aria-hidden="true">•</span>
        <span
          class="max-w-[70px] sm:max-w-[110px] xl:max-w-[140px] truncate text-slate-600 font-medium"
          >{{ activeBranch()?.name || 'No Branch' }}</span
        >

        @if (availableBranches().length > 1) {
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-3.5 w-3.5 text-slate-500 ml-0.5 transition-transform"
            [class.rotate-180]="isOpen()"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M19 9l-7 7-7-7"
            />
          </svg>
        }
      </button>

      @if (isOpen() && availableBranches().length > 1) {
        <div
          role="listbox"
          aria-label="Operating branches"
          class="absolute right-0 mt-2 w-60 rounded-xl bg-white border border-slate-200 shadow-lg py-2 z-50 animate-scale-up"
          (click)="$event.stopPropagation()"
        >
          <div
            class="px-4 py-2 border-b border-slate-100 text-[10px] font-bold text-slate-600 uppercase tracking-wider"
          >
            Switch Operating Branch
          </div>

          <div class="max-h-60 overflow-y-auto py-1">
            @for (branch of availableBranches(); track branch.id) {
              <button
                type="button"
                role="option"
                [attr.aria-selected]="branch.id === activeBranch()?.id"
                (click)="selectBranch(branch)"
                class="w-full text-left px-4 py-2 text-xs flex items-center justify-between hover:bg-slate-50 transition-colors"
                [ngClass]="
                  branch.id === activeBranch()?.id
                    ? 'bg-emerald-50 font-semibold text-emerald-900'
                    : 'text-slate-700'
                "
              >
                <div>
                  <span class="font-bold mr-1.5 text-emerald-700">[{{ branch.code }}]</span>
                  <span>{{ branch.name }}</span>
                </div>
                @if (branch.id === activeBranch()?.id) {
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-4 w-4 text-emerald-700"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                }
              </button>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class BmBranchSwitcherComponent {
  private readonly branchContext = inject(BranchContextService);
  private readonly elRef = inject(ElementRef<HTMLElement>);

  readonly activeBranch = this.branchContext.activeBranch;
  readonly availableBranches = this.branchContext.availableBranches;
  readonly isOpen = signal(false);

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.isOpen()) return;
    if (!this.elRef.nativeElement.contains(event.target as Node)) {
      this.isOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isOpen()) {
      this.isOpen.set(false);
    }
  }

  toggleOpen(): void {
    if (this.availableBranches().length > 1) {
      this.isOpen.update((v) => !v);
    }
  }

  selectBranch(branch: Branch): void {
    if (branch.id === this.activeBranch()?.id) {
      this.isOpen.set(false);
      return;
    }

    this.branchContext.setActiveBranch(branch);
    this.isOpen.set(false);
  }
}
