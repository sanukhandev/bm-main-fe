import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LayoutComponent } from './layout.component';
import { AuthService } from '../auth/auth.service';
import { BranchContextService } from '../branch-context/branch-context.service';
import { UserActivityService } from '../api/user-activity.service';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { User } from '../auth/auth.models';
import { Branch } from '../branch-context/branch.models';

@Component({
  standalone: true,
  template: `<div class="dummy-page">Dummy</div>`,
})
class DummyRouteComponent {}

describe('LayoutComponent', () => {
  const mockUserSignal = signal<User | null>({
    id: 1,
    name: 'Aisha Al Mansoori',
    email: 'aisha@bm.ae',
    roles: ['staff'],
    permissions: ['accounts.view'],
    branches: [],
  });

  const mockIsSuperAdminSignal = signal(false);

  const mockAuthService = {
    currentUser: mockUserSignal.asReadonly(),
    isSuperAdmin: mockIsSuperAdminSignal.asReadonly(),
    isAuthenticated: signal(true).asReadonly(),
    hasPermission: (permission: string): boolean =>
      mockIsSuperAdminSignal() || mockUserSignal()?.permissions?.includes(permission) === true,
    logout: () => of(undefined),
  };

  const fujairahBranch: Branch = {
    id: 1,
    code: 'FUJ',
    name: 'Fujairah HQ',
    currency_code: 'AED',
    timezone: 'Asia/Dubai',
    status: 'active',
  };

  const ajmanBranch: Branch = {
    id: 2,
    code: 'AJM',
    name: 'Ajman Branch',
    currency_code: 'AED',
    timezone: 'Asia/Dubai',
    status: 'active',
  };

  const activeBranchSignal = signal<Branch | null>(fujairahBranch);
  const availableBranchesSignal = signal<Branch[]>([fujairahBranch, ajmanBranch]);

  const mockBranchContext = {
    activeBranch: activeBranchSignal.asReadonly(),
    availableBranches: availableBranchesSignal.asReadonly(),
    activeBranchId: signal<number | null>(1).asReadonly(),
    setActiveBranch: vi.fn((branch: Branch) => activeBranchSignal.set(branch)),
  };

  const mockActivity = {
    track: vi.fn(),
    trackPageView: vi.fn(),
    cancelPendingPageView: vi.fn(),
  };

  beforeEach(async () => {
    mockUserSignal.set({
      id: 1,
      name: 'Aisha Al Mansoori',
      email: 'aisha@bm.ae',
      roles: ['staff'],
      permissions: ['accounts.view'],
      branches: [fujairahBranch, ajmanBranch],
    });
    mockIsSuperAdminSignal.set(false);
    activeBranchSignal.set(fujairahBranch);
    mockBranchContext.setActiveBranch.mockClear();
    mockActivity.track.mockClear();
    mockActivity.trackPageView.mockClear();
    mockActivity.cancelPendingPageView.mockClear();

    await TestBed.configureTestingModule({
      imports: [LayoutComponent],
      providers: [
        provideRouter([
          { path: 'app/dashboard', component: DummyRouteComponent },
          { path: 'app/customers/owners', component: DummyRouteComponent },
          { path: 'app/zaakiy', component: DummyRouteComponent },
        ]),
        { provide: AuthService, useValue: mockAuthService },
        { provide: BranchContextService, useValue: mockBranchContext },
        { provide: UserActivityService, useValue: mockActivity },
      ],
    }).compileComponents();
  });

  it('does NOT apply select-none to the root container or <main> content', () => {
    const fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();

    const rootEl = fixture.nativeElement.firstElementChild as HTMLElement;
    const mainEl = fixture.nativeElement.querySelector('main') as HTMLElement;

    expect(rootEl.classList.contains('select-none')).toBe(false);
    expect(mainEl.classList.contains('select-none')).toBe(false);
  });

  it('highlights the Operations top-nav button when navigating to /app/customers/owners', async () => {
    const router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();

    await router.navigateByUrl('/app/customers/owners');
    fixture.detectChanges();

    expect(fixture.componentInstance.activeNavSection()).toBe('operations');

    const opsButton = fixture.nativeElement.querySelector(
      'button[data-nav-section="operations"]',
    ) as HTMLButtonElement;
    expect(opsButton).not.toBeNull();
    expect(opsButton.className).toContain('bg-emerald-50');
    expect(opsButton.className).toContain('text-emerald-800');
  });

  it('hides the floating bottom-right Zaakiy AI button when navigating to /app/zaakiy', async () => {
    const router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();

    await router.navigateByUrl('/app/dashboard');
    fixture.detectChanges();
    expect(fixture.componentInstance.isZaakiyRoute()).toBe(false);
    expect(fixture.nativeElement.querySelector('button[data-zaakiy-fab]')).not.toBeNull();

    await router.navigateByUrl('/app/zaakiy');
    fixture.detectChanges();
    expect(fixture.componentInstance.isZaakiyRoute()).toBe(true);
    expect(fixture.nativeElement.querySelector('button[data-zaakiy-fab]')).toBeNull();
  });

  it('hides the Accounts top-nav trigger when user lacks accounts.view permission', () => {
    mockUserSignal.set({
      id: 2,
      name: 'Omar Staff',
      email: 'omar@bm.ae',
      roles: ['staff'],
      permissions: [],
      branches: [fujairahBranch],
    });

    const fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();

    const accountsButton = fixture.nativeElement.querySelector(
      'button[data-nav-section="accounts"]',
    );
    expect(accountsButton).toBeNull();
  });

  it('switches operating branch reactively with a toast notification without reloading', () => {
    const toast = TestBed.inject(BmToastService);
    const toastSpy = vi.spyOn(toast, 'success');

    const fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();

    fixture.componentInstance.selectLogoBranch(ajmanBranch);

    expect(mockBranchContext.setActiveBranch).toHaveBeenCalledWith(ajmanBranch);
    expect(toastSpy).toHaveBeenCalledWith('Operating branch switched', 'Ajman Branch');
  });

  it('triggers a single debounced trackPageView on NavigationEnd instead of double track calls', async () => {
    const router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();

    await router.navigateByUrl('/app/customers/owners');
    fixture.detectChanges();

    expect(mockActivity.trackPageView).toHaveBeenCalledWith('/app/customers/owners');
    expect(mockActivity.track).not.toHaveBeenCalledWith('opened', '/app/customers/owners');
  });
});
