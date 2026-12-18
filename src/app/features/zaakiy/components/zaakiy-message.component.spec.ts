import { DeferBlockState, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { ZaakiyMessageComponent, ZaakiyMessageModel } from './zaakiy-message.component';

describe('ZaakiyMessageComponent', () => {
  const createComponent = async (message: ZaakiyMessageModel, isLoading = false, isLast = true) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [ZaakiyMessageComponent],
      providers: [provideRouter([])],
    });
    await TestBed.compileComponents();
    const fixture = TestBed.createComponent(ZaakiyMessageComponent);
    fixture.componentInstance.message = message;
    fixture.componentInstance.isLoading = isLoading;
    fixture.componentInstance.isLast = isLast;
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();
    return fixture;
  };

  it('routes tenant and owner customer records to /app/customers/:id and agreements to agreement routes', async () => {
    const fixture = await createComponent({ role: 'model', text: 'Ok', blocks: [] });
    const component = fixture.componentInstance;

    expect(component.recordRoute({ type: 'tenant', id: 42 })).toBe('/app/customers/42');
    expect(component.recordRoute({ type: 'owner', id: 19 })).toBe('/app/customers/19');
    expect(component.recordRoute({ type: 'customer', id: 5 })).toBe('/app/customers/5');
    expect(component.recordRoute({ type: 'vendor', id: 9 })).toBe('/app/customers/9');
    expect(component.recordRoute({ type: 'tenant_agreement', id: 7 })).toBe('/app/tenant-agreements/7');
    expect(component.recordRoute({ type: 'owner_agreement', id: 8 })).toBe('/app/owner-agreements/8');
    expect(component.recordRoute({ type: 'property', id: 11 })).toBe('/app/properties/11');
    expect(component.recordRoute({ type: 'work_order', id: 14 })).toBe('/app/maintenance/work-orders/14');
  });

  it('renders dedicated comparison, trend, explanation, and anomaly cards using backend DTO fields', async () => {
    const fixture = await createComponent({
      role: 'model',
      text: 'Summary ready.',
      blocks: [
        {
          type: 'comparison',
          comparisons: [
            {
              metric: 'collections.collected_amount',
              label: 'Collected amount',
              current_value: 12000,
              comparison_value: 10000,
              absolute_delta: 2000,
              percentage_delta: 20,
            },
          ],
        },
        {
          type: 'trend',
          trends: [
            {
              metric: 'collections.collected_amount',
              label: 'Collected amount',
              granularity: 'month',
              points: [
                { period_start: '2026-09-01', label: 'Sep 2026', value: 10000 },
                { period_start: '2026-10-01', label: 'Oct 2026', value: 12000 },
              ],
            },
          ],
        },
        {
          type: 'explanation',
          explanations: [
            {
              metric: 'collections.collected_amount',
              label: 'Collected amount',
              drivers: [{ key: 't1', label: 'Ahmed Al Mansoori', absolute_delta: 2000 }],
              residual_delta: 0,
            },
          ],
        },
        {
          type: 'anomalies',
          anomalies: [
            {
              code: 'COLLECTION_DROP_SIGNIFICANT',
              label: 'Significant collection drop',
              severity: 'attention',
              rule: 'percentage_delta <= -25%',
              baseline_value: 20000,
              threshold: { percentage: -25, absolute: -10000 },
            },
          ],
        },
      ],
    });

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('bm-zaakiy-comparison-card')).not.toBeNull();
    expect(el.querySelector('bm-zaakiy-trend-card')).not.toBeNull();
    expect(el.querySelector('bm-zaakiy-explanation-card')).not.toBeNull();
    expect(el.querySelector('bm-zaakiy-anomaly-card')).not.toBeNull();
    expect(el.textContent).toContain('12,000');
    expect(el.textContent).toContain('Ahmed Al Mansoori');
    expect(el.textContent).toContain('percentage_delta <= -25%');
    expect(el.textContent).not.toContain('[object Object]');
  });

  it('keeps per-message navigation actions on earlier messages and formats query parameters', async () => {
    const fixture = await createComponent(
      {
        role: 'model',
        text: 'Tenant overview.',
        blocks: [],
        actions: [
          { label: 'View tenant', url: '/app/customers/42' },
          { label: 'View tenant outstanding', url: '/app/reports/tenant-outstanding', query: { customer_id: 42 } },
        ],
      },
      false,
      false,
    );

    const navigateSpy = vi.fn();
    fixture.componentInstance.onNavigate.subscribe(navigateSpy);

    const buttons = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
    const outstandingBtn = buttons.find((btn) => btn.textContent?.includes('View tenant outstanding'));
    expect(outstandingBtn).toBeDefined();
    outstandingBtn!.click();
    expect(navigateSpy).toHaveBeenCalledWith('/app/reports/tenant-outstanding?customer_id=42');
  });

  it('displays live statusLabel while streaming before tokens arrive', async () => {
    const fixture = await createComponent(
      {
        role: 'model',
        text: '',
        blocks: [],
        statusLabel: 'Analyzing branch data...',
      },
      true,
      true,
    );

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Analyzing branch data...');
  });

  it('renders disambiguation candidates, HITL action proposals, and feedback controls', async () => {
    const fixture = await createComponent(
      {
        id: 77,
        role: 'model',
        text: 'Select the intended tenant or confirm the proposed work order.',
        blocks: [
          {
            type: 'disambiguation',
            query: 'Ahmed',
            candidates: [
              {
                type: 'tenant',
                id: 5,
                label: 'Ahmed Al Mansoori',
                subtitle: 'TENANT · TEN-005',
                follow_up_prompt: 'Tell me about tenant #5 (Ahmed Al Mansoori)',
              },
            ],
          },
          {
            type: 'action_proposal',
            proposal: {
              proposal_id: 'prop-77',
              action_type: 'create_work_order',
              title: 'Create Maintenance Work Order',
              summary: 'AC leak in Flat 101',
              risk_level: 'medium',
              status: 'pending',
              expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
            },
          },
        ],
      },
      false,
      true,
    );

    const promptSpy = vi.fn();
    const feedbackSpy = vi.fn();
    fixture.componentInstance.onSelectPrompt.subscribe(promptSpy);
    fixture.componentInstance.onFeedback.subscribe(feedbackSpy);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('bm-zaakiy-disambiguation-card')).not.toBeNull();
    expect(el.querySelector('bm-zaakiy-action-proposal-card')).not.toBeNull();

    const buttons = Array.from(el.querySelectorAll('button')) as HTMLButtonElement[];
    buttons.find((b) => b.textContent?.includes('Ahmed Al Mansoori'))?.click();
    expect(promptSpy).toHaveBeenCalledWith('Tell me about tenant #5 (Ahmed Al Mansoori)');

    buttons.find((b) => b.textContent?.includes('Helpful'))?.click();
    expect(feedbackSpy).toHaveBeenCalledWith({ messageId: 77, feedback: 'helpful' });
  });

  it('parses Markdown bullet lists before inline italics so * Lease *AGR-101* expires renders cleanly', async () => {
    const fixture = await createComponent({
      role: 'model',
      text: '* Lease *AGR-101* expires next week',
      blocks: [],
    });

    const el = fixture.nativeElement as HTMLElement;
    const li = el.querySelector('.zaakiy-formatted-text ul li');
    expect(li).not.toBeNull();
    expect(li?.querySelector('em')?.textContent).toBe('AGR-101');
    expect(li?.textContent?.trim()).toBe('Lease AGR-101 expires next week');
  });

  it('routes financial record types and never prepends AED to percent or days explanations', async () => {
    const fixture = await createComponent({
      role: 'model',
      text: 'Analysis ready.',
      blocks: [
        {
          type: 'explanation',
          explanations: [
            {
              metric: 'occupancy_rate',
              label: 'Occupancy rate',
              unit: 'percent',
              drivers: [{ key: 'b1', label: 'Building A', absolute_delta: 4.5 }],
            },
            {
              metric: 'avg_collection_days',
              label: 'Average collection time',
              unit: 'days',
              drivers: [{ key: 'b2', label: 'Building B', absolute_delta: -3 }],
            },
          ],
        },
        {
          type: 'anomalies',
          anomalies: [
            {
              code: 'UNSAFE_LINK_TEST',
              severity: 'attention',
              record_url: 'javascript:alert(1)',
            },
            {
              code: 'SAFE_LINK_TEST',
              severity: 'info',
              record_url: '/app/properties/12',
            },
          ],
        },
      ],
    });

    const component = fixture.componentInstance;
    expect(component.recordRoute({ type: 'petty_cash', id: 1 })).toBe('/app/accounts/petty-cash');
    expect(component.recordRoute({ type: 'receipt', id: 2 })).toBe('/app/accounts/inward');
    expect(component.recordRoute({ type: 'payment', id: 3 })).toBe('/app/accounts/outward');
    expect(
      component.recordRoute({ type: 'account_transaction', id: 4, fields: { direction: 'outward' } }),
    ).toBe('/app/accounts/outward');

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('+4.5%');
    expect(el.textContent).toContain('-3 days');
    expect(el.textContent).not.toContain('AED 4.5');
    expect(el.textContent).not.toContain('AED 3');

    const links = Array.from(el.querySelectorAll('bm-zaakiy-anomaly-card a')) as HTMLAnchorElement[];
    expect(links.length).toBe(1);
    expect(links[0].getAttribute('href')).toBe('/app/properties/12');
  });
});
