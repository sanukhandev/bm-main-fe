import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, merge, of, switchMap } from 'rxjs';
import {
  IntelligentReportApiService,
  IntelligentReportData,
  IntelligentReportPeriod,
  IntelligentReportScope,
  ZaakiyPeriodComparison,
} from '../../core/api/intelligent-report-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import { BmRecordCardComponent } from '../../shared/components/bm-record-card/bm-record-card.component';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { formatMoney, formatUaeDate } from '../../shared/utils/uae-formatters';
import { ZaakiyOrbComponent } from '../zaakiy/components/zaakiy-orb.component';
import { IntelligentTrendChartComponent } from './components/intelligent-trend-chart.component';

type SkillTab = 'all' | 'collections' | 'vacancy' | 'agreement_risk' | 'renewals' | 'maintenance';

@Component({
  selector: 'bm-intelligent-report',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    BmErrorStateComponent,
    BmLoadingStateComponent,
    BmMoneyComponent,
    BmRecordCardComponent,
    ZaakiyOrbComponent,
    IntelligentTrendChartComponent,
  ],
  template: `
    <div class="max-w-[1740px] mx-auto space-y-6 font-sans text-[#0F172A]">
      <!-- TOP EXECUTIVE PAGE HEADER & ACTIONS -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2">
            <span
              class="text-xs font-extrabold uppercase tracking-widest text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-md"
            >
              Management Intelligence
            </span>
          </div>
          <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Authoritative Management Report
          </h1>
          <p class="text-xs sm:text-sm text-slate-600 mt-0.5">
            A backend-calculated view of posted financial activity, collections, occupancy, and
            control exceptions for the selected scope and period.
          </p>
        </div>

        <div class="flex items-center gap-3 flex-wrap">
          <button
            class="bm-btn bm-btn-secondary text-xs flex items-center gap-1.5"
            type="button"
            (click)="askPeriodBriefing()"
          >
            <bm-zaakiy-orb size="sm" />
            <span>Ask Zaakiy</span>
          </button>

          <button
            class="bm-btn bm-btn-secondary text-xs flex items-center gap-1.5"
            type="button"
            (click)="load()"
            [disabled]="loading()"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-4 w-4 text-slate-600"
              [class.animate-spin]="loading()"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            <span>Refresh</span>
          </button>

          <button
            class="bm-btn bm-btn-primary text-xs flex items-center gap-1.5"
            type="button"
            (click)="download()"
            [disabled]="loading() || downloadingPdf()"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            <span>{{ downloadingPdf() ? 'Exporting PDF...' : 'Export PDF Report' }}</span>
          </button>
        </div>
      </div>

      <!-- CONTROL FILTER CARD -->
      <div
        class="rounded-2xl sm:rounded-3xl border border-slate-200/90 bg-gradient-to-br from-white via-slate-50/90 to-slate-100/70 p-5 sm:p-6 shadow-[0_10px_30px_rgba(15,23,42,0.06)] relative overflow-hidden space-y-3"
      >
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end relative z-10">
          <div class="lg:col-span-3">
            <label
              for="ir-period"
              class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Reporting Period
            </label>
            <select
              id="ir-period"
              class="w-full h-11 px-3.5 rounded-xl border border-slate-300/90 bg-white text-slate-900 text-xs font-semibold shadow-2xs focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/10 transition-all duration-150"
              [(ngModel)]="period"
              (ngModelChange)="periodChanged()"
            >
              <option value="this_month">This Month</option>
              <option value="last_month">Last Month</option>
              <option value="last_3_months">Last 3 Months</option>
              <option value="last_6_months">Last 6 Months</option>
              <option value="last_12_months">Last 12 Months</option>
              <option value="this_year">This Year</option>
              <option value="custom">Custom Date Range</option>
            </select>
          </div>

          @if (period === 'custom') {
            <div class="lg:col-span-3">
              <label
                for="ir-date-from"
                class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                From Date
              </label>
              <input
                id="ir-date-from"
                type="date"
                class="w-full h-11 px-3.5 rounded-xl border border-slate-300/90 bg-white text-slate-900 text-xs font-semibold shadow-2xs focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/10 transition-all duration-150"
                [(ngModel)]="dateFrom"
                (ngModelChange)="dateRangeError.set(null)"
              />
            </div>
            <div class="lg:col-span-3">
              <label
                for="ir-date-to"
                class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                To Date
              </label>
              <input
                id="ir-date-to"
                type="date"
                class="w-full h-11 px-3.5 rounded-xl border border-slate-300/90 bg-white text-slate-900 text-xs font-semibold shadow-2xs focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/10 transition-all duration-150"
                [(ngModel)]="dateTo"
                (ngModelChange)="dateRangeError.set(null)"
              />
            </div>
          }

          @if (isSuperAdmin()) {
            <div class="lg:col-span-3">
              <label
                for="ir-scope"
                class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Analytics Scope
              </label>
              <select
                id="ir-scope"
                class="w-full h-11 px-3.5 rounded-xl border border-slate-300/90 bg-white text-slate-900 text-xs font-semibold shadow-2xs focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/10 transition-all duration-150"
                [(ngModel)]="scope"
              >
                <option value="branch">Active Branch Context</option>
                <option value="overall">Overall Enterprise (All Branches)</option>
              </select>
            </div>
          }

          <div class="lg:col-span-3">
            <button
              type="button"
              (click)="load()"
              [disabled]="loading()"
              class="w-full h-11 px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold tracking-wide shadow-md transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                />
              </svg>
              <span>Run Report Analysis</span>
            </button>
          </div>
        </div>

        @if (dateRangeError()) {
          <div
            role="alert"
            class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800"
          >
            {{ dateRangeError() }}
          </div>
        }
      </div>

      <!-- MAIN REPORT BODY CONTENT -->
      @if (loading()) {
        <bm-loading-state type="card"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state [message]="error()!" (retry)="load()"></bm-error-state>
      } @else if (report()) {
        <!-- REPORT METADATA STRIP -->
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 font-semibold px-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true"></span>
            <span>Scope: {{ report()!.scope.label }}</span>
            <span aria-hidden="true">•</span>
            <span>
              Period: {{ formatDate(report()!.period.from) }} to {{ formatDate(report()!.period.to) }}
            </span>
          </div>
          <span class="font-mono text-slate-600">
            Granularity: {{ report()!.period.granularity }}
          </span>
        </div>

        <!-- 1. EDITORIAL HERO CARD: OPERATIONAL PROFIT / LOSS & LIQUIDITY -->
        <div
          class="rounded-2xl sm:rounded-3xl border border-[#E2E8F0] bg-white relative overflow-hidden p-6 sm:p-8 shadow-[0_12px_36px_rgba(15,23,42,0.06)] hover:shadow-[0_20px_45px_rgba(15,23,42,0.09)] transition-all duration-300 min-h-[280px] flex flex-col justify-between"
        >
          <div
            class="absolute inset-0 bg-gradient-to-b from-amber-400/12 via-amber-300/4 to-transparent pointer-events-none z-0"
            aria-hidden="true"
          ></div>

          <div
            class="absolute bottom-0 inset-x-0 h-44 sm:h-52 pointer-events-none overflow-hidden z-0 transition-opacity duration-500"
            aria-hidden="true"
          >
            <div
              class="absolute inset-0 transition-colors duration-500 bg-gradient-to-t"
              [class.from-emerald-500/15]="number('operational_profit_loss') >= 0"
              [class.via-emerald-500/5]="number('operational_profit_loss') >= 0"
              [class.from-rose-500/15]="number('operational_profit_loss') < 0"
              [class.via-rose-500/5]="number('operational_profit_loss') < 0"
              [class.to-transparent]="true"
            ></div>
            <svg
              class="absolute bottom-0 inset-x-0 w-full h-full animate-wave-bottom-slow transition-colors duration-500 select-none opacity-40"
              [class.text-emerald-500/25]="number('operational_profit_loss') >= 0"
              [class.text-rose-500/25]="number('operational_profit_loss') < 0"
              viewBox="0 0 1440 120"
              preserveAspectRatio="none"
              fill="currentColor"
            >
              <path
                d="M0,45 C200,85 400,35 600,65 C800,25 1000,70 1200,40 C1300,25 1380,60 1440,50 L1440,120 L0,120 Z"
              ></path>
            </svg>
            <svg
              class="absolute bottom-0 inset-x-0 w-full h-full animate-wave-bottom transition-colors duration-500 select-none"
              [class.text-emerald-500/20]="number('operational_profit_loss') >= 0"
              [class.text-rose-500/20]="number('operational_profit_loss') < 0"
              viewBox="0 0 1440 120"
              preserveAspectRatio="none"
              fill="currentColor"
            >
              <path
                d="M0,65 C160,25 320,95 480,50 C640,10 800,75 960,35 C1120,70 1280,20 1440,55 L1440,120 L0,120 Z"
              ></path>
            </svg>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center z-10 relative">
            <div class="lg:col-span-6 space-y-2">
              <span class="text-xs font-bold text-slate-600 uppercase tracking-widest block">
                Net Operational Result
              </span>

              <div
                class="text-4xl sm:text-5xl lg:text-6xl font-display font-normal tracking-tight tabular-nums transition-colors duration-300"
                [class.text-[#047857]]="number('operational_profit_loss') >= 0"
                [class.text-[#DC2626]]="number('operational_profit_loss') < 0"
              >
                <bm-money [amount]="report()!.summary['operational_profit_loss']" size="0.85em" />
              </div>

              <div class="flex flex-wrap items-center gap-3 pt-1">
                <span
                  class="inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-md border"
                  [class.bg-emerald-50]="number('operational_profit_loss') >= 0"
                  [class.text-[#047857]]="number('operational_profit_loss') >= 0"
                  [class.border-emerald-200]="number('operational_profit_loss') >= 0"
                  [class.bg-rose-50]="number('operational_profit_loss') < 0"
                  [class.text-[#DC2626]]="number('operational_profit_loss') < 0"
                  [class.border-rose-200]="number('operational_profit_loss') < 0"
                >
                  {{
                    number('operational_profit_loss') >= 0
                      ? '+ Operational Surplus'
                      : '- Operational Deficit'
                  }}
                </span>
                <span class="text-xs text-slate-600 font-medium">
                  Operating Margin:
                  <strong class="text-slate-900 font-extrabold">
                    {{ report()!.summary.operating_margin_percent ?? '—' }}%
                  </strong>
                </span>
              </div>
            </div>

            <div class="lg:col-span-6 space-y-6">
              <div class="flex items-center gap-3.5">
                <div
                  class="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 text-[#047857] flex items-center justify-center shrink-0 shadow-2xs"
                  aria-hidden="true"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M7 11l5-5m0 0l5 5m-5-5v12"
                    />
                  </svg>
                </div>
                <div class="flex flex-col justify-center">
                  <span class="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#047857]">
                    Operating Income
                  </span>
                  <div class="text-2xl sm:text-3xl font-bold text-[#047857] tabular-nums tracking-tight">
                    <bm-money [amount]="report()!.summary['operating_income']" size="0.9em" />
                  </div>
                </div>
              </div>

              <div class="flex items-center gap-3.5">
                <div
                  class="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200/80 text-[#DC2626] flex items-center justify-center shrink-0 shadow-2xs"
                  aria-hidden="true"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M17 13l-5 5m0 0l-5-5m5 5V6"
                    />
                  </svg>
                </div>
                <div class="flex flex-col justify-center">
                  <span class="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#DC2626]">
                    Operating Cost
                  </span>
                  <div class="text-2xl sm:text-3xl font-bold text-[#DC2626] tabular-nums tracking-tight">
                    <bm-money [amount]="report()!.summary['operating_cost']" size="0.9em" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. 6-CARD METRICS GRID -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <div class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-md transition">
            <span class="text-xs font-bold text-slate-600 uppercase tracking-wider block">
              Net Cash Movement
            </span>
            <div class="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums mt-1">
              <bm-money [amount]="report()!.summary['net_cash_movement']" size="0.85em" />
            </div>
            <p class="text-xs text-slate-600 mt-1">Net movement during selected period</p>
          </div>

          <div class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-md transition">
            <span class="text-xs font-bold text-slate-600 uppercase tracking-wider block">
              Collection Efficiency
            </span>
            <div class="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums mt-1 flex items-baseline gap-1">
              <span>{{ report()!.summary.collection_efficiency_percent ?? '—' }}</span>
              <span class="text-sm font-semibold text-slate-600">%</span>
            </div>
            <p class="text-xs text-slate-600 mt-1">Tenant invoice collection performance</p>
          </div>

          <div class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-md transition">
            <span class="text-xs font-bold text-amber-800 uppercase tracking-wider block">
              Pending Cheques
            </span>
            <div class="text-2xl sm:text-3xl font-extrabold text-amber-700 tabular-nums mt-1">
              <bm-money [amount]="report()!.summary['pending_cheque_value']" size="0.85em" symbolClass="text-amber-600" />
            </div>
            <p class="text-xs text-slate-600 mt-1">Uncleared incoming cheques</p>
          </div>

          <div class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-md transition">
            <span class="text-xs font-bold text-slate-600 uppercase tracking-wider block">
              Tenant Receivables
            </span>
            <div class="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums mt-1">
              <bm-money [amount]="report()!.summary['tenant_receivables']" size="0.85em" />
            </div>
            <p class="text-xs text-slate-600 mt-1">Outstanding tenant balances</p>
          </div>

          <div class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-md transition">
            <span class="text-xs font-bold text-slate-600 uppercase tracking-wider block">
              Owner Payables
            </span>
            <div class="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums mt-1">
              <bm-money [amount]="report()!.summary['owner_payables']" size="0.85em" />
            </div>
            <p class="text-xs text-slate-600 mt-1">Due to property owners</p>
          </div>

          <div class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-md transition">
            <span class="text-xs font-bold text-rose-800 uppercase tracking-wider block">
              Overdue Installments
            </span>
            <div class="text-2xl sm:text-3xl font-extrabold text-rose-600 tabular-nums mt-1">
              <bm-money [amount]="report()!.summary['overdue_installments']?.amount" size="0.85em" symbolClass="text-rose-600" />
            </div>
            <p class="text-xs text-rose-700 font-semibold mt-1">
              {{ report()!.summary['overdue_installments']?.count || 0 }} Overdue Payments
            </p>
          </div>
        </div>

        <!-- 2B. ZAAKIY EXECUTIVE OVERVIEW & OPERATIONAL SKILLS -->
        @if (report()!.zaakiy; as zaakiy) {
          <section class="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-2xs space-y-6">
            <div
              class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100"
            >
              <div class="flex items-center gap-3">
                <bm-zaakiy-orb size="sm" />
                <div>
                  <h2 class="text-base font-bold text-slate-900">Zaakiy Intelligence Overview</h2>
                  <p class="text-xs text-slate-600">
                    Deterministic executive briefing and period comparison vs
                    {{ formatDate(report()!.period.comparison_from) }} to
                    {{ formatDate(report()!.period.comparison_to) }}
                  </p>
                </div>
              </div>
              <button
                type="button"
                (click)="askPeriodBriefing()"
                class="text-xs font-semibold text-emerald-700 hover:text-emerald-900 transition self-start sm:self-center cursor-pointer"
              >
                Explore in Zaakiy →
              </button>
            </div>

            <p class="text-sm sm:text-base font-semibold text-slate-900 leading-relaxed">
              {{ zaakiy.overview.headline }}
            </p>

            <!-- Period-over-Period Comparison Strip -->
            @if (zaakiy.overview.period_comparisons.length) {
              <div
                class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-100"
              >
                @for (comp of zaakiy.overview.period_comparisons; track comp.metric) {
                  <div class="space-y-1">
                    <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                      {{ comp.label }}
                    </div>
                    <div class="flex items-baseline gap-2">
                      <span class="text-base font-bold text-slate-900 tabular-nums">
                        @if (comp.unit === 'AED') {
                          <bm-money [amount]="comp.current_value" size="0.85em" />
                        } @else {
                          {{ comp.current_value }}
                        }
                      </span>
                      <span
                        class="text-xs font-bold tabular-nums"
                        [class.text-emerald-700]="
                          comp.direction !== 'unchanged' && isPositiveDelta(comp)
                        "
                        [class.text-rose-600]="
                          comp.direction !== 'unchanged' && !isPositiveDelta(comp)
                        "
                        [class.text-slate-600]="comp.direction === 'unchanged'"
                      >
                        {{ formatDelta(comp) }}
                      </span>
                    </div>
                    <div class="text-[11px] text-slate-600 tabular-nums">
                      Prior:
                      @if (comp.unit === 'AED') {
                        <bm-money [amount]="comp.comparison_value" size="0.85em" />
                      } @else {
                        {{ comp.comparison_value }}
                      }
                    </div>
                  </div>
                }
              </div>
            }

            <!-- Highlights + Attention Signals -->
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 border-t border-slate-100">
              <div class="lg:col-span-7 space-y-2.5">
                <h3 class="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Executive Highlights
                </h3>
                <ul class="space-y-2 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  @for (point of zaakiy.overview.highlights; track point) {
                    <li class="flex items-start gap-2.5">
                      <span class="text-emerald-600 font-bold mt-0.5" aria-hidden="true">•</span>
                      <span>{{ point }}</span>
                    </li>
                  }
                </ul>
              </div>

              <div class="lg:col-span-5 space-y-2.5">
                <h3 class="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Priority Attention Signals ({{ zaakiy.overview.attention_items.length }})
                </h3>
                @if (!zaakiy.overview.attention_items.length) {
                  <p class="text-xs text-emerald-700 font-medium">
                    ✓ No critical or attention anomalies flagged across Zaakiy operational skills.
                  </p>
                } @else {
                  <ul class="divide-y divide-slate-100">
                    @for (item of zaakiy.overview.attention_items; track item.code + item.label) {
                      <li class="py-2 first:pt-0 last:pb-0 flex items-start gap-2.5 text-xs">
                        <span
                          class="w-2 h-2 rounded-full mt-1.5 shrink-0"
                          [class.bg-rose-600]="item.severity === 'critical'"
                          [class.bg-amber-500]="item.severity !== 'critical'"
                          aria-hidden="true"
                        ></span>
                        <div class="min-w-0">
                          <div class="font-semibold text-slate-900">
                            {{ item.label }}
                            @if (item.branch) {
                              <span class="text-slate-600 font-normal">· {{ item.branch }}</span>
                            }
                          </div>
                          <div class="text-slate-600">{{ item.rule }}</div>
                        </div>
                      </li>
                    }
                  </ul>
                }
              </div>
            </div>

            @if (zaakiy.overview.suggested_prompts.length) {
              <div class="pt-4 border-t border-slate-100 space-y-2">
                <h3 class="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Follow Up with Zaakiy
                </h3>
                <div class="flex flex-wrap gap-x-5 gap-y-2">
                  @for (prompt of zaakiy.overview.suggested_prompts; track prompt) {
                    <button
                      type="button"
                      (click)="askZaakiy(prompt)"
                      class="text-xs font-medium text-emerald-700 hover:text-emerald-900 hover:underline transition text-left cursor-pointer"
                    >
                      {{ prompt }} →
                    </button>
                  }
                </div>
              </div>
            }
          </section>
        }

        <!-- 3. TRENDS & PROPERTY OPERATIONS SECTION -->
        @defer (on viewport) {
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <!-- Income vs Cost Dual-Bar Trend Module (Col 7) -->
            <div
              class="lg:col-span-7 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs flex flex-col justify-between"
            >
              <div>
                <div class="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
                  <div class="flex items-center gap-3">
                    <div
                      class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        class="h-5 w-5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          stroke-width="2"
                          d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                        />
                      </svg>
                    </div>
                    <div>
                      <h2 class="text-base font-bold text-slate-900">Income vs Operating Cost</h2>
                      <p class="text-xs text-slate-600">Dual-bar periodical trend breakdown</p>
                    </div>
                  </div>
                  <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                    {{ report()!.trends.income_vs_cost.length }} Periods
                  </span>
                </div>

                <bm-intelligent-trend-chart [rows]="report()!.trends.income_vs_cost" />
              </div>
            </div>

            <!-- Property Operations Module (Col 5) -->
            <div
              class="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs flex flex-col justify-between"
            >
              <div>
                <div class="flex items-center gap-3 pb-3 border-b border-slate-100">
                  <div
                    class="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-5 w-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5m0 0h5m-5 0V11m0 0V9a2 2 0 012-2h2a2 2 0 012 2v2m-6 0h6"
                      />
                    </svg>
                  </div>
                  <div>
                    <h2 class="text-base font-bold text-slate-900">Property Operations</h2>
                    <p class="text-xs text-slate-600">Occupancy &amp; contract expiry snapshot</p>
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-4 mt-5">
                  <div class="p-4 rounded-xl bg-slate-50 border border-slate-100">
                    <span class="text-xs font-bold text-slate-600 uppercase tracking-wider block">
                      Occupied Units
                    </span>
                    <strong class="text-2xl font-extrabold text-emerald-700 mt-1 block tabular-nums">
                      {{ report()!.summary.occupied_properties }}
                    </strong>
                  </div>

                  <div class="p-4 rounded-xl bg-slate-50 border border-slate-100">
                    <span class="text-xs font-bold text-slate-600 uppercase tracking-wider block">
                      Available Units
                    </span>
                    <strong class="text-2xl font-extrabold text-blue-700 mt-1 block tabular-nums">
                      {{ report()!.summary.available_properties }}
                    </strong>
                  </div>

                  <div class="p-4 rounded-xl bg-slate-50 border border-slate-100">
                    <span class="text-xs font-bold text-slate-600 uppercase tracking-wider block">
                      Occupancy Rate
                    </span>
                    <strong class="text-2xl font-extrabold text-slate-900 mt-1 block tabular-nums">
                      {{ report()!.summary.occupancy_percent ?? '—' }}%
                    </strong>
                  </div>

                  <div class="p-4 rounded-xl bg-slate-50 border border-slate-100">
                    <span class="text-xs font-bold text-slate-600 uppercase tracking-wider block">
                      Expiring Contracts
                    </span>
                    <strong class="text-2xl font-extrabold text-amber-700 mt-1 block tabular-nums">
                      {{
                        report()!.summary.expiring_agreements.tenant +
                          report()!.summary.expiring_agreements.owner
                      }}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        } @placeholder {
          <div aria-hidden="true"></div>
        }

        <!-- 4. AUTOMATED LEAKAGE DETECTION TABLE -->
        @defer (on viewport) {
          <div class="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-4">
            <div class="flex items-center justify-between pb-3 border-b border-slate-100">
              <div class="flex items-center gap-3">
                <div
                  class="w-9 h-9 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                    />
                  </svg>
                </div>
                <div>
                  <h2 class="text-base font-bold text-slate-900">Leakage Detection &amp; Risk Alerts</h2>
                  <p class="text-xs text-slate-600">
                    Deterministic revenue leakage and anomaly findings
                  </p>
                </div>
              </div>
              <span
                class="text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200/60"
              >
                {{ report()!.findings.length }} Findings Detected
              </span>
            </div>

            @if (!report()!.findings.length) {
              <div class="p-6 text-center bg-emerald-50/50 rounded-xl border border-emerald-200/60">
                <p class="text-xs text-emerald-800 font-semibold">
                  ✓ No deterministic revenue leakage findings detected for this period.
                </p>
              </div>
            } @else {
              <div class="space-y-3">
                @for (finding of report()!.findings; track finding.title) {
                  <bm-record-card
                    [compact]="true"
                    [accent]="
                      finding.severity === 'high'
                        ? 'rose'
                        : finding.severity === 'medium'
                          ? 'amber'
                          : 'slate'
                    "
                  >
                    <div card-header class="space-y-1">
                      <div class="flex flex-wrap items-center gap-2">
                        <span
                          class="uppercase text-[10px] font-extrabold px-2.5 py-0.5 rounded border inline-flex items-center gap-1 shrink-0"
                          [class.bg-rose-50]="finding.severity === 'high'"
                          [class.text-rose-700]="finding.severity === 'high'"
                          [class.border-rose-200]="finding.severity === 'high'"
                          [class.bg-amber-50]="finding.severity === 'medium'"
                          [class.text-amber-700]="finding.severity === 'medium'"
                          [class.border-amber-200]="finding.severity === 'medium'"
                          [class.bg-slate-100]="finding.severity === 'low'"
                          [class.text-slate-700]="finding.severity === 'low'"
                          [class.border-slate-200]="finding.severity === 'low'"
                        >
                          ● {{ finding.severity }}
                        </span>
                        <h3 class="text-sm font-bold text-slate-900">{{ finding.title }}</h3>
                      </div>
                      <p class="text-xs text-slate-600 leading-relaxed">
                        {{ finding.description }}
                      </p>
                    </div>

                    <div card-actions class="flex flex-col sm:items-end gap-1.5">
                      @if (finding.amount) {
                        <div class="text-right">
                          <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Financial Exposure
                          </div>
                          <div class="text-base font-extrabold text-rose-600 tabular-nums">
                            <bm-money [amount]="finding.amount" size="0.85em" />
                          </div>
                        </div>
                      }
                      @if (finding.navigation) {
                        <a
                          [routerLink]="finding.navigation"
                          class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/70 text-xs font-bold transition"
                        >
                          <span>Review</span>
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            class="h-3.5 w-3.5"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            aria-hidden="true"
                          >
                            <path
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              stroke-width="2"
                              d="M14 5l7 7m0 0l-7 7m7-7H3"
                            />
                          </svg>
                        </a>
                      }
                    </div>

                    <div class="text-xs">
                      <span class="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                        Calculation Basis
                      </span>
                      <p class="mt-0.5 text-slate-600 italic leading-relaxed">
                        {{ finding.calculation_basis || '—' }}
                      </p>
                    </div>
                  </bm-record-card>
                }
              </div>
            }
          </div>
        } @placeholder {
          <div aria-hidden="true"></div>
        }

        <!-- 5. ENTERPRISE BRANCH COMPARISON MATRIX (When scope is overall) -->
        @if (report()!.branch_comparison.length) {
          @defer (on viewport) {
            <div class="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-4">
              <div class="flex items-center justify-between pb-3 border-b border-slate-100">
                <div class="flex items-center gap-3">
                  <div
                    class="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-5 w-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z"
                      />
                    </svg>
                  </div>
                  <div>
                    <h2 class="text-base font-bold text-slate-900">Branch Performance Comparison</h2>
                    <p class="text-xs text-slate-600">Cross-branch financial operational results</p>
                  </div>
                </div>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                @for (b of report()!.branch_comparison; track b.branch_id) {
                  <bm-record-card
                    [compact]="true"
                    [accent]="Number(b.operational_result) >= 0 ? 'emerald' : 'rose'"
                  >
                    <div card-header class="flex flex-wrap items-center gap-2">
                      <span class="text-sm font-extrabold text-slate-900">{{ b.branch }}</span>
                      <span
                        class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 tabular-nums"
                      >
                        Margin {{ b.margin ?? '—' }}%
                      </span>
                    </div>

                    <div card-actions class="text-right">
                      <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Operational Result
                      </div>
                      <div
                        class="text-base font-extrabold tabular-nums"
                        [class.text-[#047857]]="Number(b.operational_result) >= 0"
                        [class.text-[#DC2626]]="Number(b.operational_result) < 0"
                      >
                        <bm-money [amount]="b.operational_result" size="0.85em" />
                      </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Operating Income
                        </div>
                        <div class="mt-0.5 font-bold text-emerald-700 tabular-nums">
                          <bm-money [amount]="b.operating_income" size="0.85em" />
                        </div>
                      </div>
                      <div>
                        <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Operating Cost
                        </div>
                        <div class="mt-0.5 font-bold text-rose-600 tabular-nums">
                          <bm-money [amount]="b.operating_cost" size="0.85em" />
                        </div>
                      </div>
                    </div>
                  </bm-record-card>
                }
              </div>
            </div>
          } @placeholder {
            <div aria-hidden="true"></div>
          }
        }

        <!-- Zaakiy Operational Skills Hub -->
        @if (report()!.zaakiy; as zaakiy) {
          @defer (on viewport) {
            <section class="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-6">
              <div
                class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100"
              >
                <div>
                  <h2 class="text-base font-bold text-slate-900">Zaakiy Operational Skills</h2>
                  <p class="text-xs text-slate-600">
                    Live branch intelligence powered by Zaakiy’s five deterministic analytical skills
                  </p>
                </div>

                <div class="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Operational skill views">
                  @for (tab of skillTabs; track tab.key) {
                    <button
                      type="button"
                      role="tab"
                      [attr.aria-selected]="activeSkill() === tab.key"
                      (click)="activeSkill.set(tab.key)"
                      class="px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
                      [class.bg-slate-900]="activeSkill() === tab.key"
                      [class.text-white]="activeSkill() === tab.key"
                      [class.bg-slate-100]="activeSkill() !== tab.key"
                      [class.text-slate-700]="activeSkill() !== tab.key"
                      [class.hover:bg-slate-200]="activeSkill() !== tab.key"
                    >
                      {{ tab.label }}
                    </button>
                  }
                </div>
              </div>

              <div class="space-y-8">
                <!-- SKILL 1: COLLECTIONS HEALTH -->
                @if (activeSkill() === 'all' || activeSkill() === 'collections') {
                  <div class="space-y-4">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 class="text-sm font-bold text-slate-900">
                          {{ zaakiy.skills.collections.title }}
                        </h3>
                        <p class="text-xs text-slate-600">
                          Tenant collection velocity, receivable aging buckets, and cheque clearance
                        </p>
                      </div>
                      <div class="flex items-center gap-4 text-xs font-semibold">
                        <a
                          [routerLink]="zaakiy.skills.collections.navigation"
                          class="text-slate-600 hover:text-slate-900"
                        >
                          Inward Ledger ↗
                        </a>
                        <button
                          type="button"
                          (click)="askZaakiy(zaakiy.skills.collections.ask_zaakiy)"
                          class="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                        >
                          Ask Zaakiy →
                        </button>
                      </div>
                    </div>

                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-slate-100">
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Collected in Period</div>
                        <div class="text-sm font-bold text-emerald-700 tabular-nums mt-0.5">
                          <bm-money [amount]="zaakiy.skills.collections.metrics.collected_amount" size="0.85em" />
                        </div>
                        <div class="text-[11px] text-slate-600">
                          {{ zaakiy.skills.collections.metrics.payment_count }} payments
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Overdue Receivables</div>
                        <div class="text-sm font-bold text-rose-600 tabular-nums mt-0.5">
                          <bm-money [amount]="zaakiy.skills.collections.metrics.overdue_total" size="0.85em" />
                        </div>
                        <div class="text-[11px] text-slate-600">
                          {{ zaakiy.skills.collections.metrics.tenant_count_with_overdue }} tenant(s)
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Total Outstanding</div>
                        <div class="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                          <bm-money [amount]="zaakiy.skills.collections.metrics.outstanding_total" size="0.85em" />
                        </div>
                        <div class="text-[11px] text-slate-600">
                          {{ zaakiy.skills.collections.metrics.tenant_count_with_outstanding }} tenant(s)
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Cheque Risk</div>
                        <div class="text-sm font-bold text-amber-700 tabular-nums mt-0.5">
                          {{ zaakiy.skills.collections.metrics.pending_cheque_count }} pending /
                          {{ zaakiy.skills.collections.metrics.bounced_cheque_count }} bounced
                        </div>
                        <div class="text-[11px] text-slate-600">Active inward cheques</div>
                      </div>
                    </div>

                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div class="lg:col-span-5 space-y-2.5">
                        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          Receivable Aging Buckets
                        </div>
                        @for (bucket of zaakiy.skills.collections.aging; track bucket.bucket) {
                          <div class="space-y-1">
                            <div class="flex justify-between text-xs">
                              <span class="font-medium text-slate-600 capitalize">
                                {{ bucket.bucket === 'current' ? 'Current' : bucket.bucket + ' days' }}
                              </span>
                              <span class="font-semibold text-slate-900 tabular-nums">
                                <bm-money [amount]="bucket.amount" size="0.85em" />
                              </span>
                            </div>
                            <div class="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                class="h-full rounded-full transition-all"
                                [class.bg-emerald-500]="bucket.bucket === 'current'"
                                [class.bg-amber-500]="bucket.bucket === '1-30' || bucket.bucket === '31-60'"
                                [class.bg-rose-600]="bucket.bucket === '61-90' || bucket.bucket === '90+'"
                                [style.width.%]="collectionsAgingPercent(bucket.amount)"
                              ></div>
                            </div>
                          </div>
                        }
                      </div>

                      <div class="lg:col-span-7 space-y-2.5">
                        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          Top Overdue Tenants
                        </div>
                        @if (!zaakiy.skills.collections.top_overdue_tenants.length) {
                          <p class="text-xs text-slate-600">No overdue tenant balances.</p>
                        } @else {
                          <div class="space-y-2.5">
                            @for (
                              tenant of zaakiy.skills.collections.top_overdue_tenants;
                              track tenant.id + '-' + tenant.customer_code
                            ) {
                              <bm-record-card [compact]="true" accent="rose">
                                <div card-header class="space-y-0.5">
                                  <div class="text-xs font-bold text-slate-900">
                                    {{ tenant.display_name }}
                                  </div>
                                  <div class="text-[11px] text-slate-600">
                                    {{ tenant.customer_code }}
                                    @if (tenant.branch) {
                                      <span>· {{ tenant.branch }}</span>
                                    }
                                  </div>
                                </div>
                                <div card-actions class="text-right">
                                  <div class="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                                    Overdue
                                  </div>
                                  <div class="text-sm font-extrabold text-rose-600 tabular-nums">
                                    <bm-money [amount]="tenant.overdue" size="0.85em" />
                                  </div>
                                </div>
                                <div class="flex items-center justify-between text-xs">
                                  <span class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    Total Balance
                                  </span>
                                  <span class="font-semibold text-slate-800 tabular-nums">
                                    <bm-money [amount]="tenant.outstanding" size="0.85em" />
                                  </span>
                                </div>
                              </bm-record-card>
                            }
                          </div>
                        }
                      </div>
                    </div>
                  </div>
                }

                <!-- SKILL 2: VACANCY & LEASING -->
                @if (activeSkill() === 'all' || activeSkill() === 'vacancy') {
                  <div class="space-y-4 pt-6 border-t border-slate-100 first:pt-0 first:border-t-0">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 class="text-sm font-bold text-slate-900">{{ zaakiy.skills.vacancy.title }}</h3>
                        <p class="text-xs text-slate-600">
                          Portfolio occupancy mix, vacancy duration, and maintenance-blocked units
                        </p>
                      </div>
                      <div class="flex items-center gap-4 text-xs font-semibold">
                        <a [routerLink]="zaakiy.skills.vacancy.navigation" class="text-slate-600 hover:text-slate-900">
                          Properties ↗
                        </a>
                        <button
                          type="button"
                          (click)="askZaakiy(zaakiy.skills.vacancy.ask_zaakiy)"
                          class="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                        >
                          Ask Zaakiy →
                        </button>
                      </div>
                    </div>

                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-slate-100">
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Occupancy / Vacancy Rate</div>
                        <div class="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                          {{ zaakiy.skills.vacancy.metrics.occupancy_rate }}% /
                          {{ zaakiy.skills.vacancy.metrics.vacancy_rate }}%
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Occupied / Vacant Units</div>
                        <div class="text-sm font-bold text-emerald-700 tabular-nums mt-0.5">
                          {{ zaakiy.skills.vacancy.metrics.occupied_property_count }} /
                          {{ zaakiy.skills.vacancy.metrics.vacant_property_count }}
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Future Occupied</div>
                        <div class="text-sm font-bold text-blue-700 tabular-nums mt-0.5">
                          {{ zaakiy.skills.vacancy.metrics.future_occupied_property_count }} units
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Vacant w/ Open Maintenance</div>
                        <div class="text-sm font-bold text-amber-700 tabular-nums mt-0.5">
                          {{ zaakiy.skills.vacancy.metrics.vacant_properties_with_open_work_orders }} units
                        </div>
                      </div>
                    </div>

                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div class="lg:col-span-5 space-y-2.5">
                        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          Occupancy by Property Type
                        </div>
                        @if (!zaakiy.skills.vacancy.by_property_type.length) {
                          <p class="text-xs text-slate-600">No active properties found.</p>
                        } @else {
                          <div class="space-y-2">
                            @for (row of zaakiy.skills.vacancy.by_property_type; track row.property_type) {
                              <div class="flex items-center justify-between text-xs">
                                <span class="font-medium text-slate-700 capitalize">
                                  {{ formatSignal(row.property_type) }}
                                </span>
                                <span class="tabular-nums text-slate-600">
                                  <strong class="text-emerald-700">{{ row.occupied }}</strong> occupied ·
                                  <strong class="text-slate-900">{{ row.vacant }}</strong> vacant
                                </span>
                              </div>
                            }
                          </div>
                        }
                      </div>

                      <div class="lg:col-span-7 space-y-2.5">
                        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          Longest Vacant Units
                        </div>
                        @if (!zaakiy.skills.vacancy.longest_vacant.length) {
                          <p class="text-xs text-emerald-700">No vacant properties currently.</p>
                        } @else {
                          <div class="space-y-2.5">
                            @for (
                              prop of zaakiy.skills.vacancy.longest_vacant;
                              track prop.id + '-' + prop.property_code
                            ) {
                              <bm-record-card
                                [compact]="true"
                                [accent]="(prop.vacancy_days ?? 0) >= 90 ? 'rose' : 'amber'"
                              >
                                <div card-header class="space-y-0.5">
                                  <div class="text-xs font-bold text-slate-900">
                                    {{ prop.property_code }}
                                    @if (prop.name) {
                                      <span class="text-slate-600 font-medium">— {{ prop.name }}</span>
                                    }
                                  </div>
                                  <div class="text-[11px] text-slate-600">
                                    {{ prop.available_for_leasing ? 'Leasable' : 'No owner cover' }}
                                    @if (prop.branch) {
                                      <span>· {{ prop.branch }}</span>
                                    }
                                    @if (prop.open_work_order_count > 0) {
                                      <span class="text-amber-700 font-semibold">
                                        · {{ prop.open_work_order_count }} open WO
                                      </span>
                                    }
                                  </div>
                                </div>
                                <div card-actions class="text-right">
                                  <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    Vacancy
                                  </div>
                                  <div
                                    class="text-sm font-extrabold tabular-nums"
                                    [class.text-rose-600]="(prop.vacancy_days ?? 0) >= 90"
                                    [class.text-slate-800]="(prop.vacancy_days ?? 0) < 90"
                                  >
                                    {{ prop.vacancy_days !== null ? prop.vacancy_days + 'd' : 'New / Unleased' }}
                                  </div>
                                </div>
                              </bm-record-card>
                            }
                          </div>
                        }
                      </div>
                    </div>
                  </div>
                }

                <!-- SKILL 3: AGREEMENT RISK & COVERAGE -->
                @if (activeSkill() === 'all' || activeSkill() === 'agreement_risk') {
                  <div class="space-y-4 pt-6 border-t border-slate-100 first:pt-0 first:border-t-0">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 class="text-sm font-bold text-slate-900">{{ zaakiy.skills.agreement_risk.title }}</h3>
                        <p class="text-xs text-slate-600">
                          Active contracts flagged for expiry, arrears, bounced cheques, or owner coverage mismatch
                        </p>
                      </div>
                      <div class="flex items-center gap-4 text-xs font-semibold">
                        <a [routerLink]="zaakiy.skills.agreement_risk.navigation" class="text-slate-600 hover:text-slate-900">
                          Expiry Report ↗
                        </a>
                        <button
                          type="button"
                          (click)="askZaakiy(zaakiy.skills.agreement_risk.ask_zaakiy)"
                          class="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                        >
                          Ask Zaakiy →
                        </button>
                      </div>
                    </div>

                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-slate-100">
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Flagged Agreements</div>
                        <div class="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                          {{ zaakiy.skills.agreement_risk.metrics.agreement_count_needing_attention }}
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Expiring Within 30d</div>
                        <div class="text-sm font-bold text-amber-700 tabular-nums mt-0.5">
                          {{ zaakiy.skills.agreement_risk.metrics.expiring_soon_count }}
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Coverage Mismatches</div>
                        <div
                          class="text-sm font-bold tabular-nums mt-0.5"
                          [class.text-rose-600]="zaakiy.skills.agreement_risk.metrics.coverage_mismatch_count > 0"
                          [class.text-slate-900]="zaakiy.skills.agreement_risk.metrics.coverage_mismatch_count === 0"
                        >
                          {{ zaakiy.skills.agreement_risk.metrics.coverage_mismatch_count }}
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Flagged Overdue Exposure</div>
                        <div class="text-sm font-bold text-rose-600 tabular-nums mt-0.5">
                          <bm-money [amount]="zaakiy.skills.agreement_risk.metrics.total_overdue_amount" size="0.85em" />
                        </div>
                      </div>
                    </div>

                    @if (!zaakiy.skills.agreement_risk.flagged_agreements.length) {
                      <p class="text-xs text-emerald-700">
                        ✓ No active agreements currently flagged for risk or coverage gaps.
                      </p>
                    } @else {
                      <div class="space-y-3">
                        @for (
                          row of zaakiy.skills.agreement_risk.flagged_agreements;
                          track row.type + '-' + row.id
                        ) {
                          <bm-record-card
                            [compact]="true"
                            [accent]="Number(row.overdue) > 0 ? 'rose' : 'amber'"
                          >
                            <div card-header class="space-y-0.5">
                              <div class="flex flex-wrap items-center gap-2">
                                <a
                                  [routerLink]="row.route"
                                  class="text-sm font-extrabold text-emerald-700 hover:underline tabular-nums"
                                >
                                  {{ row.agreement_no }}
                                </a>
                                <span class="text-xs font-semibold text-slate-800">
                                  {{ row.party_name }}
                                </span>
                              </div>
                              @if (row.properties) {
                                <div class="text-xs text-slate-600">{{ row.properties }}</div>
                              }
                            </div>

                            <div card-actions class="text-right">
                              <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                Overdue
                              </div>
                              <div
                                class="text-sm font-extrabold tabular-nums"
                                [class.text-rose-600]="Number(row.overdue) > 0"
                                [class.text-slate-700]="Number(row.overdue) <= 0"
                              >
                                <bm-money [amount]="row.overdue" size="0.85em" />
                              </div>
                            </div>

                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                              <div>
                                <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                  Risk Signals
                                </div>
                                <div class="mt-0.5 font-medium text-slate-700">
                                  {{ formatSignalsList(row.signals) }}
                                </div>
                              </div>
                              <div class="sm:text-right">
                                <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                  Ends
                                </div>
                                <div class="mt-0.5 font-semibold text-slate-800 tabular-nums">
                                  {{ formatDate(row.end_date) }}
                                </div>
                              </div>
                            </div>
                          </bm-record-card>
                        }
                      </div>
                    }
                  </div>
                }

                <!-- SKILL 4: RENEWAL PIPELINE (60 DAYS) -->
                @if (activeSkill() === 'all' || activeSkill() === 'renewals') {
                  <div class="space-y-4 pt-6 border-t border-slate-100 first:pt-0 first:border-t-0">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 class="text-sm font-bold text-slate-900">{{ zaakiy.skills.renewals.title }}</h3>
                        <p class="text-xs text-slate-600">
                          Upcoming tenant and owner renewals with financial readiness and occupied unit impact
                        </p>
                      </div>
                      <div class="flex items-center gap-4 text-xs font-semibold">
                        <a [routerLink]="zaakiy.skills.renewals.navigation" class="text-slate-600 hover:text-slate-900">
                          Renewal Schedule ↗
                        </a>
                        <button
                          type="button"
                          (click)="askZaakiy(zaakiy.skills.renewals.ask_zaakiy)"
                          class="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                        >
                          Ask Zaakiy →
                        </button>
                      </div>
                    </div>

                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-slate-100">
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Candidates (60d)</div>
                        <div class="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                          {{ zaakiy.skills.renewals.metrics.renewal_candidate_count }}
                          <span class="text-xs font-normal text-slate-600">
                            ({{ zaakiy.skills.renewals.metrics.tenant_renewal_count }}T /
                            {{ zaakiy.skills.renewals.metrics.owner_renewal_count }}O)
                          </span>
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Due Within 30d</div>
                        <div class="text-sm font-bold text-amber-700 tabular-nums mt-0.5">
                          {{ zaakiy.skills.renewals.metrics.due_within_30_days_count }}
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Owner Renewals w/ Active Tenants</div>
                        <div class="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                          {{ zaakiy.skills.renewals.metrics.owner_renewals_affecting_occupied_properties }}
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Renewal Arrears Exposure</div>
                        <div class="text-sm font-bold text-rose-600 tabular-nums mt-0.5">
                          <bm-money [amount]="zaakiy.skills.renewals.metrics.renewal_overdue_amount" size="0.85em" />
                        </div>
                      </div>
                    </div>

                    @if (!zaakiy.skills.renewals.candidates.length) {
                      <p class="text-xs text-slate-600">
                        No agreements scheduled for renewal in the next 60 days.
                      </p>
                    } @else {
                      <div class="space-y-3">
                        @for (
                          row of zaakiy.skills.renewals.candidates;
                          track row.type + '-' + row.id
                        ) {
                          <bm-record-card
                            [compact]="true"
                            [accent]="
                              row.days_until_expiry < 0
                                ? 'rose'
                                : row.days_until_expiry <= 30
                                  ? 'amber'
                                  : 'blue'
                            "
                          >
                            <div card-header class="flex flex-wrap items-center gap-2">
                              <a
                                [routerLink]="row.route"
                                class="text-sm font-extrabold text-emerald-700 hover:underline tabular-nums"
                              >
                                {{ row.agreement_no }}
                              </a>
                              <span class="text-xs font-semibold text-slate-800">
                                {{ row.party_name }}
                              </span>
                              <span
                                class="text-[11px] font-bold px-2 py-0.5 rounded-full border tabular-nums"
                                [class.bg-rose-50]="row.days_until_expiry < 0"
                                [class.text-rose-700]="row.days_until_expiry < 0"
                                [class.border-rose-200]="row.days_until_expiry < 0"
                                [class.bg-amber-50]="row.days_until_expiry >= 0 && row.days_until_expiry <= 30"
                                [class.text-amber-700]="row.days_until_expiry >= 0 && row.days_until_expiry <= 30"
                                [class.border-amber-200]="row.days_until_expiry >= 0 && row.days_until_expiry <= 30"
                                [class.bg-slate-100]="row.days_until_expiry > 30"
                                [class.text-slate-700]="row.days_until_expiry > 30"
                                [class.border-slate-200]="row.days_until_expiry > 30"
                              >
                                {{
                                  row.days_until_expiry < 0
                                    ? 'Expired ' + Math.abs(row.days_until_expiry) + 'd ago'
                                    : row.days_until_expiry + 'd left'
                                }}
                              </span>
                            </div>

                            <div card-actions class="text-right">
                              <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                Outstanding
                              </div>
                              <div class="text-sm font-extrabold text-slate-900 tabular-nums">
                                <bm-money [amount]="row.outstanding" size="0.85em" />
                              </div>
                            </div>

                            <div class="text-xs">
                              <span class="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Renewal Signals
                              </span>
                              <span class="mt-0.5 font-medium text-slate-700 block">
                                {{ formatSignalsList(row.renewal_signals) }}
                              </span>
                            </div>
                          </bm-record-card>
                        }
                      </div>
                    }
                  </div>
                }

                <!-- SKILL 5: MAINTENANCE & BACKLOG -->
                @if (activeSkill() === 'all' || activeSkill() === 'maintenance') {
                  <div class="space-y-4 pt-6 border-t border-slate-100 first:pt-0 first:border-t-0">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 class="text-sm font-bold text-slate-900">{{ zaakiy.skills.maintenance.title }}</h3>
                        <p class="text-xs text-slate-600">
                          Work order backlog aging, high-priority queue, completions, and operating spend
                        </p>
                      </div>
                      <div class="flex items-center gap-4 text-xs font-semibold">
                        <a [routerLink]="zaakiy.skills.maintenance.navigation" class="text-slate-600 hover:text-slate-900">
                          Work Orders ↗
                        </a>
                        <button
                          type="button"
                          (click)="askZaakiy(zaakiy.skills.maintenance.ask_zaakiy)"
                          class="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                        >
                          Ask Zaakiy →
                        </button>
                      </div>
                    </div>

                    <div class="grid grid-cols-2 sm:grid-cols-5 gap-4 py-3 border-y border-slate-100">
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Open Work Orders</div>
                        <div class="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                          {{ zaakiy.skills.maintenance.metrics.open_work_order_count }}
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">High / Urgent Open</div>
                        <div
                          class="text-sm font-bold tabular-nums mt-0.5"
                          [class.text-rose-600]="zaakiy.skills.maintenance.metrics.high_priority_open_count > 0"
                          [class.text-slate-900]="zaakiy.skills.maintenance.metrics.high_priority_open_count === 0"
                        >
                          {{ zaakiy.skills.maintenance.metrics.high_priority_open_count }}
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Completed in Period</div>
                        <div class="text-sm font-bold text-emerald-700 tabular-nums mt-0.5">
                          {{ zaakiy.skills.maintenance.metrics.completed_work_order_count }}
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Maintenance Spend</div>
                        <div class="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                          <bm-money [amount]="zaakiy.skills.maintenance.metrics.maintenance_expenditure" size="0.85em" />
                        </div>
                      </div>
                      <div>
                        <div class="text-[11px] font-medium text-slate-600">Petty Cash Spend</div>
                        <div class="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                          <bm-money [amount]="zaakiy.skills.maintenance.metrics.petty_cash_expenditure" size="0.85em" />
                        </div>
                      </div>
                    </div>

                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div class="lg:col-span-4 space-y-2.5">
                        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          Open Backlog Aging
                        </div>
                        @for (bucket of zaakiy.skills.maintenance.aging; track bucket.bucket) {
                          <div class="space-y-1">
                            <div class="flex justify-between text-xs">
                              <span class="font-medium text-slate-600">{{ bucket.bucket }} days</span>
                              <span class="font-semibold text-slate-900 tabular-nums">{{ bucket.count }}</span>
                            </div>
                            <div class="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                class="h-full rounded-full transition-all"
                                [class.bg-emerald-500]="bucket.bucket === '0-7' || bucket.bucket === '8-14'"
                                [class.bg-amber-500]="bucket.bucket === '15-30' || bucket.bucket === '31-60'"
                                [class.bg-rose-600]="bucket.bucket === '60+'"
                                [style.width.%]="maintenanceAgingPercent(bucket.count)"
                              ></div>
                            </div>
                          </div>
                        }
                      </div>

                      <div class="lg:col-span-8 space-y-2.5">
                        <div class="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          Oldest Open Work Orders
                        </div>
                        @if (!zaakiy.skills.maintenance.oldest_open.length) {
                          <p class="text-xs text-emerald-700">✓ No open maintenance work orders.</p>
                        } @else {
                          <div class="space-y-2.5">
                            @for (
                              wo of zaakiy.skills.maintenance.oldest_open;
                              track wo.id + '-' + wo.work_order_no
                            ) {
                              <bm-record-card
                                [compact]="true"
                                [accent]="
                                  wo.priority === 'urgent' || wo.priority === 'high' || wo.age_days >= 60
                                    ? 'rose'
                                    : 'amber'
                                "
                              >
                                <div card-header class="space-y-0.5">
                                  <div class="flex flex-wrap items-center gap-2">
                                    <span class="text-xs font-extrabold text-slate-900 tabular-nums">
                                      {{ wo.work_order_no }}
                                    </span>
                                    <span
                                      class="uppercase text-[10px] font-bold px-2 py-0.5 rounded border"
                                      [class.bg-rose-50]="wo.priority === 'urgent' || wo.priority === 'high'"
                                      [class.text-rose-700]="wo.priority === 'urgent' || wo.priority === 'high'"
                                      [class.border-rose-200]="wo.priority === 'urgent' || wo.priority === 'high'"
                                      [class.bg-slate-100]="wo.priority !== 'urgent' && wo.priority !== 'high'"
                                      [class.text-slate-700]="wo.priority !== 'urgent' && wo.priority !== 'high'"
                                      [class.border-slate-200]="wo.priority !== 'urgent' && wo.priority !== 'high'"
                                    >
                                      {{ wo.priority }}
                                    </span>
                                  </div>
                                  <div class="text-xs text-slate-700 font-medium">
                                    {{ wo.title }}
                                  </div>
                                </div>

                                <div card-actions class="text-right">
                                  <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    Age
                                  </div>
                                  <div
                                    class="text-sm font-extrabold tabular-nums"
                                    [class.text-rose-600]="wo.age_days >= 60"
                                    [class.text-slate-800]="wo.age_days < 60"
                                  >
                                    {{ wo.age_days }}d
                                  </div>
                                </div>

                                <div class="flex items-center justify-between text-xs">
                                  <span class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    Unit
                                  </span>
                                  <span class="font-semibold text-slate-800">{{ wo.property_code }}</span>
                                </div>
                              </bm-record-card>
                            }
                          </div>
                        }
                      </div>
                    </div>
                  </div>
                }
              </div>
            </section>
          } @placeholder {
            <div aria-hidden="true"></div>
          }
        }

        <!-- REPORT AUTHORITY & DATA BASIS + ACCOUNTING AUDIT NOTE BANNER -->
        @defer (on viewport) {
          <!-- REPORT AUTHORITY & DATA BASIS -->
          <section
            class="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/50 via-white to-slate-50 p-5 sm:p-6 shadow-2xs"
          >
            <div class="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
              <div class="flex items-start gap-3">
                <div
                  class="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 12c0 5.591 3.824 10.291 9 11.622C17.176 22.291 21 17.591 21 12c0-1.04-.133-2.049-.382-3.016z"
                    />
                  </svg>
                </div>
                <div>
                  <div class="flex flex-wrap items-center gap-2">
                    <h2 class="text-sm font-extrabold text-slate-900">Authoritative ERP snapshot</h2>
                    <span
                      class="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800"
                    >
                      Deterministic analysis
                    </span>
                  </div>
                  <p class="text-xs leading-relaxed text-slate-600 mt-1 max-w-3xl">
                    This is not a free-form generative-AI answer. The figures are calculated by the
                    backend from records available to your current branch context; findings are
                    triggered by documented business rules and can be traced back to ERP records.
                  </p>
                </div>
              </div>

              <div class="flex flex-wrap gap-2 lg:max-w-sm lg:justify-end">
                <span class="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-bold text-slate-600">
                  {{ report()!.scope.label }}
                </span>
                <span class="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-bold text-slate-600">
                  Posted transactions
                </span>
                <span class="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-bold text-slate-600">
                  Review before statutory use
                </span>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5 pt-4 border-t border-slate-200/70">
              <div>
                <h3 class="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                  Included source records
                </h3>
                <ul class="mt-2 space-y-1.5 text-xs text-slate-700">
                  <li class="flex gap-2"><span class="text-emerald-600" aria-hidden="true">•</span>Posted inward and outward account transactions</li>
                  <li class="flex gap-2"><span class="text-emerald-600" aria-hidden="true">•</span>Tenant and owner installment schedules and allocations</li>
                  <li class="flex gap-2"><span class="text-emerald-600" aria-hidden="true">•</span>Active properties, occupancy links, and agreement dates</li>
                </ul>
              </div>
              <div>
                <h3 class="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                  Interpretation guardrails
                </h3>
                <ul class="mt-2 space-y-1.5 text-xs text-slate-700">
                  <li class="flex gap-2"><span class="text-amber-600" aria-hidden="true">•</span>Leakage findings are alerts for review, not confirmed fraud</li>
                  <li class="flex gap-2"><span class="text-amber-600" aria-hidden="true">•</span>Operational result is income less cost captured in this ERP</li>
                  <li class="flex gap-2"><span class="text-amber-600" aria-hidden="true">•</span>Use linked source records and the accounting note for final decisions</li>
                </ul>
              </div>
            </div>
          </section>

          <!-- 6. ACCOUNTING AUDIT NOTE BANNER -->
          <div
            class="rounded-2xl border-l-4 border-amber-500 bg-amber-50/70 p-5 border border-amber-200/60 shadow-2xs flex items-start gap-4"
          >
            <div
              class="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5"
              aria-hidden="true"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <div class="text-xs text-slate-700 leading-relaxed font-medium">
              <span class="font-bold text-amber-900 block mb-0.5">
                Accounting Audit Disclosure &amp; Basis of Computation
              </span>
              <p>{{ report()!.accounting_note }}</p>
            </div>
          </div>
        } @placeholder {
          <div aria-hidden="true"></div>
        }
      }
    </div>
  `,
})
export class IntelligentReportComponent implements OnInit {
  readonly formatDate = formatUaeDate;
  private readonly api = inject(IntelligentReportApiService);
  private readonly auth = inject(AuthService);
  private readonly branchContext = inject(BranchContextService);
  private readonly toast = inject(BmToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new Subject<void>();

  readonly report = signal<IntelligentReportData | null>(null);
  readonly loading = signal(false);
  readonly downloadingPdf = signal(false);
  readonly error = signal<string | null>(null);
  readonly dateRangeError = signal<string | null>(null);
  readonly activeSkill = signal<SkillTab>('all');

  period: IntelligentReportPeriod = 'this_month';
  scope: IntelligentReportScope = 'branch';
  dateFrom = '';
  dateTo = '';

  readonly isSuperAdmin = this.auth.isSuperAdmin;
  readonly Number = Number;
  readonly Math = Math;

  readonly collectionsAgingMax = computed(() => {
    const buckets = this.report()?.zaakiy?.skills.collections.aging || [];
    return Math.max(1, ...buckets.map((row) => Number(row.amount) || 0));
  });

  readonly maintenanceAgingMax = computed(() => {
    const buckets = this.report()?.zaakiy?.skills.maintenance.aging || [];
    return Math.max(1, ...buckets.map((row) => row.count || 0));
  });

  readonly skillTabs: Array<{ key: SkillTab; label: string }> = [
    { key: 'all', label: 'All Skills' },
    { key: 'collections', label: 'Collections' },
    { key: 'vacancy', label: 'Vacancy & Leasing' },
    { key: 'agreement_risk', label: 'Agreement Risk' },
    { key: 'renewals', label: 'Renewals (60d)' },
    { key: 'maintenance', label: 'Maintenance' },
  ];

  private readonly validPeriods: IntelligentReportPeriod[] = [
    'this_month',
    'last_month',
    'last_3_months',
    'last_6_months',
    'last_12_months',
    'this_year',
    'custom',
  ];

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    const requestedPeriod = qp.get('period') as IntelligentReportPeriod | null;
    if (requestedPeriod && this.validPeriods.includes(requestedPeriod)) {
      this.period = requestedPeriod;
    }
    const from = qp.get('date_from');
    const to = qp.get('date_to');
    if (from) this.dateFrom = from;
    if (to) this.dateTo = to;
    if (qp.get('scope') === 'overall' && this.isSuperAdmin()) {
      this.scope = 'overall';
    }

    merge(this.reload$, this.branchContext.branchChanged$)
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          this.error.set(null);
          return this.api
            .get({
              period: this.period,
              scope: this.scope,
              date_from: this.dateFrom || undefined,
              date_to: this.dateTo || undefined,
            })
            .pipe(
              catchError(() => {
                this.error.set('Unable to load the Intelligent Report.');
                this.report.set(null);
                this.loading.set(false);
                return of(null);
              }),
            );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((response) => {
        if (response) {
          this.report.set(response.data);
          this.loading.set(false);
        }
      });

    this.load();
  }

  askZaakiy(prompt: string): void {
    this.router.navigate(['/app/zaakiy'], { queryParams: { q: prompt } });
  }

  askPeriodBriefing(): void {
    const current = this.report();
    const prompt = current
      ? `Give me a management briefing and highlight risks for ${current.period.from} to ${current.period.to}`
      : 'Give me a management briefing for this branch';
    this.askZaakiy(prompt);
  }

  formatDelta(item: ZaakiyPeriodComparison): string {
    if (item.direction === 'unchanged') return '0%';
    if (item.percentage_delta !== null) {
      const sign = item.percentage_delta > 0 ? '+' : '';
      return `${sign}${item.percentage_delta}%`;
    }
    const sign = item.absolute_delta > 0 ? '+' : '';
    return item.unit === 'AED'
      ? `${sign}${formatMoney(item.absolute_delta)} AED`
      : `${sign}${item.absolute_delta}`;
  }

  isPositiveDelta(item: ZaakiyPeriodComparison): boolean {
    if (item.metric === 'financials.operating_cost') {
      return item.direction === 'decrease';
    }
    return item.direction === 'increase';
  }

  formatSignal(code: string): string {
    return code
      .toLowerCase()
      .replaceAll('_', ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }

  formatSignalsList(codes: string[]): string {
    return codes
      .slice(0, 3)
      .map((code) => this.formatSignal(code))
      .join(' · ');
  }

  collectionsAgingPercent(amount: string): number {
    return Math.min(100, ((Number(amount) || 0) / this.collectionsAgingMax()) * 100);
  }

  maintenanceAgingPercent(count: number): number {
    return Math.min(100, (count / this.maintenanceAgingMax()) * 100);
  }

  periodChanged(): void {
    this.dateRangeError.set(null);
    if (this.period !== 'custom') {
      this.dateFrom = '';
      this.dateTo = '';
    }
  }

  private validateDateRange(): boolean {
    if (this.period === 'custom') {
      if (!this.dateFrom || !this.dateTo) {
        this.dateRangeError.set('Please select both From Date and To Date for a custom range.');
        return false;
      }
      if (this.dateFrom > this.dateTo) {
        this.dateRangeError.set('From Date must be on or before To Date.');
        return false;
      }
    }
    this.dateRangeError.set(null);
    return true;
  }

  load(): void {
    if (!this.validateDateRange()) return;
    this.reload$.next();
  }

  download(): void {
    if (!this.validateDateRange() || this.downloadingPdf()) return;
    this.downloadingPdf.set(true);
    this.api
      .pdf({
        period: this.period,
        scope: this.scope,
        date_from: this.dateFrom || undefined,
        date_to: this.dateTo || undefined,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = 'BM-Intelligent-Report.pdf';
          anchor.click();
          URL.revokeObjectURL(url);
          this.downloadingPdf.set(false);
          this.toast.success('PDF report exported');
        },
        error: () => {
          this.downloadingPdf.set(false);
          this.toast.error('PDF export failed', 'Unable to generate the PDF report.');
        },
      });
  }

  number(key: string): number {
    return Number(this.report()?.summary[key] ?? 0);
  }
}
