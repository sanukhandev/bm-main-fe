import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { WorkOrderDetailComponent } from './work-order-detail.component';
import { MaintenanceApiService } from '../../core/api/maintenance-api.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { WorkOrder } from '../../shared/models/maintenance.models';

describe('WorkOrderDetailComponent', () => {
  const mockWorkOrder: WorkOrder = {
    id: 77,
    work_order_no: 'WO-2026-0077',
    title: 'Chiller Repair',
    description: 'Replace compressor relay',
    priority: 'high',
    status: 'in_progress',
    service_charge: 250,
    property: { id: 10, name: 'Tower A - 101', property_code: 'DXB-TA-101' },
    vendor: { id: 5, customer_code: 'VEN-005', name: 'CoolAir Technical', status: 'active' },
    lines: [
      {
        id: 1,
        line_type: 'service',
        description: 'Diagnostic',
        quantity: 1,
        unit_cost: 150,
      },
    ],
    payments: [],
  };

  const setup = async (addPaymentResult = of({ data: { id: 99 } })) => {
    const apiMock = {
      workOrder: vi.fn(() => of({ data: mockWorkOrder })),
      vendors: vi.fn(() => of({ data: [] })),
      addWorkOrderPayment: vi.fn(() => addPaymentResult),
      updateWorkOrder: vi.fn(() => of({ data: mockWorkOrder })),
      updateWorkOrderPaymentStatus: vi.fn(() => of({ data: {} })),
    };

    const branchContextMock = {
      branchChanged$: of(),
    };

    await TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Playthrough,
      imports: [WorkOrderDetailComponent],
      providers: [
        provideRouter([]),
        { provide: MaintenanceApiService, useValue: apiMock },
        { provide: BranchContextService, useValue: branchContextMock },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: '77' })),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WorkOrderDetailComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, apiMock };
  };

  it('preserves particulars and remarks separately when saving a payment', async () => {
    const { component, apiMock } = await setup();

    component.openPaymentModal();
    component.paymentForm.patchValue({
      direction: 'outward',
      category: 'maintenance_charges',
      particulars: 'Compressor Relay Labor',
      remarks: 'Approved by facilities manager',
      amount: 400,
      payment_mode: 'cash',
    });

    component.savePayment();

    expect(apiMock.addWorkOrderPayment).toHaveBeenCalledWith(
      77,
      expect.objectContaining({
        particulars: 'Compressor Relay Labor',
        remarks: 'Approved by facilities manager',
      }),
    );
    expect(component.paymentOpen()).toBe(false);
  });

  it('keeps the work order detail view mounted and displays modal error when savePayment fails', async () => {
    const { fixture, component } = await setup(
      throwError(() => ({ error: { message: 'Insufficient budget allocation' } })),
    );

    component.openPaymentModal();
    component.paymentForm.patchValue({
      direction: 'outward',
      category: 'vendor_service',
      particulars: 'Emergency visit',
      remarks: 'Night shift',
      amount: 500,
      payment_mode: 'cash',
    });

    component.savePayment();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.error()).toBeNull();
    expect(component.order()?.work_order_no).toBe('WO-2026-0077');
    expect(component.paymentOpen()).toBe(true);
    expect(component.actionError()).toBe('Insufficient budget allocation');
    expect(fixture.nativeElement.textContent).toContain('WO-2026-0077');
    expect(fixture.nativeElement.textContent).toContain('Insufficient budget allocation');
  });
});
