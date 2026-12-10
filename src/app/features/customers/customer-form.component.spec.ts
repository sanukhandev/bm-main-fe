import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CustomerFormComponent } from './customer-form.component';
import { CustomersApiService } from '../../core/api/customers-api.service';

describe('CustomerFormComponent', () => {
  const createComponent = async (url = '/app/customers/owners/new') => {
    const apiMock = {
      getCustomer: vi.fn(),
      createCustomer: vi.fn(() => of({ data: { id: 1 } })),
      updateCustomer: vi.fn(() => of({ data: { id: 1 } })),
      extractIdentity: vi.fn(() =>
        of({
          data: {
            fields: {
              display_name: 'Ahmed Al Mansoori',
              legal_name: 'Ahmed Al Mansoori',
              identity_no: '784199012345671',
              country_code: 'AE',
              state_or_emirate: 'Dubai',
              city: 'Dubai',
              address_line_1: 'Business Bay',
            },
            confidence: {},
            warnings: [],
            verification_token: 'tok-123',
          },
        }),
      ),
    };

    const routerMock = {
      url,
      navigate: vi.fn(),
      createUrlTree: vi.fn(),
      serializeUrl: vi.fn(() => ''),
      events: of(),
    };

    await TestBed.configureTestingModule({
      imports: [CustomerFormComponent],
      providers: [
        provideRouter([]),
        { provide: CustomersApiService, useValue: apiMock },
        { provide: Router, useValue: routerMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({}),
            },
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(CustomerFormComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, apiMock };
  };

  it('keeps isSubmitting false when representative Emirates ID is missing on submit', async () => {
    const { component, apiMock } = await createComponent('/app/customers/owners/new');

    component.customerForm.patchValue({
      display_name: 'Owner One',
      phone: '+971 50 123 4567',
      representative_name: 'Representative Son',
      representative_identity_no: '',
    });

    component.onSubmit();

    expect(component.isSubmitting()).toBe(false);
    expect(component.serverError()).toContain('Representative Emirates ID is required');
    expect(apiMock.createCustomer).not.toHaveBeenCalled();
  });

  it('returns Create Vendor for submitButtonLabel on vendor route', async () => {
    const { component } = await createComponent('/app/customers/vendors/new');

    expect(component.workflowRole()).toBe('vendor');
    expect(component.submitButtonLabel()).toBe('Create Vendor');
  });

  it('preserves existing phone number when OCR scan returns empty phone', async () => {
    const { component, apiMock } = await createComponent('/app/customers/owners/new');

    component.customerForm.patchValue({ phone: '+971 55 987 6543' });
    const mockFile = new File(['dummy'], 'emirates-id.jpg', { type: 'image/jpeg' });

    component.extractIdentityDocument(mockFile, 'customer');

    expect(apiMock.extractIdentity).toHaveBeenCalled();
    expect(component.customerForm.get('display_name')?.value).toBe('Ahmed Al Mansoori');
    expect(component.customerForm.get('phone')?.value).toBe('+971 55 987 6543');
  });
});
