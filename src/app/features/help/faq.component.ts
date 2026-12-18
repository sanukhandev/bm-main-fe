import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, map, of, Subject, switchMap } from 'rxjs';
import { HelpGuideApiService, HelpGuidePage, HelpGuideSummary } from '../../core/api/help-guide-api.service';
import { BmPageHeaderComponent } from '../../shared/components/bm-page-header/bm-page-header.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { ZaakiyWorkflowComponent } from '../zaakiy/components/zaakiy-workflow.component';

@Component({
  selector: 'bm-faq',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterLink, BmPageHeaderComponent, BmLoadingStateComponent, ZaakiyWorkflowComponent],
  template: `
    <div class="max-w-[1140px] w-full mx-auto pb-16 font-sans text-[#0F172A]">
      <bm-page-header
        [title]="selectedGuide()?.title || 'Help & User Guide'"
        [subtitle]="selectedGuide()?.summary || 'Step-by-step help for using Baithul Madeena ERP'"
        [breadcrumbs]="[{ label: 'Help' }, { label: selectedGuide()?.title || 'User Guide' }]"
      >
        <a routerLink="/app/zaakiy" class="bm-btn bm-btn-primary text-xs">Ask Zaakiy</a>
        <a routerLink="/app/dashboard" class="bm-btn bm-btn-secondary text-xs">Dashboard</a>
      </bm-page-header>

      <section class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 mb-5 shadow-2xs">
        <label for="guide-search" class="block text-xs font-semibold text-slate-700 mb-2">
          Search the user guide
        </label>
        <input
          id="guide-search"
          class="bm-input w-full"
          type="search"
          [value]="query()"
          (input)="search($event)"
          placeholder="Search properties, agreements, payments, reports..."
          autocomplete="off"
        />
        @if (selectedGuide()) {
          <button
            type="button"
            (click)="showAllGuides()"
            class="mt-3 text-sm font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            ← All guide topics
          </button>
        }
      </section>

      @if (error()) {
        <div role="alert" class="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {{ error() }}
        </div>
      }

      @if (loadingPage()) {
        <bm-loading-state type="detail" />
      } @else if (selectedGuide(); as guide) {
        <article class="bm-card p-5 sm:p-7 space-y-7">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <a [routerLink]="guide.route" class="bm-btn bm-btn-secondary text-xs">Open this area</a>
          </div>

          @for (section of guide.sections; track section.title) {
            <section class="space-y-3">
              <h2 class="text-base font-bold text-slate-900">{{ section.title }}</h2>
              @if (section.content?.length) {
                <div class="space-y-2 text-sm leading-6 text-slate-700">
                  @for (paragraph of section.content; track $index) { <p>{{ paragraph }}</p> }
                </div>
              }
              @if (section.steps?.length) {
                <ol class="space-y-3">
                  @for (step of section.steps; track $index) {
                    <li class="flex gap-3 rounded-xl bg-slate-50 p-3.5">
                      <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">{{ $index + 1 }}</span>
                      <div class="min-w-0">
                        <h3 class="text-sm font-semibold text-slate-900">{{ step.title }}</h3>
                        <p class="mt-1 text-sm leading-6 text-slate-600">{{ step.details }}</p>
                      </div>
                    </li>
                  }
                </ol>
              }
            </section>
          }

          @if (guide.fields?.length) {
            <section class="space-y-3">
              <h2 class="text-base font-bold text-slate-900">Form fields</h2>
              <div class="overflow-x-auto rounded-xl border border-slate-200">
                <table class="w-full min-w-[540px] text-left text-sm">
                  <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                    <tr><th scope="col" class="p-3">Field</th><th scope="col" class="p-3">What it means</th><th scope="col" class="p-3">When required</th></tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    @for (field of guide.fields; track field.label) {
                      <tr class="align-top">
                        <th scope="row" class="p-3 font-semibold text-slate-800">{{ field.label }}</th>
                        <td class="p-3 text-slate-600">{{ field.meaning }}</td>
                        <td class="p-3 text-slate-600">
                          <span class="font-semibold" [class.text-rose-700]="field.requirement === 'required'" [class.text-amber-700]="field.requirement === 'conditional'" [class.text-slate-500]="field.requirement === 'optional'">
                            {{ field.requirement === 'required' ? 'Required' : field.requirement === 'conditional' ? 'Depends on the condition' : 'Optional' }}
                          </span>
                          @if (field.condition) { <span class="block mt-1">{{ field.condition }}</span> }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </section>
          }

          @if (guide.workflow; as workflow) {
            @defer (on viewport) {
              <bm-zaakiy-workflow [title]="workflow.title" [mermaid]="workflow.mermaid" [altText]="workflow.alt_text" />
            } @placeholder {
              <div aria-hidden="true"></div>
            }
          }

          @if (guide.permissions?.length) {
            @defer (on viewport) {
              <section class="rounded-xl border border-blue-200 bg-blue-50 p-4">
                <h2 class="text-sm font-bold text-slate-900">Access and permissions</h2>
                <ul class="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-slate-700">
                  @for (permission of guide.permissions; track $index) { <li>{{ permission }}</li> }
                </ul>
              </section>
            } @placeholder {
              <div aria-hidden="true"></div>
            }
          }

          @if (guide.troubleshooting?.length) {
            @defer (on viewport) {
              <section class="space-y-3">
                <h2 class="text-base font-bold text-slate-900">Common problems</h2>
                @for (item of guide.troubleshooting; track item.problem) {
                  <div class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
                    <h3 class="font-semibold text-amber-950">{{ item.problem }}</h3>
                    <p class="mt-1 leading-6 text-amber-900">{{ item.solution }}</p>
                  </div>
                }
              </section>
            } @placeholder {
              <div aria-hidden="true"></div>
            }
          }

          <div class="border-t border-slate-100 pt-4 text-sm text-slate-600">
            Need help completing this workflow?
            <a routerLink="/app/zaakiy" class="font-semibold text-emerald-700 hover:underline">Ask Zaakiy in English, Arabic, or Malayalam.</a>
          </div>
        </article>
      } @else if (loadingCatalog()) {
        <bm-loading-state type="card" />
      } @else {
        <section class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="User guide topics">
          @for (guide of guides(); track guide.id) {
            <button
              type="button"
              (click)="openGuide(guide)"
              class="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-2xs hover:border-emerald-300 hover:shadow-sm transition cursor-pointer"
            >
              <h2 class="font-bold text-slate-900 group-hover:text-emerald-800">{{ guide.title }}</h2>
              <p class="mt-2 text-sm leading-6 text-slate-600">{{ guide.summary }}</p>
              <span class="mt-4 inline-flex text-xs font-semibold text-emerald-700">Read guide →</span>
            </button>
          } @empty {
            <div class="bm-card p-8 text-center text-sm text-slate-500 sm:col-span-2 lg:col-span-3">
              No guide topics match that search. Try a module name or ask Zaakiy.
            </div>
          }
        </section>
      }
    </div>
  `,
})
export class FaqComponent {
  private readonly api = inject(HelpGuideApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchTerms = new Subject<string>();

  readonly query = signal('');
  readonly guides = signal<HelpGuideSummary[]>([]);
  readonly selectedGuide = signal<HelpGuidePage | null>(null);
  readonly loadingCatalog = signal(true);
  readonly loadingPage = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    this.loadGuides();
    this.searchTerms
      .pipe(
        debounceTime(180),
        distinctUntilChanged(),
        switchMap((query) => this.api.getCatalog(query).pipe(catchError(() => {
          this.error.set('Unable to search the user guide. Please try again.');
          return of({ data: [] });
        }))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ data }) => this.guides.set(data));

    this.route.queryParamMap
      .pipe(
        map((params) => params.get('guide')),
        distinctUntilChanged(),
        switchMap((pageId) => {
          this.error.set(null);
          if (!pageId) {
            this.loadingPage.set(false);
            return of(null);
          }
          this.loadingPage.set(true);
          return this.api.getPage(pageId).pipe(
            map((response) => response.data),
            catchError(() => {
              this.error.set('Unable to load this guide. Please try again.');
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((guide) => {
        this.selectedGuide.set(guide);
        this.loadingPage.set(false);
      });
  }

  search(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.query.set(value);
    this.error.set(null);
    if (value.trim() && this.selectedGuide()) {
      this.showAllGuides();
    }
    this.searchTerms.next(value);
  }

  openGuide(guide: HelpGuideSummary): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { guide: guide.id },
      queryParamsHandling: 'merge',
    });
  }

  showAllGuides(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { guide: null },
      queryParamsHandling: 'merge',
    });
  }

  private loadGuides(): void {
    this.api
      .getCatalog()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ data }) => {
          this.guides.set(data);
          this.loadingCatalog.set(false);
        },
        error: () => {
          this.error.set('Unable to load the user guide. Please try again.');
          this.loadingCatalog.set(false);
        },
      });
  }
}
