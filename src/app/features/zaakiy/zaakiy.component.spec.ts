import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { ZaakiyApiService, ZaakiyStreamEvent } from '../../core/api/zaakiy-api.service';
import { BmConfirmService } from '../../shared/components/bm-confirm-dialog/bm-confirm.service';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { ZaakiyComponent } from './zaakiy.component';

describe('ZaakiyComponent', () => {
  const setup = async (initialQueryParams: Record<string, string> = {}) => {
    const queryParams$ = new BehaviorSubject<Record<string, string>>(initialQueryParams);
    const branchChanged$ = new Subject<void>();
    const streamSubjects: Subject<ZaakiyStreamEvent>[] = [];

    const zaakiyApiMock = {
      listThreads: vi.fn().mockResolvedValue([]),
      getThread: vi.fn(),
      deleteThread: vi.fn().mockResolvedValue(undefined),
      submitFeedback: vi.fn(),
      confirmAction: vi.fn(),
      rejectAction: vi.fn(),
      stream: vi.fn((): Observable<ZaakiyStreamEvent> => {
        const subject = new Subject<ZaakiyStreamEvent>();
        streamSubjects.push(subject);
        return subject.asObservable();
      }),
    };

    const authMock = {
      hasPermission: vi.fn().mockReturnValue(true),
    };

    const branchContextMock = {
      activeBranch: signal({ id: 1, name: 'Dubai Branch', code: 'DXB' }),
      activeBranchId: signal(1),
      branchChanged$: branchChanged$.asObservable(),
    };

    const confirmMock = {
      confirm: vi.fn().mockResolvedValue(true),
    };

    const toastMock = {
      success: vi.fn(),
      error: vi.fn(),
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [ZaakiyComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParams: queryParams$.asObservable() } },
        { provide: ZaakiyApiService, useValue: zaakiyApiMock },
        { provide: AuthService, useValue: authMock },
        { provide: BranchContextService, useValue: branchContextMock },
        { provide: BmConfirmService, useValue: confirmMock },
        { provide: BmToastService, useValue: toastMock },
      ],
    });
    await TestBed.compileComponents();

    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ZaakiyComponent);
    fixture.detectChanges();

    return {
      fixture,
      component: fixture.componentInstance,
      navigateSpy,
      zaakiyApiMock,
      streamSubjects,
      confirmMock,
      toastMock,
    };
  };

  it('has valid component structure definitions', async () => {
    const { component } = await setup();
    expect(component).toBeTruthy();
  });

  it('clears ?q= query param with replaceUrl: true after initial ask', async () => {
    const { navigateSpy, zaakiyApiMock, component } = await setup({
      q: 'Give me a management briefing',
    });

    expect(navigateSpy).toHaveBeenCalledWith([], {
      queryParams: { q: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    expect(zaakiyApiMock.stream).toHaveBeenCalledTimes(1);
    expect(component.messages().length).toBe(2);
    expect(component.messages()[0].text).toBe('Give me a management briefing');
  });

  it('preserves partial streamed tokens on error and retries without duplicating the user bubble', async () => {
    const { component, streamSubjects, zaakiyApiMock } = await setup();

    component.ask('Show collections');
    expect(component.messages().length).toBe(2);

    streamSubjects[0].next({ type: 'token', text: 'Partial answer...' });
    streamSubjects[0].error(new Error('Network interrupted'));

    expect(component.loading()).toBe(false);
    expect(component.error()).toBe('Network interrupted');
    expect(component.messages().length).toBe(2);
    expect(component.messages()[1].text).toBe('Partial answer...');

    component.retryLastPrompt();
    expect(zaakiyApiMock.stream).toHaveBeenCalledTimes(2);
    const userMessages = component.messages().filter((m) => m.role === 'user');
    expect(userMessages.length).toBe(1);
    expect(component.messages().length).toBe(2);
  });

  it('removes empty assistant placeholder when stopping stream before tokens arrive', async () => {
    const { component } = await setup();

    component.ask('Which properties are vacant?');
    expect(component.messages().length).toBe(2);

    component.stopStreaming();
    expect(component.loading()).toBe(false);
    expect(component.messages().length).toBe(1);
    expect(component.messages()[0].role).toBe('user');
  });
});
