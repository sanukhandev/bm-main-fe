import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { BmLoadingService } from '../services/bm-loading.service';
import { BranchContextService } from '../branch-context/branch-context.service';
import { Branch } from '../branch-context/branch.models';
import { BmFooterComponent } from '../../shared/components/bm-footer/bm-footer.component';
import { BmToastOutletComponent } from '../../shared/components/bm-toast/bm-toast-outlet.component';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { UserActivityService } from '../api/user-activity.service';
import { LayoutMegaMenuComponent, MegaMenuTab } from './layout-mega-menu.component';
import { LayoutSpotlightComponent, PageSearchItem } from './layout-spotlight.component';
import { LayoutMobileDrawerComponent } from './layout-mobile-drawer.component';

export type { MegaMenuTab, PageSearchItem };

@Component({
  selector: 'bm-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    BmFooterComponent,
    BmToastOutletComponent,
    LayoutMegaMenuComponent,
    LayoutSpotlightComponent,
    LayoutMobileDrawerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="h-dvh w-full max-w-full flex flex-col overflow-hidden bg-[#F8FAFC] relative font-sans text-[#0F172A]"
    >
      <!-- Global Top Loading Progress Bar -->
      @if (loadingService.isLoading()) {
        <div
          class="fixed top-0 left-0 right-0 z-[100] h-1 bg-slate-900/10 backdrop-blur-xs overflow-hidden print:hidden"
        >
          <div
            class="h-full bg-gradient-to-r from-emerald-500 via-emerald-600 to-slate-900 animate-bm-top-loader shadow-[0_0_10px_rgba(16,185,129,0.5)] w-full"
          ></div>
        </div>
      }

      <!-- TOP NAVIGATION BAR (Desktop & Mobile Header) -->
      <header
        class="h-[70px] shrink-0 border-b border-[#E2E8F0] bg-white px-3 sm:px-4 md:px-6 xl:px-8 flex items-center justify-between z-40 relative shadow-2xs max-w-full select-none print:hidden"
      >
        <!-- LEFT: BRANDING MONOGRAM & TITLE (WITH LOGO BRANCH SWITCHER) -->
        <div class="flex items-center gap-2 sm:gap-4 xl:gap-6 min-w-0 shrink-0">
          <div #logoBranchContainer class="relative flex items-center">
            <button
              type="button"
              (click)="toggleLogoBranchDropdown($event)"
              class="flex items-center gap-2.5 sm:gap-3 group shrink-0 text-left cursor-pointer p-1 -ml-1 rounded-xl hover:bg-slate-100/80 transition"
              [title]="
                availableBranches().length > 1
                  ? 'Click to switch operating branch'
                  : 'Baithul Madeena ERP'
              "
            >
              <div
                class="w-9 h-9 rounded-xl bg-[#0F172A] text-white flex items-center justify-center font-bold text-xs tracking-wider shadow-xs group-hover:scale-105 transition-transform shrink-0"
              >
                BM
              </div>
              <div class="hidden sm:block overflow-hidden whitespace-nowrap">
                <div
                  class="font-bold text-[#0F172A] tracking-tight text-sm leading-tight flex items-center gap-1.5"
                >
                  <span>Baithul Madeena</span>
                  @if (activeBranch()) {
                    <span
                      class="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 font-bold border border-emerald-200/60 uppercase tracking-wider flex items-center gap-1"
                    >
                      <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                      {{ activeBranch()?.code }}
                      @if (availableBranches().length > 1) {
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          class="h-3 w-3 text-emerald-600 transition-transform duration-200"
                          [class.rotate-180]="logoBranchDropdownOpen()"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M19 9l-7 7-7-7"
                          />
                        </svg>
                      }
                    </span>
                  }
                </div>
                <div
                  class="text-[10px] text-[#475569] font-semibold tracking-widest uppercase flex items-center gap-1"
                >
                  <span>Real Estate ERP</span>
                  @if (activeBranch() && availableBranches().length > 1) {
                    <span class="text-[9px] text-emerald-700 font-normal lowercase"
                      >• switch branch</span
                    >
                  }
                </div>
              </div>
            </button>

            <!-- Logo Branch Switcher Dropdown Popover -->
            @if (logoBranchDropdownOpen() && availableBranches().length > 1) {
              <div
                class="absolute top-12 left-0 z-50 w-64 bg-white border border-[#E2E8F0] rounded-2xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] p-2 animate-scale-up"
                (click)="$event.stopPropagation()"
              >
                <div
                  class="px-3 py-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between border-b border-slate-100 pb-2 mb-1"
                >
                  <span>Switch Operating Branch</span>
                  <span
                    class="text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.5 rounded text-[9px]"
                    >{{ availableBranches().length }} Active</span
                  >
                </div>
                <div class="space-y-1 max-h-60 overflow-y-auto">
                  @for (branch of availableBranches(); track branch.id) {
                    <button
                      type="button"
                      (click)="selectLogoBranch(branch)"
                      class="w-full text-left p-2.5 rounded-xl transition flex items-center justify-between cursor-pointer group"
                      [class.bg-emerald-50]="branch.id === activeBranch()?.id"
                      [class.border]="branch.id === activeBranch()?.id"
                      [class.border-emerald-200]="branch.id === activeBranch()?.id"
                      [class.hover:bg-slate-50]="branch.id !== activeBranch()?.id"
                    >
                      <div>
                        <div
                          class="text-xs font-bold text-slate-900 flex items-center gap-1.5 group-hover:text-emerald-800"
                        >
                          <span class="text-emerald-700 font-extrabold">[{{ branch.code }}]</span>
                          <span>{{ branch.name }}</span>
                        </div>
                        <div class="text-[10px] text-slate-600 font-medium mt-0.5">
                          {{ branch.currency_code || 'AED' }} • {{ branch.timezone || 'UAE' }}
                        </div>
                      </div>
                      @if (branch.id === activeBranch()?.id) {
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          class="h-4 w-4 text-emerald-600 shrink-0"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2.5"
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

          <!-- DESKTOP CENTER PRIMARY NAVIGATION LINKS -->
          <nav class="hidden xl:flex items-center gap-1 xl:gap-1.5 ml-1 xl:ml-4 shrink-0">
            <!-- Dashboard -->
            <a
              routerLink="/app/dashboard"
              routerLinkActive="bg-[#0F172A] text-white font-semibold shadow-xs"
              [routerLinkActiveOptions]="{ exact: true }"
              (click)="closeMegaMenu()"
              class="h-[38px] px-3 xl:px-4 rounded-full text-xs font-medium text-[#334155] hover:text-[#0F172A] hover:bg-slate-100 transition-all flex items-center gap-1"
            >
              Dashboard
            </a>

            <!-- Operations Mega Menu Trigger -->
            <button
              type="button"
              data-nav-section="operations"
              (click)="toggleMegaMenu('operations', $event)"
              [ngClass]="navButtonClasses('operations')"
              class="h-[38px] px-3.5 xl:px-4 rounded-full text-xs transition-all flex items-center gap-1 cursor-pointer"
            >
              <span>Operations</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-3.5 w-3.5 transition-transform duration-200"
                [class.rotate-180]="activeMegaMenu() === 'operations'"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </button>

            <!-- Agreements Mega Menu Trigger -->
            <button
              type="button"
              data-nav-section="agreements"
              (click)="toggleMegaMenu('agreements', $event)"
              [ngClass]="navButtonClasses('agreements')"
              class="h-[38px] px-3.5 xl:px-4 rounded-full text-xs transition-all flex items-center gap-1 cursor-pointer"
            >
              <span>Agreements</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-3.5 w-3.5 transition-transform duration-200"
                [class.rotate-180]="activeMegaMenu() === 'agreements'"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </button>

            <!-- Accounts Mega Menu Trigger (Permission-Gated) -->
            @if (canViewAccounts()) {
              <button
                type="button"
                data-nav-section="accounts"
                (click)="toggleMegaMenu('accounts', $event)"
                [ngClass]="navButtonClasses('accounts')"
                class="h-[38px] px-3.5 xl:px-4 rounded-full text-xs transition-all flex items-center gap-1 cursor-pointer"
              >
                <span>Accounts</span>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-3.5 w-3.5 transition-transform duration-200"
                  [class.rotate-180]="activeMegaMenu() === 'accounts'"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>
            }

            <!-- Reports Mega Menu Trigger -->
            <button
              type="button"
              data-nav-section="reports"
              (click)="toggleMegaMenu('reports', $event)"
              [ngClass]="navButtonClasses('reports')"
              class="h-[38px] px-3.5 xl:px-4 rounded-full text-xs transition-all flex items-center gap-1 cursor-pointer"
            >
              <span>Reports</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-3.5 w-3.5 transition-transform duration-200"
                [class.rotate-180]="activeMegaMenu() === 'reports'"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </button>

            <!-- Administration Mega Menu Trigger (Super Admin Only) -->
            @if (isSuperAdmin()) {
              <button
                type="button"
                data-nav-section="admin"
                (click)="toggleMegaMenu('admin', $event)"
                [ngClass]="navButtonClasses('admin')"
                class="h-[38px] px-3.5 xl:px-4 rounded-full text-xs transition-all flex items-center gap-1 cursor-pointer"
              >
                <span>Administration</span>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-3.5 w-3.5 transition-transform duration-200"
                  [class.rotate-180]="activeMegaMenu() === 'admin'"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>
            }
          </nav>
        </div>

        <!-- RIGHT: SPOTLIGHT SEARCH, HELP & SHORTCUTS POPOVER, USER CLUSTER & MOBILE TOGGLE -->
        <div class="flex items-center gap-1.5 sm:gap-2 xl:gap-3 shrink-0">
          <!-- Spotlight Search Trigger Pill -->
          <button
            type="button"
            (click)="openSearch()"
            aria-label="Open global search"
            title="Search Spotlight (Ctrl + K)"
            class="min-h-10 px-2.5 sm:px-3.5 rounded-full bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] text-[#334155] hover:text-[#0F172A] flex items-center gap-2 transition shrink-0 cursor-pointer shadow-2xs"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-4 w-4 text-[#047857] shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <span class="hidden sm:inline text-xs font-medium text-[#475569]">Search...</span>
            <kbd
              class="hidden md:inline-flex items-center rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#475569]"
              >Ctrl K</kbd
            >
          </button>

          <!-- Help, Shortcuts & Legal Popover Trigger -->
          <div #helpMenuContainer class="relative">
            <button
              type="button"
              (click)="toggleHelpMenu($event)"
              aria-label="Help, shortcuts & legal"
              [attr.aria-expanded]="helpMenuOpen()"
              title="Help, shortcuts & legal"
              [class.bg-[#0F172A]]="helpMenuOpen()"
              [class.text-white]="helpMenuOpen()"
              [class.border-[#0F172A]]="helpMenuOpen()"
              [class.bg-white]="!helpMenuOpen()"
              [class.text-[#334155]]="!helpMenuOpen()"
              [class.border-[#E2E8F0]]="!helpMenuOpen()"
              class="min-w-10 min-h-10 rounded-full border hover:text-[#0F172A] hover:bg-slate-50 flex items-center justify-center transition shrink-0 cursor-pointer shadow-2xs"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="1.75"
                  d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093V14m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </button>

            <!-- Help & Shortcuts Popover Panel -->
            @if (helpMenuOpen()) {
              <div
                class="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-16 sm:top-12 z-50 sm:w-64 bg-white border border-[#E2E8F0] rounded-2xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] p-2 animate-fade-in space-y-0.5"
                (click)="$event.stopPropagation()"
              >
                <div
                  class="px-3 py-1.5 text-[10px] font-bold text-[#475569] uppercase tracking-wider"
                >
                  Help &amp; Shortcuts
                </div>

                <!-- Keyboard Shortcuts -->
                <button
                  type="button"
                  (click)="openShortcutHelpFromMenu()"
                  class="w-full text-left group flex items-center justify-between gap-2.5 p-2 rounded-xl hover:bg-slate-50 transition cursor-pointer"
                >
                  <div class="flex items-center gap-2.5">
                    <div
                      class="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        class="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.75"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      >
                        <rect x="2" y="4" width="20" height="16" rx="2" />
                        <path
                          d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M6 12h.01M10 12h.01M14 12h.01M18 12h.01M7 16h10"
                        />
                      </svg>
                    </div>
                    <div>
                      <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#047857]">
                        Keyboard Shortcuts
                      </div>
                      <div class="text-[10px] text-[#475569]">Navigation &amp; quick keys</div>
                    </div>
                  </div>
                  <kbd
                    class="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#475569]"
                    >?</kbd
                  >
                </button>

                <!-- About Application -->
                <a
                  routerLink="/app/about"
                  (click)="closeHelpMenu()"
                  class="group flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 transition"
                >
                  <div
                    class="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-4 w-4"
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
                  <div>
                    <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#047857]">
                      About Application
                    </div>
                    <div class="text-[10px] text-[#475569]">System overview &amp; developer info</div>
                  </div>
                </a>

                <!-- FAQ & User Guide -->
                <a
                  routerLink="/app/faq"
                  (click)="closeHelpMenu()"
                  class="group flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 transition"
                >
                  <div
                    class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093V14m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </div>
                  <div>
                    <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#047857]">
                      FAQ &amp; User Guide
                    </div>
                    <div class="text-[10px] text-[#475569]">System operations &amp; answers</div>
                  </div>
                </a>

                <div class="border-t border-slate-100 my-1"></div>

                <div
                  class="px-3 py-1.5 text-[10px] font-bold text-[#475569] uppercase tracking-wider"
                >
                  Legal Documents
                </div>

                <!-- Terms of Use -->
                <a
                  routerLink="/app/privacy-terms"
                  [queryParams]="{ tab: 'terms' }"
                  (click)="closeHelpMenu()"
                  class="group flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 transition"
                >
                  <div
                    class="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                  </div>
                  <div>
                    <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#047857]">
                      Terms of Use
                    </div>
                    <div class="text-[10px] text-[#475569]">Enterprise license &amp; terms</div>
                  </div>
                </a>

                <!-- Privacy Policy -->
                <a
                  routerLink="/app/privacy-terms"
                  [queryParams]="{ tab: 'privacy' }"
                  (click)="closeHelpMenu()"
                  class="group flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 transition"
                >
                  <div
                    class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                      />
                    </svg>
                  </div>
                  <div>
                    <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#047857]">
                      Privacy Policy
                    </div>
                    <div class="text-[10px] text-[#475569]">UAE Data protection policy</div>
                  </div>
                </a>

                <!-- All Legal Docs -->
                <a
                  routerLink="/app/privacy-terms"
                  [queryParams]="{ tab: 'all' }"
                  (click)="closeHelpMenu()"
                  class="group flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 transition"
                >
                  <div
                    class="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                      />
                    </svg>
                  </div>
                  <div>
                    <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#047857]">
                      All Legal Documents
                    </div>
                    <div class="text-[10px] text-[#475569]">Full legal suite &amp; printable</div>
                  </div>
                </a>
              </div>
            }
          </div>

          <!-- User Avatar & Logout Cluster -->
          <div class="flex items-center gap-2.5 pl-1 border-l border-[#E2E8F0]">
            <div
              [title]="user()?.name || 'User'"
              class="w-9 h-9 rounded-full bg-[#0F172A] text-white font-semibold text-xs flex items-center justify-center shrink-0 shadow-xs select-none"
            >
              {{ userInitials() }}
            </div>

            <div class="hidden xl:block text-left overflow-hidden whitespace-nowrap">
              <div class="text-xs font-semibold text-[#0F172A] truncate max-w-[110px]">
                {{ user()?.name }}
              </div>
              <div class="text-[10px] text-[#475569] font-medium capitalize truncate">
                {{ primaryRole() }}
              </div>
            </div>

            <button
              type="button"
              (click)="logout()"
              title="Sign Out"
              aria-label="Sign out"
              class="text-[#475569] hover:text-red-600 p-1.5 rounded-lg hover:bg-slate-100 transition shrink-0 cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="1.75"
                  d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                />
              </svg>
            </button>
          </div>

          <!-- Mobile Navigation Toggle Button (< 1280px) -->
          <button
            type="button"
            aria-label="Open navigation menu"
            (click)="toggleMobileDrawer()"
            class="xl:hidden text-[#334155] hover:text-[#0F172A] p-1.5 rounded-lg hover:bg-slate-100 transition cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>
        </div>
      </header>

      <!-- MAIN WORKSPACE CONTENT AREA -->
      <main
        #mainScroll
        class="flex-1 flex flex-col h-full min-w-0 max-w-full bg-[#F8FAFC] overflow-y-auto overflow-x-hidden"
      >
        <div class="flex-1 max-w-[1740px] w-full mx-auto px-3 sm:px-6 md:px-8 py-4 sm:py-6">
          <router-outlet></router-outlet>
        </div>

        <!-- Application Common Footer -->
        <div class="shrink-0 border-t border-[#E2E8F0] bg-white print:hidden">
          @defer (on viewport) {
            <bm-footer></bm-footer>
          } @placeholder {
            <div aria-hidden="true"></div>
          }
        </div>
      </main>

      <!-- KEYBOARD SHORTCUTS DIALOG -->
      @if (shortcutHelpOpen()) {
        <div
          class="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-[1px] flex items-center justify-center p-4 print:hidden"
          (click)="closeShortcutHelp()"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortcut-help-title"
            class="w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_16px_40px_rgba(15,23,42,0.18)] animate-fade-in"
            (click)="$event.stopPropagation()"
          >
            <div class="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 id="shortcut-help-title" class="text-sm font-bold text-[#0F172A]">
                  Keyboard shortcuts
                </h2>
                <p class="mt-1 text-[11px] text-[#475569]">Move around Baithul Madeena faster.</p>
              </div>
              <button
                type="button"
                aria-label="Close keyboard shortcuts"
                (click)="closeShortcutHelp()"
                class="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <div class="space-y-2 text-xs">
              <div class="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                <span class="text-slate-700">Open global search</span>
                <kbd
                  class="rounded border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-600"
                  >Ctrl K</kbd
                >
              </div>
              <div class="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                <span class="text-slate-700">Search focused list</span>
                <kbd
                  class="rounded border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-600"
                  >/</kbd
                >
              </div>
              <div class="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                <span class="text-slate-700">Open Zaakiy AI</span>
                <kbd
                  class="rounded border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-600"
                  >Ctrl /</kbd
                >
              </div>
              <div class="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                <span class="text-slate-700">Toggle shortcuts help</span>
                <kbd
                  class="rounded border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-600"
                  >?</kbd
                >
              </div>
              <div class="grid grid-cols-2 gap-2 pt-1">
                @for (shortcut of pageShortcuts; track shortcut.key) {
                  <div
                    class="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2"
                  >
                    <span class="truncate text-slate-600">{{ shortcut.label }}</span>
                    <kbd
                      class="shrink-0 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600"
                      >Alt {{ shortcut.key }}</kbd
                    >
                  </div>
                }
              </div>
            </div>
          </section>
        </div>
      }

      <!-- EXTRACTED OVERLAYS: SPOTLIGHT, MEGA MENU, MOBILE DRAWER -->
      @defer (when isSearchOpen(); prefetch on idle) {
        <bm-layout-spotlight
          [isOpen]="isSearchOpen()"
          [isSuperAdmin]="isSuperAdmin()"
          [canViewAccounts]="canViewAccounts()"
          [canViewAudit]="canViewAudit()"
          (closed)="closeSearch()"
        />
      }

      @defer (when activeMegaMenu() !== null; prefetch on idle) {
        <bm-layout-mega-menu
          [activeTab]="activeMegaMenu()"
          [isSuperAdmin]="isSuperAdmin()"
          [canViewAccounts]="canViewAccounts()"
          [canViewAudit]="canViewAudit()"
          (closed)="closeMegaMenu()"
        />
      }

      @defer (when mobileDrawerOpen()) {
        <bm-layout-mobile-drawer
          [isOpen]="mobileDrawerOpen()"
          [userName]="user()?.name || ''"
          [isSuperAdmin]="isSuperAdmin()"
          [canViewAccounts]="canViewAccounts()"
          [canViewAudit]="canViewAudit()"
          [activeBranchName]="activeBranch()?.name || ''"
          [activeBranchCode]="activeBranch()?.code || ''"
          [canSwitchBranch]="availableBranches().length > 1"
          (closed)="closeMobileDrawer()"
          (openSearch)="openSearch()"
          (switchBranch)="openLogoBranchDropdown()"
          (logout)="logout()"
        />
      }

      <!-- GLOBAL TOAST & CONFIRM DIALOG OUTLET -->
      <bm-toast-outlet class="print:hidden" />

      <!-- RIGHT BOTTOM FLOATING WIDGET (Zaakiy AI Assistant) -->
      @if (!isZaakiyRoute()) {
        <button
          type="button"
          data-zaakiy-fab
          (click)="openZaakiy()"
          title="Zaakiy AI Assistant (Ctrl + /)"
          class="fixed bottom-5 right-5 z-40 h-11 px-4 rounded-full bg-[#0F172A] hover:bg-[#1E293B] text-white shadow-[0_10px_30px_rgba(15,23,42,0.25)] border border-slate-700/60 flex items-center gap-2.5 cursor-pointer transition-all duration-200 hover:scale-105 group select-none print:hidden"
        >
          <div
            class="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 group-hover:rotate-12 transition-transform"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M13 10V3L4 14h7v7l9-11h-7z"
              />
            </svg>
          </div>
          <span class="text-xs font-bold tracking-wide">Zaakiy AI</span>
          <span
            class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]"
          ></span>
        </button>
      }
    </div>
  `,
})
export class LayoutComponent {
  private readonly activity = inject(UserActivityService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly elementRef = inject(ElementRef);
  private readonly branchContext = inject(BranchContextService);
  private readonly toast = inject(BmToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly loadingService = inject(BmLoadingService);

  @ViewChild('mainScroll') mainScrollRef?: ElementRef<HTMLElement>;
  @ViewChild('helpMenuContainer') helpMenuContainerRef?: ElementRef<HTMLElement>;
  @ViewChild('logoBranchContainer') logoBranchContainerRef?: ElementRef<HTMLElement>;

  readonly user = this.authService.currentUser;
  readonly isSuperAdmin = this.authService.isSuperAdmin;
  readonly canViewAccounts = computed(() => this.authService.hasPermission('accounts.view'));
  readonly canViewAudit = computed(() => this.authService.hasPermission('audit.view'));
  readonly hasPermission = (permission: string): boolean => this.authService.hasPermission(permission);

  readonly activeBranch = this.branchContext.activeBranch;
  readonly availableBranches = this.branchContext.availableBranches;

  readonly currentUrl = signal(this.router.url);
  private lastPathname = this.extractPathname(this.router.url);

  readonly activeNavSection = computed<MegaMenuTab>(() => {
    const url = this.currentUrl();
    if (
      url.startsWith('/app/customers') ||
      url.startsWith('/app/properties') ||
      url.startsWith('/app/maintenance') ||
      url.startsWith('/app/billing')
    ) {
      return 'operations';
    }
    if (url.startsWith('/app/owner-agreements') || url.startsWith('/app/tenant-agreements')) {
      return 'agreements';
    }
    if (url.startsWith('/app/accounts')) {
      return 'accounts';
    }
    if (url.startsWith('/app/reports')) {
      return 'reports';
    }
    if (url.startsWith('/app/administration')) {
      return 'admin';
    }
    return null;
  });

  readonly isZaakiyRoute = computed(() => this.currentUrl().startsWith('/app/zaakiy'));

  readonly userInitials = computed(() => {
    const name = this.user()?.name || '';
    return (
      name
        .split(' ')
        .filter(Boolean)
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase() || 'BM'
    );
  });

  readonly primaryRole = computed(() => {
    const roles = this.user()?.roles || [];
    if (roles.includes('super_admin')) return 'Super Admin';
    if (roles.includes('branch_admin')) return 'Branch Admin';
    return roles[0] || 'User';
  });

  readonly logoBranchDropdownOpen = signal(false);
  readonly activeMegaMenu = signal<MegaMenuTab>(null);
  readonly mobileDrawerOpen = signal(false);
  readonly shortcutHelpOpen = signal(false);
  readonly helpMenuOpen = signal(false);
  readonly isSearchOpen = signal(false);

  readonly pageShortcuts = [
    { key: '1', label: 'Dashboard' },
    { key: '2', label: 'Owners' },
    { key: '3', label: 'Tenants' },
    { key: '4', label: 'Properties' },
    { key: '5', label: 'Owner agreements' },
    { key: '6', label: 'Tenant agreements' },
    { key: '7', label: 'Accounts' },
    { key: '8', label: 'Reports' },
  ] as const;

  constructor() {
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.loadingService.setRouteLoading(true);
        this.activity.cancelPendingPageView();
        this.closeMegaMenu();
        this.closeSearch();
        this.closeShortcutHelp();
        this.closeHelpMenu();
        this.closeLogoBranchDropdown();
      } else if (
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError
      ) {
        this.loadingService.setRouteLoading(false);
        if (event instanceof NavigationEnd) {
          this.currentUrl.set(event.urlAfterRedirects);
          const nextPathname = this.extractPathname(event.urlAfterRedirects);
          if (nextPathname !== this.lastPathname) {
            this.lastPathname = nextPathname;
            if (this.mainScrollRef?.nativeElement) {
              this.mainScrollRef.nativeElement.scrollTop = 0;
            }
          }
          if (event.urlAfterRedirects.startsWith('/app/')) {
            this.activity.trackPageView(event.urlAfterRedirects);
          }
        }
      }
    });

    this.destroyRef.onDestroy(() => {
      this.activity.cancelPendingPageView();
    });
  }

  navButtonClasses(section: Exclude<MegaMenuTab, null>): string {
    if (this.activeMegaMenu() === section) {
      return 'bg-[#0F172A] text-white font-semibold border border-transparent';
    }
    if (this.activeNavSection() === section) {
      return 'bg-emerald-50 text-emerald-800 border border-emerald-200/80 font-semibold';
    }
    return 'text-[#334155] hover:text-[#0F172A] hover:bg-slate-100 border border-transparent font-medium';
  }

  toggleLogoBranchDropdown(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    if (this.availableBranches().length <= 1) {
      this.router.navigate(['/app/dashboard']);
      return;
    }
    const next = !this.logoBranchDropdownOpen();
    this.closeMegaMenu();
    this.closeSearch();
    this.closeShortcutHelp();
    this.closeHelpMenu();
    this.logoBranchDropdownOpen.set(next);
  }

  openLogoBranchDropdown(): void {
    if (this.availableBranches().length <= 1) {
      return;
    }
    this.closeMegaMenu();
    this.closeSearch();
    this.closeShortcutHelp();
    this.closeHelpMenu();
    this.logoBranchDropdownOpen.set(true);
  }

  closeLogoBranchDropdown(): void {
    this.logoBranchDropdownOpen.set(false);
  }

  selectLogoBranch(branch: Branch): void {
    if (branch.id === this.activeBranch()?.id) {
      this.closeLogoBranchDropdown();
      return;
    }
    this.branchContext.setActiveBranch(branch);
    this.closeLogoBranchDropdown();
    this.toast.success('Operating branch switched', branch.name);
  }

  toggleMegaMenu(tab: MegaMenuTab, event: Event): void {
    event.stopPropagation();
    if (this.activeMegaMenu() === tab) {
      this.activeMegaMenu.set(null);
    } else {
      this.activeMegaMenu.set(tab);
      this.closeSearch();
      this.closeHelpMenu();
      this.closeLogoBranchDropdown();
    }
  }

  closeMegaMenu(): void {
    this.activeMegaMenu.set(null);
  }

  toggleHelpMenu(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    const next = !this.helpMenuOpen();
    this.closeMegaMenu();
    this.closeSearch();
    this.closeShortcutHelp();
    this.closeLogoBranchDropdown();
    this.helpMenuOpen.set(next);
  }

  closeHelpMenu(): void {
    this.helpMenuOpen.set(false);
  }

  openShortcutHelpFromMenu(): void {
    this.closeHelpMenu();
    this.shortcutHelpOpen.set(true);
  }

  toggleShortcutHelp(): void {
    this.shortcutHelpOpen.update((open) => !open);
    this.closeMegaMenu();
    this.closeSearch();
    this.closeHelpMenu();
    this.closeLogoBranchDropdown();
  }

  closeShortcutHelp(): void {
    this.shortcutHelpOpen.set(false);
  }

  toggleMobileDrawer(): void {
    this.mobileDrawerOpen.update((v) => !v);
  }

  closeMobileDrawer(): void {
    this.mobileDrawerOpen.set(false);
  }

  openSearch(): void {
    this.isSearchOpen.set(true);
    this.closeMegaMenu();
    this.closeHelpMenu();
    this.closeShortcutHelp();
    this.closeLogoBranchDropdown();
  }

  closeSearch(): void {
    this.isSearchOpen.set(false);
  }

  @HostListener('window:keydown', ['$event'])
  onWindowKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const isInput =
      !!target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

    const key = event.key.toLowerCase();
    const shortcutRoutes: Record<string, string> = {
      '1': '/app/dashboard',
      '2': '/app/customers/owners',
      '3': '/app/customers/tenants',
      '4': '/app/properties',
      '5': '/app/owner-agreements',
      '6': '/app/tenant-agreements',
      '7': '/app/accounts/dashboard',
      '8': '/app/reports/owner-agreements',
    };

    if (event.altKey && !event.ctrlKey && !event.metaKey && shortcutRoutes[key]) {
      if (key === '7' && !this.canViewAccounts()) {
        return;
      }
      event.preventDefault();
      this.closeSearch();
      this.closeShortcutHelp();
      this.router.navigateByUrl(shortcutRoutes[key]);
    } else if ((event.ctrlKey || event.metaKey) && key === 'k') {
      event.preventDefault();
      this.openSearch();
    } else if ((event.ctrlKey || event.metaKey) && key === '/') {
      event.preventDefault();
      this.openZaakiy();
    } else if (event.key === '?' && !isInput && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      this.toggleShortcutHelp();
    } else if (event.key === '/' && !isInput && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      const pageSearch =
        this.mainScrollRef?.nativeElement.querySelector<HTMLInputElement>('bm-search-input input');
      if (pageSearch) {
        pageSearch.focus();
        pageSearch.select();
      } else {
        this.openSearch();
      }
    }
  }

  @HostListener('document:keydown.escape')
  onEscapePress(): void {
    this.closeMegaMenu();
    this.closeMobileDrawer();
    this.closeSearch();
    this.closeShortcutHelp();
    this.closeHelpMenu();
    this.closeLogoBranchDropdown();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as Node;
    const download = (event.target as Element | null)?.closest(
      'a[download]',
    ) as HTMLAnchorElement | null;
    if (download) {
      this.activity.track('downloaded', this.router.url, { filename: download.download });
    }

    if (
      this.logoBranchDropdownOpen() &&
      this.logoBranchContainerRef &&
      !this.logoBranchContainerRef.nativeElement.contains(target)
    ) {
      this.closeLogoBranchDropdown();
    }

    if (
      this.helpMenuOpen() &&
      this.helpMenuContainerRef &&
      !this.helpMenuContainerRef.nativeElement.contains(target)
    ) {
      this.closeHelpMenu();
    }

    if (!this.elementRef.nativeElement.contains(target)) {
      this.closeMegaMenu();
      this.closeSearch();
      this.closeShortcutHelp();
      this.closeHelpMenu();
      this.closeLogoBranchDropdown();
    }
  }

  @HostListener('window:beforeprint')
  onPrint(): void {
    this.activity.track('printed', this.router.url);
  }

  logout(): void {
    this.authService.logout().subscribe();
  }

  openZaakiy(): void {
    this.router.navigate(['/app/zaakiy']);
  }

  private extractPathname(url: string): string {
    return url.split('?')[0].split('#')[0];
  }
}
