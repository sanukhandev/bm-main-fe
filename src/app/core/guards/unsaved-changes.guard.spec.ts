import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { BmConfirmService } from '../../shared/components/bm-confirm-dialog/bm-confirm.service';
import { HasUnsavedChanges, unsavedChangesGuard } from './unsaved-changes.guard';

describe('unsavedChangesGuard', () => {
  const dummyRoute = {} as ActivatedRouteSnapshot;
  const dummyState = {} as RouterStateSnapshot;

  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  it('bypasses confirmation when component has no hasUnsavedChanges method or returns false', () => {
    const confirmService = TestBed.inject(BmConfirmService);
    const confirmSpy = vi.spyOn(confirmService, 'confirm');

    const resultWithoutMethod = TestBed.runInInjectionContext(() =>
      unsavedChangesGuard({} as HasUnsavedChanges, dummyRoute, dummyState, dummyState),
    );
    expect(resultWithoutMethod).toBe(true);

    const cleanComponent: HasUnsavedChanges = { hasUnsavedChanges: () => false };
    const resultClean = TestBed.runInInjectionContext(() =>
      unsavedChangesGuard(cleanComponent, dummyRoute, dummyState, dummyState),
    );
    expect(resultClean).toBe(true);
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it('returns false when component has unsaved changes and user cancels', async () => {
    const confirmService = TestBed.inject(BmConfirmService);
    const dirtyComponent: HasUnsavedChanges = { hasUnsavedChanges: () => true };

    const resultPromise = TestBed.runInInjectionContext(() =>
      unsavedChangesGuard(dirtyComponent, dummyRoute, dummyState, dummyState),
    ) as Promise<boolean>;

    expect(confirmService.state()).not.toBeNull();
    confirmService.resolve(false);

    await expect(resultPromise).resolves.toBe(false);
  });

  it('returns true when component has unsaved changes and user confirms discard', async () => {
    const confirmService = TestBed.inject(BmConfirmService);
    const dirtyComponent: HasUnsavedChanges = { hasUnsavedChanges: () => true };

    const resultPromise = TestBed.runInInjectionContext(() =>
      unsavedChangesGuard(dirtyComponent, dummyRoute, dummyState, dummyState),
    ) as Promise<boolean>;

    expect(confirmService.state()).not.toBeNull();
    confirmService.resolve(true);

    await expect(resultPromise).resolves.toBe(true);
  });
});
