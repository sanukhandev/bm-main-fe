import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { PrivacyTermsComponent } from './privacy-terms.component';

describe('PrivacyTermsComponent', () => {
  it('activates the Privacy tab when ?tab=privacy is present in query params', () => {
    const queryParamMap$ = new BehaviorSubject(convertToParamMap({ tab: 'privacy' }));

    TestBed.configureTestingModule({
      imports: [PrivacyTermsComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: queryParamMap$.asObservable(),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(PrivacyTermsComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.activeTab()).toBe('privacy');

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Privacy Policy');
    expect(el.textContent).not.toContain('Section 2');
  });
});
