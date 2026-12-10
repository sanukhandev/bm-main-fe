import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  function setup(queryParams: Record<string, string> = {}, loginImpl = () => of({ id: 1 })) {
    const authService = {
      login: vi.fn(loginImpl),
    };

    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authService },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: convertToParamMap(queryParams),
            },
          },
        },
      ],
    });

    const router = TestBed.inject(Router);
    const navigateByUrlSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    return { fixture, component: fixture.componentInstance, authService, navigateByUrlSpy };
  }

  it('renders session expired banner when ?expired=1 is present', () => {
    const { fixture } = setup({ expired: '1' });
    const banner = fixture.nativeElement.querySelector('[data-testid="session-expired-banner"]');
    expect(banner).toBeTruthy();
    expect(banner.textContent).toContain('Your session has expired. Please sign in again.');
  });

  it('does not render session expired banner when ?expired=1 is absent', () => {
    const { fixture } = setup();
    const banner = fixture.nativeElement.querySelector('[data-testid="session-expired-banner"]');
    expect(banner).toBeNull();
  });

  it('differentiates required vs invalid email validation errors', () => {
    const { fixture } = setup();
    const emailInput: HTMLInputElement = fixture.nativeElement.querySelector('#email-input');

    emailInput.value = '';
    emailInput.dispatchEvent(new Event('input'));
    emailInput.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    let errorEl = fixture.nativeElement.querySelector('#email-error');
    expect(errorEl).toBeTruthy();
    expect(errorEl.textContent.trim()).toBe('Email address is required.');

    emailInput.value = 'not-an-email';
    emailInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    errorEl = fixture.nativeElement.querySelector('#email-error');
    expect(errorEl).toBeTruthy();
    expect(errorEl.textContent.trim()).toBe('Please enter a valid email address.');
  });

  it('navigates to safe internal returnUrl on successful login', () => {
    const { component, authService, navigateByUrlSpy } = setup({ returnUrl: '/app/properties/12' });

    component.loginForm.setValue({ email: 'user@bm.ae', password: 'secret' });
    component.onSubmit();

    expect(authService.login).toHaveBeenCalledWith({ email: 'user@bm.ae', password: 'secret' });
    expect(navigateByUrlSpy).toHaveBeenCalledWith('/app/properties/12');
  });

  it('falls back to /app/dashboard when returnUrl is external or contains //', () => {
    const { component, navigateByUrlSpy } = setup({ returnUrl: 'https://evil.com' });

    component.loginForm.setValue({ email: 'user@bm.ae', password: 'secret' });
    component.onSubmit();

    expect(navigateByUrlSpy).toHaveBeenCalledWith('/app/dashboard');
  });

  it('toggles password visibility with accessible aria-label and aria-pressed', () => {
    const { fixture } = setup();
    const toggleBtn: HTMLButtonElement = fixture.nativeElement.querySelector(
      'button[aria-label="Show password"]',
    );
    expect(toggleBtn).toBeTruthy();
    expect(toggleBtn.getAttribute('aria-pressed')).toBe('false');

    toggleBtn.click();
    fixture.detectChanges();

    expect(toggleBtn.getAttribute('aria-label')).toBe('Hide password');
    expect(toggleBtn.getAttribute('aria-pressed')).toBe('true');
  });

  it('shows error banner when login fails', () => {
    const { fixture, component } = setup({}, () =>
      throwError(() => new Error('Invalid credentials')),
    );

    component.loginForm.setValue({ email: 'user@bm.ae', password: 'wrong' });
    component.onSubmit();
    fixture.detectChanges();

    const alertEl = fixture.nativeElement.querySelector('[role="alert"]');
    expect(alertEl).toBeTruthy();
    expect(alertEl.textContent).toContain('Invalid credentials');
  });
});
