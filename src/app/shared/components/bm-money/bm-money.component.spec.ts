import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { formatUaeDateTime, UAE_EMIRATES } from '../../utils/uae-formatters';
import { BmMoneyComponent } from './bm-money.component';

describe('UAE formatters additions', () => {
  it('exports all 7 UAE emirates in canonical order', () => {
    expect(UAE_EMIRATES).toEqual([
      'Abu Dhabi',
      'Dubai',
      'Sharjah',
      'Ajman',
      'Umm Al Quwain',
      'Ras Al Khaimah',
      'Fujairah',
    ]);
  });

  it('formats ISO timestamps into DD/MM/YYYY, HH:mm in Asia/Dubai timezone', () => {
    expect(formatUaeDateTime('2026-04-20T10:30:00Z')).toBe('20/04/2026, 14:30');
    expect(formatUaeDateTime(new Date('2026-01-01T20:05:00Z'))).toBe('02/01/2026, 00:05');
  });

  it('handles empty and invalid values in formatUaeDateTime', () => {
    expect(formatUaeDateTime(null)).toBe('—');
    expect(formatUaeDateTime(undefined)).toBe('—');
    expect(formatUaeDateTime('')).toBe('—');
    expect(formatUaeDateTime('not-a-date')).toBe('not-a-date');
  });
});

describe('BmMoneyComponent', () => {
  let fixture: ComponentFixture<BmMoneyComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BmMoneyComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(BmMoneyComponent);
  });

  it('renders <dirham-symbol> and comma-formatted amount for AED by default', () => {
    fixture.componentRef.setInput('amount', 15800.5);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const symbol = el.querySelector('dirham-symbol');
    expect(symbol).not.toBeNull();
    expect(symbol?.getAttribute('size')).toBe('0.9em');
    expect(symbol?.getAttribute('weight')).toBe('bold');
    expect(symbol?.getAttribute('aria-hidden')).toBe('true');
    expect(el.textContent?.trim()).toBe('15,800.50');
  });

  it('renders fallback currency code instead of <dirham-symbol> for non-AED currencies', () => {
    fixture.componentRef.setInput('amount', 1250);
    fixture.componentRef.setInput('currency', 'USD');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('dirham-symbol')).toBeNull();
    const spans = Array.from(el.querySelectorAll('span > span')).map((s) => s.textContent?.trim());
    expect(spans).toEqual(['USD', '1,250.00']);
  });

  it('renders + and - prefixes with sign="auto" for positive and negative values', () => {
    fixture.componentRef.setInput('amount', 450.25);
    fixture.componentRef.setInput('sign', 'auto');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent?.replace(/\s+/g, '')).toBe('+450.25');

    fixture.componentRef.setInput('amount', -450.25);
    fixture.detectChanges();
    expect(el.textContent?.replace(/\s+/g, '')).toBe('-450.25');

    fixture.componentRef.setInput('amount', 0);
    fixture.detectChanges();
    expect(el.textContent?.replace(/\s+/g, '')).toBe('0.00');
  });
});
