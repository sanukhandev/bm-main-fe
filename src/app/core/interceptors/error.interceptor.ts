import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { ApiErrorResponse } from '../api/api.models';

function highlightValidationFields(errors: Record<string, unknown>): void {
  if (typeof document === 'undefined') return;

  const normalize = (value: string) => value.replace(/\[\d+\]/g, '').replace(/\.\d+(?=\.|$)/g, '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const fields = new Set(Object.keys(errors).map(normalize));

  document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    'input, select, textarea',
  ).forEach((element) => {
    const names = [element.name, element.getAttribute('formControlName') || '', element.id]
      .filter(Boolean)
      .map(normalize);
    if (names.some((name) => fields.has(name) || [...fields].some((field) => field.endsWith(name)))) {
      element.classList.add('bm-server-invalid');
      element.setAttribute('aria-invalid', 'true');
    }
  });
}

if (typeof document !== 'undefined') {
  const clearHighlight = (event: Event) => {
    const target = event.target;
    if (target instanceof HTMLElement && target.matches('.bm-server-invalid')) {
      target.classList.remove('bm-server-invalid');
      target.removeAttribute('aria-invalid');
    }
  };
  document.addEventListener('input', clearHighlight, true);
  document.addEventListener('change', clearHighlight, true);
}

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 422 && error.error?.errors && typeof error.error.errors === 'object') {
        highlightValidationFields(error.error.errors);
      }

      let normalizedError: ApiErrorResponse = {
        message: 'An unexpected error occurred.',
        code: 'INTERNAL_SERVER_ERROR',
      };

      if (error.status === 0) {
        normalizedError.message =
          'Unable to reach the server. Please check your internet connection and try again.';
        normalizedError.code = 'NETWORK_ERROR';
      } else if (error.error && typeof error.error === 'object' && !(error.error instanceof ProgressEvent)) {
        normalizedError = {
          message: error.error.message || normalizedError.message,
          code: error.error.code || (error.status === 422 ? 'VALIDATION_ERROR' : 'ERROR'),
          errors: error.error.errors,
          request_id: error.error.request_id,
        };
      } else if (error.status === 404) {
        normalizedError.message = 'The requested resource could not be found.';
        normalizedError.code = 'NOT_FOUND';
      } else if (typeof error.error === 'string' && error.error.includes('<!DOCTYPE html>')) {
        normalizedError.message =
          'The service is temporarily unavailable. Please try again in a moment.';
        normalizedError.code = 'INVALID_RESPONSE';
      } else if (error.message) {
        normalizedError.message = error.message;
      }

      if (error.status === 401 && !req.url.includes('/api/v1/auth/login')) {
        router.navigate(['/login'], { queryParams: { expired: '1' } });
      }

      return throwError(() => normalizedError);
    }),
  );
};
