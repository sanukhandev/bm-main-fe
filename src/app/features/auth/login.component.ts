import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { BmFooterComponent } from '../../shared/components/bm-footer/bm-footer.component';
import { BmToastOutletComponent } from '../../shared/components/bm-toast/bm-toast-outlet.component';

@Component({
  selector: 'bm-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, BmFooterComponent, BmToastOutletComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <bm-toast-outlet />

    <div
      class="h-dvh min-h-dvh w-full bg-[#0F172A] bg-[radial-gradient(circle_at_85%_85%,rgba(16,185,129,0.16),transparent_48%)] flex items-center justify-center p-4 sm:p-6 lg:p-12 relative overflow-y-auto overflow-x-hidden"
    >
      <!-- Subtle Architectural Dot Matrix Pattern Overlay -->
      <div
        aria-hidden="true"
        class="fixed inset-0 bg-[radial-gradient(rgba(255,255,255,0.07)_1.5px,transparent_1.5px)] [background-size:24px_24px] pointer-events-none opacity-60 z-0"
      ></div>

      <!-- Subtle Structural Grid Line Overlay -->
      <div
        aria-hidden="true"
        class="fixed inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:48px_48px] pointer-events-none opacity-50 z-0"
      ></div>

      <!-- Background Ambient Glow Accents -->
      <div
        aria-hidden="true"
        class="fixed -top-32 -left-32 w-96 h-96 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none z-0"
      ></div>
      <div
        aria-hidden="true"
        class="fixed -bottom-32 -right-32 w-96 h-96 rounded-full bg-emerald-600/15 blur-3xl pointer-events-none z-0"
      ></div>

      <!-- Subtle Bottom Ambient Fluid Wave Silhouette -->
      <div
        aria-hidden="true"
        class="fixed bottom-0 inset-x-0 h-64 pointer-events-none overflow-hidden opacity-20 z-0"
      >
        <svg
          aria-hidden="true"
          class="absolute bottom-0 w-full h-full text-emerald-500/40 animate-wave-bottom-slow select-none"
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          fill="currentColor"
        >
          <path
            d="M0,45 C200,85 400,35 600,65 C800,25 1000,70 1200,40 C1300,25 1380,60 1440,50 L1440,120 L0,120 Z"
          ></path>
        </svg>
      </div>

      <!-- Main Login Container Panel -->
      <div
        class="max-w-[1120px] w-full my-auto lg:min-h-[640px] bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] z-10"
      >
        <!-- Left Branding Panel (Desktop & Tablet) -->
        <div
          class="hidden lg:flex p-10 xl:p-14 flex-col justify-between relative overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#064E3B] to-[#022C22] text-white select-none"
        >
          <!-- Faint Structural Grid Overlay & Radial Highlight -->
          <div
            aria-hidden="true"
            class="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(16,185,129,0.22),transparent_55%)] pointer-events-none"
          ></div>
          <div
            aria-hidden="true"
            class="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none"
          ></div>

          <!-- Top Brand Monogram -->
          <div class="z-10 flex items-center gap-3.5">
            <div
              class="w-10 h-10 rounded-lg bg-white text-[#047857] flex items-center justify-center font-bold text-sm tracking-wider shadow-sm shrink-0"
            >
              BM
            </div>
            <div>
              <div class="font-bold text-white text-base tracking-tight leading-tight">
                Baithul Madeena
              </div>
              <div
                class="text-[10px] text-emerald-300 font-semibold uppercase tracking-widest mt-0.5"
              >
                Real Estate ERP
              </div>
            </div>
          </div>

          <!-- Middle Value Proposition -->
          <div class="z-10 my-auto py-8">
            <h1 class="text-[32px] leading-[1.2] font-semibold text-white tracking-tight mb-4">
              Multi-branch real estate operations.
            </h1>
            <p class="text-slate-200 text-sm leading-relaxed max-w-[380px] font-normal">
              Manage properties, agreements, customers, and financial operations with secure
              verified branch-level isolation.
            </p>

            <!-- Subtle Feature Tags -->
            <div class="mt-8 flex flex-wrap gap-2.5">
              <span
                class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-white backdrop-blur-sm"
              >
                <span aria-hidden="true" class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                Multi-branch Isolation
              </span>
              <span
                class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-white backdrop-blur-sm"
              >
                <span aria-hidden="true" class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                Secure ERP Workspace
              </span>
            </div>
          </div>

          <!-- Bottom Footer Info -->
          <div
            class="z-10 pt-6 border-t border-white/15 flex items-center justify-between text-xs text-emerald-200/90 font-medium"
          >
            <span>&copy; 2026 Baithul Madeena Real Estate</span>
            <span>Enterprise v2.5</span>
          </div>
        </div>

        <!-- Right Form Panel -->
        <div class="p-6 sm:p-10 lg:p-14 flex flex-col justify-center bg-white relative">
          <!-- Mobile Top Header Badge (Shown on small screens) -->
          <div class="lg:hidden flex items-center gap-3 mb-6 pb-5 border-b border-slate-200">
            <div
              class="w-10 h-10 rounded-lg bg-[#047857] text-white flex items-center justify-center font-bold text-sm shadow-sm shrink-0"
            >
              BM
            </div>
            <div>
              <div class="font-semibold text-[#0F172A] text-sm">Baithul Madeena</div>
              <div class="text-[10px] text-[#047857] font-semibold uppercase tracking-wider">
                Real Estate ERP
              </div>
            </div>
          </div>

          <!-- Form Inner Wrapper -->
          <div class="max-w-[400px] w-full mx-auto">
            <!-- Header Block -->
            <div class="mb-7">
              <h2 class="text-[28px] font-semibold text-[#0F172A] tracking-tight leading-tight">
                Sign In
              </h2>
              <p class="text-sm text-slate-600 mt-1.5 font-normal">
                Access your Baithul Madeena workspace.
              </p>
            </div>

            <!-- Session Expired Info Banner -->
            @if (sessionExpired()) {
              <div
                role="status"
                aria-live="polite"
                data-testid="session-expired-banner"
                class="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-3"
              >
                <svg
                  aria-hidden="true"
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-5 w-5 text-amber-600 shrink-0 mt-0.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <div class="leading-relaxed font-medium">
                  Your session has expired. Please sign in again.
                </div>
              </div>
            }

            <!-- Inline Auth Error Banner -->
            @if (errorMessage()) {
              <div
                role="alert"
                aria-live="assertive"
                class="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-3"
              >
                <svg
                  aria-hidden="true"
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-5 w-5 text-rose-600 shrink-0 mt-0.5"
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
                <div>
                  <div class="font-semibold text-rose-900 mb-0.5">Unable to sign in</div>
                  <div class="text-rose-800 leading-relaxed">
                    {{ errorMessage() }}
                  </div>
                </div>
              </div>
            }

            <!-- Form Body -->
            <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" class="space-y-5" novalidate>
              <!-- Email Input Field Group -->
              <div>
                <label
                  for="email-input"
                  class="block text-xs font-semibold uppercase tracking-[0.08em] text-[#334155] mb-2"
                >
                  Email Address
                </label>
                <div class="relative">
                  <div
                    aria-hidden="true"
                    class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500"
                  >
                    <svg
                      aria-hidden="true"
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
                        d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                      />
                    </svg>
                  </div>
                  <input
                    id="email-input"
                    type="email"
                    formControlName="email"
                    placeholder="name@company.com"
                    autocomplete="email"
                    aria-required="true"
                    [attr.aria-invalid]="isFieldInvalid('email')"
                    [attr.aria-describedby]="isFieldInvalid('email') ? 'email-error' : null"
                    class="bm-input !h-11 !pl-10 !pr-4 text-base sm:text-sm placeholder:text-slate-400"
                    [class.!border-rose-500]="isFieldInvalid('email')"
                  />
                </div>
                @if (isFieldInvalid('email')) {
                  <span
                    id="email-error"
                    class="text-xs font-medium text-rose-700 mt-1.5 block"
                  >
                    {{ emailErrorMessage() }}
                  </span>
                }
              </div>

              <!-- Password Input Field Group -->
              <div>
                <label
                  for="password-input"
                  class="block text-xs font-semibold uppercase tracking-[0.08em] text-[#334155] mb-2"
                >
                  Password
                </label>
                <div class="relative">
                  <div
                    aria-hidden="true"
                    class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500"
                  >
                    <svg
                      aria-hidden="true"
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
                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                      />
                    </svg>
                  </div>
                  <input
                    id="password-input"
                    [type]="showPassword() ? 'text' : 'password'"
                    formControlName="password"
                    placeholder="••••••••"
                    autocomplete="current-password"
                    aria-required="true"
                    [attr.aria-invalid]="isFieldInvalid('password')"
                    [attr.aria-describedby]="isFieldInvalid('password') ? 'password-error' : null"
                    class="bm-input !h-11 !pl-10 !pr-12 text-base sm:text-sm placeholder:text-slate-400"
                    [class.!border-rose-500]="isFieldInvalid('password')"
                  />

                  <!-- Password Show/Hide Toggle Button (44x44px touch target) -->
                  <button
                    type="button"
                    (click)="togglePasswordVisibility()"
                    [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                    [attr.aria-pressed]="showPassword()"
                    class="absolute inset-y-0 right-0 w-11 h-11 flex items-center justify-center rounded-r-lg text-slate-500 hover:text-[#0F172A] focus-visible:ring-2 focus-visible:ring-emerald-600/30 focus-visible:outline-none transition-colors cursor-pointer"
                  >
                    @if (showPassword()) {
                      <svg
                        aria-hidden="true"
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
                          d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858-5.908a10.124 10.124 0 012.122-.363c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21M3 3l18 18"
                        />
                      </svg>
                    } @else {
                      <svg
                        aria-hidden="true"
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
                          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          stroke-width="1.75"
                          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                        />
                      </svg>
                    }
                  </button>
                </div>
                @if (isFieldInvalid('password')) {
                  <span
                    id="password-error"
                    class="text-xs font-medium text-rose-700 mt-1.5 block"
                  >
                    Please enter your password.
                  </span>
                }
              </div>

              <!-- Primary Submit Button -->
              <button
                type="submit"
                [disabled]="isSubmitting()"
                class="bm-btn bm-btn-primary w-full !h-11 font-semibold shadow-sm active:scale-[0.99] mt-6"
              >
                @if (isSubmitting()) {
                  <svg
                    aria-hidden="true"
                    class="animate-spin h-4 w-4 text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      class="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      stroke-width="4"
                    ></circle>
                    <path
                      class="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  <span
                    >Securing connection to
                    <span class="font-zaakiy font-bold">ZaakiyV3RSE</span>...</span
                  >
                } @else {
                  <span>Sign In</span>
                }
              </button>
            </form>

            <!-- Bottom Security Note -->
            <div
              class="mt-8 pt-6 border-t border-slate-200 flex items-center justify-center gap-2 text-xs text-slate-600 font-medium select-none"
            >
              <svg
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                class="h-4 w-4 text-[#047857]"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                />
              </svg>
              <span>Encrypted &amp; secure branch workspace</span>
            </div>

            <!-- Application Common Footer -->
            <div class="mt-4 pt-4 border-t border-slate-200">
              <bm-footer></bm-footer>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly showPassword = signal(false);
  readonly sessionExpired = signal(
    this.route.snapshot.queryParamMap.get('expired') === '1',
  );

  readonly loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  isFieldInvalid(field: string): boolean {
    const control = this.loginForm.get(field);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  emailErrorMessage(): string {
    const errors = this.loginForm.get('email')?.errors;
    if (errors?.['required']) {
      return 'Email address is required.';
    }
    return 'Please enter a valid email address.';
  }

  togglePasswordVisibility(): void {
    this.showPassword.update((v) => !v);
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const { email, password } = this.loginForm.value;

    this.authService
      .login({ email: email!, password: password! })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          const targetUrl = this.resolveSafeReturnUrl(
            this.route.snapshot.queryParamMap.get('returnUrl'),
          );
          this.router.navigateByUrl(targetUrl);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(
            err?.message || 'Invalid email or password. Please check your credentials.',
          );
        },
      });
  }

  private resolveSafeReturnUrl(returnUrl: string | null): string {
    if (returnUrl && returnUrl.startsWith('/app/') && !returnUrl.includes('//')) {
      return returnUrl;
    }
    return '/app/dashboard';
  }
}
