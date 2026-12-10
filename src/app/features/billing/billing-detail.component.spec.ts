import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { BillingApiService } from '../../core/api/billing-api.service';
import { BillingDetailComponent } from './billing-detail.component';

describe('BillingDetailComponent', () => {
  it('preserves particulars and remarks separately when calling addPayment()', () => {
    const addInvoicePayment = vi.fn().mockReturnValue(of({ data: { id: 99 } }));
    const invoice = vi.fn().mockReturnValue(
      of({
        data: {
          id: 42,
          invoice_no: 'INV-2026-042',
          title: 'HVAC Repair Invoice',
          invoice_date: '2026-05-01',
          due_date: '2026-05-15',
          status: 'unpaid',
          subtotal: '1000.00',
          tax_amount: '50.00',
          total_amount: '1050.00',
          lines: [],
          payments: [],
        },
      }),
    );

    TestBed.configureTestingModule({
      imports: [BillingDetailComponent],
      providers: [
        provideRouter([]),
        {
          provide: BillingApiService,
          useValue: {
            invoice,
            quotation: vi.fn(),
            addInvoicePayment,
            addQuotationPayment: vi.fn(),
            convertQuotation: vi.fn(),
            updateInvoicePayment: vi.fn(),
            updateQuotationPayment: vi.fn(),
          },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            data: new BehaviorSubject({ type: 'invoices' }).asObservable(),
            paramMap: new BehaviorSubject(convertToParamMap({ id: '42' })).asObservable(),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(BillingDetailComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.payment.particulars = '  Initial 50% Deposit  ';
    component.payment.remarks = '  Paid via bank counter  ';
    component.payment.amount = 525;

    component.addPayment();

    expect(addInvoicePayment).toHaveBeenCalledWith(
      42,
      expect.objectContaining({
        particulars: 'Initial 50% Deposit',
        remarks: 'Paid via bank counter',
        amount: 525,
      }),
    );
  });
});
