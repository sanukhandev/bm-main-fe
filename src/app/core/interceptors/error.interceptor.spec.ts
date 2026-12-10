import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiErrorResponse } from '../api/api.models';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let routerMock: { navigate: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    routerMock = { navigate: vi.fn() };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: routerMock },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('returns a production-safe message for status 0 network errors', () => {
    let caught: ApiErrorResponse | undefined;

    http.get('/api/v1/properties').subscribe({
      error: (err: ApiErrorResponse) => {
        caught = err;
      },
    });

    const req = httpMock.expectOne('/api/v1/properties');
    req.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

    expect(caught).toBeDefined();
    expect(caught!.code).toBe('NETWORK_ERROR');
    expect(caught!.message).not.toContain('127.0.0.1');
    expect(caught!.message).not.toContain('Laravel');
    expect(caught!.message).not.toContain('proxy');
    expect(caught!.message.length).toBeGreaterThan(10);
  });

  it('returns a production-safe message for 404 responses', () => {
    let caught: ApiErrorResponse | undefined;

    http.get('/api/v1/missing-resource').subscribe({
      error: (err: ApiErrorResponse) => {
        caught = err;
      },
    });

    const req = httpMock.expectOne('/api/v1/missing-resource');
    req.flush('Not found', { status: 404, statusText: 'Not Found' });

    expect(caught).toBeDefined();
    expect(caught!.code).toBe('NOT_FOUND');
    expect(caught!.message).not.toContain('127.0.0.1');
    expect(caught!.message).not.toContain('Laravel');
    expect(caught!.message).not.toContain('proxy');
    expect(caught!.message.length).toBeGreaterThan(10);
  });

  it('returns a production-safe message for HTML error responses', () => {
    let caught: ApiErrorResponse | undefined;

    http.get('/api/v1/reports').subscribe({
      error: (err: ApiErrorResponse) => {
        caught = err;
      },
    });

    const req = httpMock.expectOne('/api/v1/reports');
    req.flush('<!DOCTYPE html><html><body>502 Bad Gateway</body></html>', {
      status: 502,
      statusText: 'Bad Gateway',
    });

    expect(caught).toBeDefined();
    expect(caught!.code).toBe('INVALID_RESPONSE');
    expect(caught!.message).not.toContain('127.0.0.1');
    expect(caught!.message).not.toContain('Laravel');
    expect(caught!.message).not.toContain('proxy');
    expect(caught!.message.length).toBeGreaterThan(10);
  });

  it('redirects to login on 401 for non-login endpoints', () => {
    let caught: ApiErrorResponse | undefined;

    http.get('/api/v1/properties').subscribe({
      error: (err: ApiErrorResponse) => {
        caught = err;
      },
    });

    const req = httpMock.expectOne('/api/v1/properties');
    req.flush(
      { message: 'Unauthenticated.', code: 'UNAUTHENTICATED' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(caught).toEqual({
      message: 'Unauthenticated.',
      code: 'UNAUTHENTICATED',
      errors: undefined,
      request_id: undefined,
    });
    expect(routerMock.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { expired: '1' },
    });
  });
});
