import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

export interface BreadcrumbItem {
  label: string;
  url?: string;
}

@Component({
  selector: 'bm-page-header',
  standalone: true,
  imports: [CommonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <div>
        @if (breadcrumbs && breadcrumbs.length > 0) {
          <nav
            aria-label="Breadcrumb"
            class="mb-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-600 font-semibold uppercase tracking-[0.08em]"
          >
            @for (crumb of breadcrumbs; track crumb.label; let last = $last) {
              @if (crumb.url && !last) {
                <a [routerLink]="crumb.url" class="hover:text-emerald-700 transition">
                  {{ crumb.label }}
                </a>
              } @else {
                <span [class.text-slate-900]="last">{{ crumb.label }}</span>
              }
              @if (!last) {
                <span class="text-slate-300" aria-hidden="true">/</span>
              }
            }
          </nav>
        }
        <h1 class="text-2xl md:text-3xl font-semibold text-[#0F172A] tracking-tight leading-tight">
          {{ title }}
        </h1>
        @if (subtitle) {
          <p class="mt-1 text-xs text-slate-600 font-medium">{{ subtitle }}</p>
        }
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <ng-content></ng-content>
      </div>
    </div>
  `,
})
export class BmPageHeaderComponent {
  @Input({ required: true }) title!: string;
  @Input() subtitle?: string;
  @Input() breadcrumbs?: BreadcrumbItem[];
}
