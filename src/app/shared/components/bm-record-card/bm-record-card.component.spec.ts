import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BmRecordCardAccent, BmRecordCardComponent } from './bm-record-card.component';

@Component({
  standalone: true,
  imports: [BmRecordCardComponent],
  template: `
    <bm-record-card [accent]="accent()" [interactive]="interactive()" [compact]="compact()">
      <div card-header class="test-header">Header Content</div>
      <div card-actions class="test-actions">Actions Content</div>
      <div class="test-body">Body Content</div>
      <div card-footer class="test-footer">Footer Content</div>
    </bm-record-card>
  `,
})
class TestHostComponent {
  accent = signal<BmRecordCardAccent>('none');
  interactive = signal(true);
  compact = signal(false);
}

describe('BmRecordCardComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();
  });

  it('projects header, actions, body, and footer slots into the card article', () => {
    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();

    const article = fixture.nativeElement.querySelector('article') as HTMLElement;
    expect(article).not.toBeNull();
    expect(article.querySelector('.test-header')?.textContent?.trim()).toBe('Header Content');
    expect(article.querySelector('.test-actions')?.textContent?.trim()).toBe('Actions Content');
    expect(article.querySelector('.test-body')?.textContent?.trim()).toBe('Body Content');
    expect(article.querySelector('.test-footer')?.textContent?.trim()).toBe('Footer Content');
  });

  it('applies semantic accent border classes reactively', () => {
    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();

    const article = fixture.nativeElement.querySelector('article') as HTMLElement;
    expect(article.className).not.toContain('border-l-4');

    const accents: Array<[BmRecordCardAccent, string]> = [
      ['emerald', 'border-l-emerald-600'],
      ['amber', 'border-l-amber-500'],
      ['rose', 'border-l-rose-500'],
      ['blue', 'border-l-blue-600'],
      ['slate', 'border-l-slate-400'],
    ];

    for (const [accent, expectedClass] of accents) {
      fixture.componentInstance.accent.set(accent);
      fixture.detectChanges();
      expect(article.className).toContain('border-l-4');
      expect(article.className).toContain(expectedClass);
    }
  });

  it('renders host as block and toggles compact padding and interactive hover lift', () => {
    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();

    const hostEl = fixture.nativeElement.querySelector('bm-record-card') as HTMLElement;
    const article = fixture.nativeElement.querySelector('article') as HTMLElement;
    expect(hostEl.classList.contains('block')).toBe(true);
    expect(article.classList.contains('bm-record-card-surface')).toBe(true);
    expect(article.classList.contains('p-4')).toBe(true);
    expect(article.classList.contains('sm:p-5')).toBe(true);
    expect(article.classList.contains('hover:-translate-y-0.5')).toBe(true);

    fixture.componentInstance.compact.set(true);
    fixture.componentInstance.interactive.set(false);
    fixture.detectChanges();

    expect(article.classList.contains('p-3.5')).toBe(true);
    expect(article.classList.contains('sm:p-4')).toBe(true);
    expect(article.classList.contains('sm:p-5')).toBe(false);
    expect(article.classList.contains('hover:-translate-y-0.5')).toBe(false);
  });
});
