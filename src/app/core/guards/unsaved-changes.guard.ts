import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { BmConfirmService } from '../../shared/components/bm-confirm-dialog/bm-confirm.service';

export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) => {
  if (!component || typeof component.hasUnsavedChanges !== 'function') {
    return true;
  }

  if (!component.hasUnsavedChanges()) {
    return true;
  }

  const confirmService = inject(BmConfirmService);
  return confirmService.confirm({
    title: 'Discard unsaved changes?',
    message: 'You have unsaved changes on this form. Leaving now will discard them.',
    confirmLabel: 'Discard Changes',
    isDanger: true,
  });
};
