import { TestBed } from '@angular/core/testing';
import { BmStatusBadgeComponent } from './bm-status-badge.component';

describe('BmStatusBadgeComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BmStatusBadgeComponent],
    }).compileComponents();
  });

  it('reactively updates badge and dot classes when status input changes under OnPush', () => {
    const fixture = TestBed.createComponent(BmStatusBadgeComponent);
    fixture.componentRef.setInput('status', 'active');
    fixture.detectChanges();

    const badgeEl = fixture.nativeElement.querySelector('span') as HTMLElement;
    const dotEl = badgeEl.querySelector('span') as HTMLElement;

    expect(badgeEl.className).toContain('bg-emerald-50');
    expect(badgeEl.className).toContain('text-emerald-800');
    expect(badgeEl.className).toContain('border-emerald-200');
    expect(dotEl.className).toContain('bg-emerald-600');
    expect(badgeEl.textContent?.trim()).toBe('active');

    fixture.componentRef.setInput('status', 'pending_approval');
    fixture.detectChanges();
    expect(badgeEl.className).toContain('bg-amber-50');
    expect(badgeEl.className).toContain('text-amber-800');
    expect(dotEl.className).toContain('bg-amber-600');
    expect(badgeEl.textContent?.trim()).toBe('pending approval');

    fixture.componentRef.setInput('status', 'bounced');
    fixture.detectChanges();
    expect(badgeEl.className).toContain('bg-rose-50');
    expect(badgeEl.className).toContain('text-rose-800');
    expect(dotEl.className).toContain('bg-rose-600');

    fixture.componentRef.setInput('status', 'garage');
    fixture.detectChanges();
    expect(badgeEl.className).toContain('bg-blue-50');
    expect(badgeEl.className).toContain('text-blue-800');
    expect(dotEl.className).toContain('bg-blue-600');

    fixture.componentRef.setInput('status', 'draft');
    fixture.detectChanges();
    expect(badgeEl.className).toContain('bg-slate-100');
    expect(badgeEl.className).toContain('text-slate-700');
    expect(dotEl.className).toContain('bg-slate-500');
  });
});
