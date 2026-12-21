import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { PropertyFormComponent } from './property-form.component';
import { PropertiesApiService } from '../../core/api/properties-api.service';
import { CustomersApiService } from '../../core/api/customers-api.service';
import { Property, PROPERTY_UNIT_TYPE_OPTIONS, propertyUnitTypeLabel } from '../../shared/models/property.models';
import { Customer } from '../../shared/models/customer.models';

describe('PropertyFormComponent', () => {
  it('offers and labels room, land and villa alongside existing unit types', () => {
    const values = PROPERTY_UNIT_TYPE_OPTIONS.map((option) => option.value);
    expect(values).toEqual(expect.arrayContaining(['flat', 'room', 'land', 'villa', 'shop', 'garage', 'space', 'others']));
    expect(propertyUnitTypeLabel('room')).toBe('Room');
    expect(propertyUnitTypeLabel('land')).toBe('Land');
    expect(propertyUnitTypeLabel('villa')).toBe('Villa');
  });

  const initialOwner: Customer = {
    id: 1,
    branch_id: 1,
    customer_code: 'CUS-001',
    customer_type: 'individual',
    display_name: 'First Page Owner',
    status: 'active',
  };

  const pageTwoOwner: Customer = {
    id: 205,
    branch_id: 1,
    customer_code: 'CUS-205',
    customer_type: 'organization',
    display_name: 'Owner #205 Beyond Initial Page',
    status: 'active',
  };

  const mockProperty: Property = {
    id: 42,
    branch_id: 1,
    owner_customer_id: 205,
    property_code: 'DXB-T1-101',
    unit_number: '101',
    property_type: 'apartment',
    name: 'Tower 1 - 101',
    building_name: 'Tower 1',
    area: 1450,
    address_line_1: 'Sheikh Zayed Road',
    address_line_2: 'Floor 12, Business Bay',
    city: 'Dubai',
    state_or_emirate: 'Dubai',
    country_code: 'AE',
    status: 'active',
    rooms: [],
  };

  it('hydrates area and address_line_2 in edit mode, fetches missing owner, and submits both fields', async () => {
    const propertiesApiMock = {
      getProperty: vi.fn(() => of({ data: mockProperty })),
      createProperty: vi.fn(() => of({ data: mockProperty })),
      updateProperty: vi.fn(() => of({ data: mockProperty })),
    };

    const customersApiMock = {
      getCustomers: vi.fn(() => of({ data: [initialOwner], meta: { total: 1 } })),
      getCustomer: vi.fn((id: number) => of({ data: id === 205 ? pageTwoOwner : initialOwner })),
    };

    const routerMock = {
      url: '/app/properties/42/edit',
      navigate: vi.fn(),
      createUrlTree: vi.fn(),
      serializeUrl: vi.fn(() => ''),
      events: of(),
    };

    await TestBed.configureTestingModule({
      imports: [PropertyFormComponent],
      providers: [
        provideRouter([]),
        { provide: PropertiesApiService, useValue: propertiesApiMock },
        { provide: CustomersApiService, useValue: customersApiMock },
        { provide: Router, useValue: routerMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: '42' }),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(PropertyFormComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    expect(component.propertyForm.get('area')?.value).toBe('1450');
    expect(component.propertyForm.get('address_line_2')?.value).toBe('Floor 12, Business Bay');

    expect(customersApiMock.getCustomer).toHaveBeenCalledWith(205);
    expect(component.owners().some((o) => o.id === 205)).toBe(true);
    expect(component.ownerOptions().some((opt) => opt.id === 205 && opt.label === pageTwoOwner.display_name)).toBe(true);

    component.propertyForm.patchValue({
      area: '1600',
      address_line_2: 'Suite 1204, Business Bay',
    });
    component.onSubmit();

    expect(propertiesApiMock.updateProperty).toHaveBeenCalledWith(
      42,
      expect.objectContaining({
        area: 1600,
        address_line_2: 'Suite 1204, Business Bay',
      }),
    );
  });
});
