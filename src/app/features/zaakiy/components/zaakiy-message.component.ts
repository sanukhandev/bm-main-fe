import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnDestroy, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BmMoneyComponent } from '../../../shared/components/bm-money/bm-money.component';
import { ZaakiyOrbComponent } from './zaakiy-orb.component';
import { ZaakiyLiveAudioService } from '../../../core/api/zaakiy-live-audio.service';
import { ZaakiyComparisonCardComponent } from './zaakiy-comparison-card.component';
import { ZaakiyTrendCardComponent } from './zaakiy-trend-card.component';
import { ZaakiyExplanationCardComponent } from './zaakiy-explanation-card.component';
import { ZaakiyAnomalyCardComponent } from './zaakiy-anomaly-card.component';
import { ZaakiyActionProposalCardComponent } from './zaakiy-action-proposal-card.component';
import { ZaakiyWorkflowComponent } from './zaakiy-workflow.component';
import { ZaakiyDisambiguationCardComponent } from './zaakiy-disambiguation-card.component';
import {
  ZaakiyActionProposal,
  ZaakiyFeedback,
  ZaakiyMetricCard,
  ZaakiyNavigationAction,
  ZaakiyStructuredBlock,
  ZaakiyStructuredRecord,
} from '../../../core/api/zaakiy-api.service';

export interface ZaakiyProposalUiState {
  submitting?: boolean;
  error?: string | null;
  status?: 'pending' | 'executed' | 'rejected' | 'expired';
  result_label?: string;
  result_route?: string;
}

export interface ZaakiyMessageModel {
  id?: number;
  localId?: string;
  role: 'user' | 'model';
  text: string;
  voiceText?: string | null;
  blocks: ZaakiyStructuredBlock[];
  actions?: ZaakiyNavigationAction[];
  statusLabel?: string;
  feedback?: ZaakiyFeedback | null;
}

let activeVoiceStopper: (() => void) | null = null;

@Component({
  selector: 'bm-zaakiy-message',
  standalone: true,
  imports: [
    CommonModule,
    BmMoneyComponent,
    ZaakiyOrbComponent,
    ZaakiyComparisonCardComponent,
    ZaakiyTrendCardComponent,
    ZaakiyExplanationCardComponent,
    ZaakiyAnomalyCardComponent,
    ZaakiyActionProposalCardComponent,
    ZaakiyWorkflowComponent,
    ZaakiyDisambiguationCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="flex gap-3.5 transition-all duration-200 select-text"
      [class.justify-end]="message.role === 'user'"
    >
      <!-- Sparkle Avatar for Assistant -->
      @if (message.role === 'model') {
        <div class="mt-1 shrink-0">
          <bm-zaakiy-orb size="sm" [pulse]="isLoading && isLast && !message.text" />
        </div>
      }

      <div
        class="min-w-0 flex flex-col"
        [ngClass]="{
          'max-w-[82%] items-end': message.role === 'user',
          'flex-1 max-w-full': message.role === 'model'
        }"
      >
        <!-- Message Body -->
        @if (message.role === 'user') {
          <div class="bg-slate-100 text-slate-900 rounded-3xl rounded-tr-md px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
            {{ message.text }}
          </div>
        } @else {
          <div class="text-[15px] leading-7 text-slate-800 w-full">
            @if (message.text) {
              <div
                class="zaakiy-formatted-text space-y-2.5"
                [attr.dir]="isArabicText(message.text) ? 'rtl' : 'ltr'"
                [class.zaakiy-arabic]="isArabicText(message.text)"
                [class.zaakiy-malayalam]="isMalayalamText(message.text)"
                [innerHTML]="formattedMarkdown"
              ></div>
            } @else if (isLoading && isLast) {
              <div class="flex items-center gap-2 text-slate-600 py-1">
                <span class="text-sm font-normal animate-pulse">
                  {{ message.statusLabel || 'Thinking...' }}
                </span>
              </div>
            }
          </div>
        }

        <!-- Structured Data Blocks -->
        @if (message.role === 'model' && contentBlocks.length > 0) {
          <div class="mt-3 space-y-3.5 w-full">
            @for (block of contentBlocks; track $index) {
              <!-- Summary Metrics -->
              @if (block.type === 'summary' && block.metrics?.length) {
                <div class="py-3 border-y border-slate-100 space-y-2">
                  <div class="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3">
                    @for (metric of visibleMetrics(block.metrics!, $index); track metric.metric) {
                      <div class="min-w-0">
                        <div class="text-[11px] text-slate-600 font-normal truncate">{{ metric.label }}</div>
                        <div class="text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
                          @if (isCurrencyMetric(metric)) {
                            <bm-money [amount]="metricNumeric(metric.value)!" size="0.9em" />
                          } @else {
                            {{ formatMetricValue(metric) }}
                          }
                        </div>
                      </div>
                    }
                  </div>
                  @if (block.metrics!.length > 6) {
                    <button
                      type="button"
                      (click)="toggleMetrics($index)"
                      class="text-xs font-medium text-slate-600 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded transition cursor-pointer pt-1"
                    >
                      {{ isMetricsExpanded($index) ? 'Show fewer figures' : 'Show all ' + block.metrics!.length + ' verified figures' }}
                    </button>
                  }
                </div>
              }

              <!-- Structured Sections -->
              @if (block.type === 'sections' && block.sections?.length) {
                <div class="space-y-2.5">
                  @for (section of block.sections; track section['title'] || section['heading'] || $index) {
                    <div class="rounded-2xl border border-slate-200/80 bg-white p-3.5 space-y-1.5">
                      @if (section['title'] || section['heading']) {
                        <h4 class="text-xs font-semibold text-slate-900">
                          {{ section['title'] || section['heading'] }}
                        </h4>
                      }
                      @if (section['summary'] || section['body'] || section['description']) {
                        <p class="text-xs text-slate-600 leading-relaxed">
                          {{ section['summary'] || section['body'] || section['description'] }}
                        </p>
                      }
                      @if (sectionItems(section).length > 0) {
                        <ul class="list-disc pl-4 space-y-1 text-xs text-slate-700 pt-1">
                          @for (item of sectionItems(section); track $index) {
                            <li>{{ item }}</li>
                          }
                        </ul>
                      }
                    </div>
                  }
                </div>
              }

              <!-- Verified Records -->
              @if (block.type === 'records' && block.records?.length) {
                <div class="rounded-2xl border border-slate-200/80 bg-white divide-y divide-slate-100 overflow-hidden text-xs">
                  @for (record of block.records; track (record.type || '') + ':' + (record.id || '') + ':' + (record.label || '') + ':' + $index) {
                    <div class="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-slate-50/70 transition">
                      <div class="min-w-0 flex items-center gap-2.5">
                        <span class="font-medium text-slate-900 truncate">{{ record.label || record.type }}</span>
                        @if (record.status) {
                          <span class="text-[11px] text-slate-600 capitalize shrink-0">{{ record.status }}</span>
                        }
                      </div>
                      @if (recordRoute(record)) {
                        <button
                          type="button"
                          (click)="onNavigate.emit(recordRoute(record)!)"
                          [attr.aria-label]="'Open ' + (record.label || record.type || 'record')"
                          class="text-xs font-medium text-emerald-700 hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded cursor-pointer transition shrink-0"
                        >
                          Open →
                        </button>
                      }
                    </div>
                  }
                </div>
              }

              <!-- Dedicated Analytics Cards -->
              @if (block.type === 'comparison' && block.comparisons?.length) {
                @defer (on viewport) {
                  <div class="space-y-2">
                    @for (comparison of block.comparisons; track $index) {
                      <bm-zaakiy-comparison-card [comparison]="comparison" />
                    }
                  </div>
                } @placeholder {
                  <div aria-hidden="true"></div>
                }
              }

              @if (block.type === 'trend' && block.trends?.length) {
                @defer (on viewport) {
                  <div class="space-y-2">
                    @for (trend of block.trends; track $index) {
                      <bm-zaakiy-trend-card [trend]="trend" />
                    }
                  </div>
                } @placeholder {
                  <div aria-hidden="true"></div>
                }
              }

              @if (block.type === 'explanation' && block.explanations?.length) {
                @defer (on viewport) {
                  <div class="space-y-2">
                    @for (exp of block.explanations; track $index) {
                      <bm-zaakiy-explanation-card [explanation]="exp" />
                    }
                  </div>
                } @placeholder {
                  <div aria-hidden="true"></div>
                }
              }

              @if (block.type === 'anomalies' && block.anomalies?.length) {
                @defer (on viewport) {
                  <div class="space-y-2">
                    @for (anomaly of block.anomalies; track $index) {
                      <bm-zaakiy-anomaly-card [anomaly]="anomaly" />
                    }
                  </div>
                } @placeholder {
                  <div aria-hidden="true"></div>
                }
              }

              @if (block.type === 'workflow' && block.workflow) {
                @defer (on viewport) {
                  <bm-zaakiy-workflow
                    [title]="block.workflow.title"
                    [mermaid]="block.workflow.mermaid"
                    [altText]="block.workflow.alt_text"
                  />
                } @placeholder {
                  <div aria-hidden="true"></div>
                }
              }

              <!-- Warnings -->
              @if (block.type === 'warnings' && block.warnings?.length) {
                <div class="space-y-1 text-xs text-slate-600">
                  @for (warn of block.warnings; track $index) {
                    <div class="flex items-start gap-2">
                      <span class="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" aria-hidden="true"></span>
                      <span>{{ warn['message'] || warn['code'] }}</span>
                    </div>
                  }
                </div>
              }

              <!-- Disambiguation Candidates -->
              @if (block.type === 'disambiguation' && block.candidates?.length) {
                <bm-zaakiy-disambiguation-card
                  [query]="block.query"
                  [candidates]="block.candidates!"
                  (onSelectPrompt)="onSelectPrompt.emit($event)"
                />
              }

              <!-- Human-in-the-Loop Action Proposal Card -->
              @if (block.type === 'action_proposal' && block.proposal) {
                <bm-zaakiy-action-proposal-card
                  [proposal]="mergedProposal(block.proposal)"
                  [submitting]="proposalState(block.proposal.proposal_id)?.submitting ?? false"
                  [errorMessage]="proposalState(block.proposal.proposal_id)?.error ?? null"
                  (onConfirm)="onConfirmProposal.emit($event)"
                  (onReject)="onRejectProposal.emit($event)"
                  (onNavigate)="onNavigate.emit($event)"
                />
              }
            }
          </div>
        }

        <!-- Quiet Inline Navigation Links -->
        @if (message.role === 'model' && resolvedActions.length > 0) {
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-3">
            @for (action of resolvedActions; track formatActionUrl(action)) {
              <button
                type="button"
                (click)="onNavigate.emit(formatActionUrl(action))"
                class="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-900 hover:bg-emerald-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 px-2 py-1 -ml-2 rounded-lg transition cursor-pointer"
              >
                <span>{{ action.label }}</span>
                <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>
            }
          </div>
        }

        <!-- Bottom Icon Toolbar (Copy + Thumbs Up/Down) -->
        @if (message.role === 'model' && message.text && !(isLoading && isLast)) {
          <div class="flex items-center gap-1 mt-2 -ml-1.5 text-slate-600">
            <button
              type="button"
              (click)="copyMessageText()"
              [title]="copied() ? 'Copied' : 'Copy response'"
              aria-label="Copy response"
              class="w-10 h-10 rounded-full hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 transition flex items-center justify-center cursor-pointer"
              [class.text-emerald-700]="copied()"
            >
              @if (copied()) {
                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              } @else {
                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              }
            </button>

            @if (message.id) {
              <button
                type="button"
                (click)="onFeedback.emit({ messageId: message.id!, feedback: 'helpful' })"
                [attr.aria-pressed]="message.feedback === 'helpful'"
                title="Good response"
                class="w-10 h-10 rounded-full hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 transition flex items-center justify-center cursor-pointer"
                [ngClass]="{
                  'text-emerald-700 bg-emerald-50': message.feedback === 'helpful',
                  'text-slate-600 hover:text-slate-900': message.feedback !== 'helpful'
                }"
              >
                <span class="sr-only">Helpful</span>
                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M14 9V5a3 3 0 00-3-3l-4 9v11h11.28a2 2 0 002-1.7l1.38-9a2 2 0 00-2-2.3H14zM7 22H4a2 2 0 01-2-2v-7a2 2 0 012-2h3" />
                </svg>
              </button>

              <button
                type="button"
                (click)="onFeedback.emit({ messageId: message.id!, feedback: 'unhelpful' })"
                [attr.aria-pressed]="message.feedback === 'unhelpful'"
                title="Needs work"
                class="w-10 h-10 rounded-full hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 transition flex items-center justify-center cursor-pointer"
                [ngClass]="{
                  'text-rose-700 bg-rose-50': message.feedback === 'unhelpful',
                  'text-slate-600 hover:text-slate-900': message.feedback !== 'unhelpful'
                }"
              >
                <span class="sr-only">Needs work</span>
                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M10 15v4a3 3 0 003 3l4-9V2H5.72a2 2 0 00-2 1.7l-1.38 9a2 2 0 002 2.3H10zM17 2h2.67A2.31 2.31 0 0122 4v7a2.31 2.31 0 01-2.33 2H17" />
                </svg>
              </button>
            }
          </div>
        }

        @if (message.role === 'model' && message.voiceText) {
          <div class="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              (click)="toggleVoice()"
              [attr.aria-pressed]="voiceLoading() || voicePlaying()"
              [attr.aria-label]="
                voiceLoading() || voicePlaying()
                  ? 'Stop spoken response'
                  : 'Listen to response'
              "
              class="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 cursor-pointer"
              [ngClass]="
                voiceLoading() || voicePlaying()
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800'
              "
            >
              @if (voiceLoading()) {
                <svg class="h-3.5 w-3.5 animate-spin text-emerald-700" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3"></circle>
                  <path class="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"></path>
                </svg>
                <span>Speaking…</span>
              } @else if (voicePlaying()) {
                <span class="w-2.5 h-2.5 rounded-[2px] bg-emerald-700 shrink-0" aria-hidden="true"></span>
                <span>Stop</span>
              } @else {
                <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M11 5L6 9H3v6h3l5 4V5zM15.54 8.46a5 5 0 010 7.07M19.07 4.93a10 10 0 010 14.14" />
                </svg>
                <span>Listen</span>
              }
            </button>
            @if (voiceError()) {
              <span role="alert" class="w-full text-rose-700">{{ voiceError() }}</span>
            }
          </div>
        }

        <!-- Follow-Up Suggestions -->
        @if (message.role === 'model' && isLast && suggestionBlocks.length > 0) {
          @for (block of suggestionBlocks; track $index) {
            <div class="pt-2 border-t border-slate-100 divide-y divide-slate-100/80">
              @for (sug of block.suggestions!.slice(0, 3); track sug) {
                <button
                  type="button"
                  (click)="onSelectPrompt.emit(sug)"
                  class="w-full text-left py-2 px-1 text-[13px] text-slate-600 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded transition flex items-center justify-between gap-2 cursor-pointer group"
                >
                  <span>{{ sug }}</span>
                  <span class="text-slate-500 group-hover:text-emerald-700 transition" aria-hidden="true">→</span>
                </button>
              }
            </div>
          }
        }
      </div>
    </div>
  `,
  styles: [
    `
      :host ::ng-deep .zaakiy-formatted-text {
        overflow-wrap: anywhere;
        word-break: break-word;
      }
      :host ::ng-deep .zaakiy-formatted-text h1,
      :host ::ng-deep .zaakiy-formatted-text h2,
      :host ::ng-deep .zaakiy-formatted-text h3 {
        font-weight: 600;
        color: #0f172a;
        margin-top: 1rem;
        margin-bottom: 0.35rem;
      }
      :host ::ng-deep .zaakiy-formatted-text h3 {
        font-size: 0.95rem;
      }
      :host ::ng-deep .zaakiy-formatted-text strong {
        font-weight: 600;
        color: #0f172a;
      }
      :host ::ng-deep .zaakiy-formatted-text em {
        font-style: italic;
        color: #475569;
      }
      :host ::ng-deep .zaakiy-formatted-text code {
        background-color: #f1f5f9;
        padding: 0.1rem 0.35rem;
        border-radius: 0.375rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.8rem;
        color: #047857;
        overflow-wrap: anywhere;
        word-break: break-word;
      }
      :host ::ng-deep .zaakiy-formatted-text ul {
        list-style-type: disc;
        padding-left: 1.25rem;
        margin-top: 0.375rem;
        margin-bottom: 0.5rem;
      }
      :host ::ng-deep .zaakiy-formatted-text ol {
        list-style-type: decimal;
        padding-left: 1.25rem;
        margin-top: 0.375rem;
        margin-bottom: 0.5rem;
      }
      :host ::ng-deep .zaakiy-formatted-text li {
        margin-bottom: 0.3rem;
      }
      :host ::ng-deep .zaakiy-formatted-text p {
        margin-bottom: 0.5rem;
        line-height: 1.7;
      }
      :host ::ng-deep .zaakiy-formatted-text table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.8125rem;
      }
      :host ::ng-deep .zaakiy-formatted-text th {
        text-align: left;
        font-weight: 600;
        color: #334155;
        background-color: #f8fafc;
        border-bottom: 1px solid #e2e8f0;
        padding: 0.5rem 0.75rem;
      }
      :host ::ng-deep .zaakiy-formatted-text td {
        color: #0f172a;
        border-bottom: 1px solid #f1f5f9;
        padding: 0.5rem 0.75rem;
      }
    `,
  ],
})
export class ZaakiyMessageComponent implements OnDestroy {
  @Input({ required: true }) message!: ZaakiyMessageModel;
  @Input() isLoading = false;
  @Input() isLast = false;
  @Input() actions: ZaakiyNavigationAction[] = [];
  @Input() proposalStates: Record<string, ZaakiyProposalUiState> = {};
  @Output() onSelectPrompt = new EventEmitter<string>();
  @Output() onNavigate = new EventEmitter<string>();
  @Output() onConfirmProposal = new EventEmitter<{ proposalId: string; overrides: Record<string, unknown> }>();
  @Output() onRejectProposal = new EventEmitter<string>();
  @Output() onFeedback = new EventEmitter<{ messageId: number; feedback: ZaakiyFeedback }>();

  copied = signal(false);
  voicePlaying = signal(false);
  voiceLoading = signal(false);
  voiceError = signal<string | null>(null);
  private readonly liveAudio = inject(ZaakiyLiveAudioService);
  private voiceWasStopped = false;
  private expandedMetrics = signal<Record<number, boolean>>({});
  private lastMarkdownSource: string | null = null;
  private lastMarkdownHtml = '';
  private readonly stopActiveVoice = (): void => {
    this.voiceWasStopped = true;
    if (activeVoiceStopper === this.stopActiveVoice) {
      this.liveAudio.stop();
      activeVoiceStopper = null;
    }
    this.voicePlaying.set(false);
    this.voiceLoading.set(false);
  };

  async toggleVoice(): Promise<void> {
    if (this.voicePlaying() || this.voiceLoading()) {
      this.stopActiveVoice();
      return;
    }
    if (activeVoiceStopper && activeVoiceStopper !== this.stopActiveVoice) {
      activeVoiceStopper();
    }
    this.voiceError.set(null);
    this.voiceLoading.set(true);
    this.voiceWasStopped = false;
    activeVoiceStopper = this.stopActiveVoice;
    try {
      await this.liveAudio.speak(this.message.voiceText ?? '', () => {
        if (!this.voiceWasStopped) {
          this.voiceLoading.set(false);
          this.voicePlaying.set(true);
        }
      });
      this.voicePlaying.set(false);
      if (activeVoiceStopper === this.stopActiveVoice) activeVoiceStopper = null;
    } catch (error) {
      if (!this.voiceWasStopped) this.voiceError.set(error instanceof Error ? error.message : 'Speech generation is temporarily unavailable.');
      if (activeVoiceStopper === this.stopActiveVoice) activeVoiceStopper = null;
    } finally {
      this.voiceLoading.set(false);
      this.voicePlaying.set(false);
    }
  }

  ngOnDestroy(): void {
    this.resetAudio();
  }

  private resetAudio(): void {
    if (activeVoiceStopper === this.stopActiveVoice) this.stopActiveVoice();
  }

  visibleMetrics(metrics: ZaakiyMetricCard[], blockIndex: number): ZaakiyMetricCard[] {
    return this.isMetricsExpanded(blockIndex) ? metrics : metrics.slice(0, 6);
  }

  isMetricsExpanded(blockIndex: number): boolean {
    return this.expandedMetrics()[blockIndex] === true;
  }

  toggleMetrics(blockIndex: number): void {
    this.expandedMetrics.update((state) => ({
      ...state,
      [blockIndex]: !state[blockIndex],
    }));
  }

  sectionItems(section: Record<string, unknown>): string[] {
    const raw = section['items'] ?? section['bullets'] ?? section['points'];
    if (!Array.isArray(raw)) return [];
    return raw
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          return String(rec['label'] ?? rec['text'] ?? rec['title'] ?? '');
        }
        return String(item ?? '');
      })
      .filter((s) => s.trim().length > 0);
  }

  proposalState(proposalId: string): ZaakiyProposalUiState | undefined {
    return this.proposalStates[proposalId];
  }

  isArabicText(text: string): boolean {
    return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);
  }

  isMalayalamText(text: string): boolean {
    return /[\u0D00-\u0D7F]/.test(text);
  }

  mergedProposal(proposal: ZaakiyActionProposal): ZaakiyActionProposal {
    const state = this.proposalStates[proposal.proposal_id];
    if (!state) return proposal;
    return {
      ...proposal,
      status: state.status ?? proposal.status,
      result_label: state.result_label ?? proposal.result_label,
      result_route: state.result_route ?? proposal.result_route,
    };
  }

  get contentBlocks(): ZaakiyStructuredBlock[] {
    return (this.message.blocks ?? []).filter((block) => block.type !== 'suggestions');
  }

  get suggestionBlocks(): ZaakiyStructuredBlock[] {
    return (this.message.blocks ?? []).filter(
      (block) => block.type === 'suggestions' && !!block.suggestions?.length,
    );
  }

  get resolvedActions(): ZaakiyNavigationAction[] {
    if (this.message.actions && this.message.actions.length > 0) {
      return this.message.actions;
    }
    return this.isLast ? this.actions : [];
  }

  formatActionUrl(action: ZaakiyNavigationAction): string {
    if (!action.query || Object.keys(action.query).length === 0) {
      return action.url;
    }
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(action.query)) {
      if (value !== null && value !== undefined && value !== '') {
        params.set(key, String(value));
      }
    }
    const qs = params.toString();
    if (!qs) return action.url;
    return `${action.url}${action.url.includes('?') ? '&' : '?'}${qs}`;
  }

  copyMessageText(): void {
    if (!this.message.text || !navigator.clipboard?.writeText) return;
    navigator.clipboard
      .writeText(this.message.text)
      .then(() => {
        this.copied.set(true);
        setTimeout(() => this.copied.set(false), 2000);
      })
      .catch(() => {
        // Ignore clipboard denial in restricted contexts.
      });
  }

  recordRoute(record: ZaakiyStructuredRecord): string | null {
    const type = (record.type || '').toLowerCase();
    if (type === 'petty_cash') return '/app/accounts/petty-cash';
    if (type === 'receipt') return '/app/accounts/inward';
    if (type === 'payment') return '/app/accounts/outward';
    if (type === 'account_transaction') {
      const direction = String(record.fields?.['direction'] || '').toLowerCase();
      return direction === 'outward' ? '/app/accounts/outward' : '/app/accounts/inward';
    }
    if (!record.id) return null;
    if (
      type === 'tenant' ||
      type === 'owner' ||
      type === 'customer' ||
      type === 'vendor' ||
      type === 'tenant_profile'
    ) {
      return `/app/customers/${record.id}`;
    }
    if (type.includes('property')) return `/app/properties/${record.id}`;
    if (type.includes('tenant_agreement') || type.includes('lease')) return `/app/tenant-agreements/${record.id}`;
    if (type.includes('owner_agreement') || type.includes('management')) return `/app/owner-agreements/${record.id}`;
    if (type.includes('work_order') || type.includes('maintenance')) return `/app/maintenance/work-orders/${record.id}`;
    if (type === 'invoice') return `/app/billing/invoices/${record.id}`;
    if (type === 'quotation') return `/app/billing/quotations/${record.id}`;
    return null;
  }

  metricNumeric(val: string | number | boolean): number | null {
    if (typeof val === 'number') return Number.isNaN(val) ? null : val;
    if (typeof val === 'string' && val.trim() !== '') {
      const parsed = parseFloat(val.replace(/,/g, ''));
      return Number.isNaN(parsed) ? null : parsed;
    }
    return null;
  }

  isCurrencyMetric(metric: ZaakiyMetricCard): boolean {
    const unit = (metric.unit || '').toLowerCase();
    return (unit === 'aed' || unit === 'currency') && this.metricNumeric(metric.value) !== null;
  }

  formatMetricValue(metric: ZaakiyMetricCard): string {
    const val = metric.value;
    const unit = (metric.unit || '').toLowerCase();
    const num = this.metricNumeric(val);

    if (unit === 'percent' || unit === '%' || unit === 'percentage') {
      if (num !== null) return `${num.toLocaleString('en-US', { maximumFractionDigits: 2 })}%`;
      const str = String(val ?? '');
      return str.endsWith('%') ? str : `${str}%`;
    }
    if (unit === 'days' || unit === 'day') {
      if (num !== null) return `${num.toLocaleString('en-US', { maximumFractionDigits: 2 })} days`;
      return `${String(val ?? '')} days`;
    }
    if (num !== null && unit === 'count') {
      return num.toLocaleString('en-US');
    }
    return String(val ?? '');
  }

  get formattedMarkdown(): string {
    const raw = this.message?.text || '';
    if (raw === this.lastMarkdownSource) {
      return this.lastMarkdownHtml;
    }
    this.lastMarkdownSource = raw;
    this.lastMarkdownHtml = this.parseMarkdown(raw);
    return this.lastMarkdownHtml;
  }

  private parseMarkdown(raw: string): string {
    if (!raw) return '';
    const escaped = raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const lines = escaped.split('\n');
    const output: string[] = [];

    let inUnordered = false;
    let inOrdered = false;

    const closeLists = () => {
      if (inUnordered) {
        output.push('</ul>');
        inUnordered = false;
      }
      if (inOrdered) {
        output.push('</ol>');
        inOrdered = false;
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();

      // Markdown table: header row + separator row (|---|---|)
      if (
        trimmed.startsWith('|') &&
        trimmed.endsWith('|') &&
        i + 1 < lines.length &&
        /^\|[\s:-]+(\|[\s:-]+)*\|$/.test(lines[i + 1].trim())
      ) {
        closeLists();
        const headerCells = this.splitTableRow(trimmed);
        const bodyRows: string[][] = [];
        i += 2; // skip separator row
        while (i < lines.length) {
          const rowTrimmed = lines[i].trim();
          if (!rowTrimmed.startsWith('|') || !rowTrimmed.endsWith('|')) {
            i -= 1;
            break;
          }
          bodyRows.push(this.splitTableRow(rowTrimmed));
          i += 1;
        }
        const thead = `<thead><tr>${headerCells
          .map((c) => `<th scope="col">${this.formatInline(c)}</th>`)
          .join('')}</tr></thead>`;
        const tbody =
          bodyRows.length > 0
            ? `<tbody>${bodyRows
                .map(
                  (row) =>
                    `<tr>${row.map((c) => `<td>${this.formatInline(c)}</td>`).join('')}</tr>`,
                )
                .join('')}</tbody>`
            : '';
        output.push(
          `<div class="overflow-x-auto my-2 rounded-xl border border-slate-200"><table>${thead}${tbody}</table></div>`,
        );
        continue;
      }

      // Headings (parsed before inline emphasis)
      const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (headingMatch) {
        closeLists();
        const level = Math.min(headingMatch[1].length, 3);
        output.push(`<h${level}>${this.formatInline(headingMatch[2])}</h${level}>`);
        continue;
      }

      // Unordered list items (* or -) parsed BEFORE inline *italic*
      const ulMatch = trimmed.match(/^[-*]\s+(.*)$/);
      if (ulMatch) {
        if (!inUnordered) {
          if (inOrdered) {
            output.push('</ol>');
            inOrdered = false;
          }
          output.push('<ul>');
          inUnordered = true;
        }
        output.push(`<li>${this.formatInline(ulMatch[1])}</li>`);
        continue;
      }

      // Ordered list items
      const olMatch = trimmed.match(/^\d+\.\s+(.*)$/);
      if (olMatch) {
        if (!inOrdered) {
          if (inUnordered) {
            output.push('</ul>');
            inUnordered = false;
          }
          output.push('<ol>');
          inOrdered = true;
        }
        output.push(`<li>${this.formatInline(olMatch[1])}</li>`);
        continue;
      }

      closeLists();
      if (trimmed) {
        output.push(`<p>${this.formatInline(trimmed)}</p>`);
      }
    }

    closeLists();
    return output.join('');
  }

  private splitTableRow(row: string): string[] {
    return row
      .slice(1, -1)
      .split('|')
      .map((cell) => cell.trim());
  }

  private formatInline(text: string): string {
    return text
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');
  }
}
