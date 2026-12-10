import { TestBed } from '@angular/core/testing';
import { BmModalComponent } from './bm-modal.component';

describe('BmModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BmModalComponent],
    }).compileComponents();
  });

  it('closes on Escape key when open and not busy', () => {
    const fixture = TestBed.createComponent(BmModalComponent);
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('title', 'Edit Payment');
    fixture.detectChanges();

    let closedCount = 0;
    fixture.componentInstance.closed.subscribe(() => closedCount++);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closedCount).toBe(1);
  });

  it('locks Escape, backdrop, and close button when busy is true', () => {
    const fixture = TestBed.createComponent(BmModalComponent);
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('title', 'Saving...');
    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();

    let closedCount = 0;
    fixture.componentInstance.closed.subscribe(() => closedCount++);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    const backdrop = fixture.nativeElement.querySelector('.bm-modal-backdrop') as HTMLElement;
    backdrop.click();
    const closeBtn = fixture.nativeElement.querySelector('button[aria-label="Close dialog"]') as HTMLButtonElement;
    closeBtn.click();

    expect(closedCount).toBe(0);
    expect(closeBtn.disabled).toBe(true);
  });

  it('closes when clicking the backdrop and not when clicking inside the dialog', () => {
    const fixture = TestBed.createComponent(BmModalComponent);
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('title', 'Record Cheque');
    fixture.detectChanges();

    let closedCount = 0;
    fixture.componentInstance.closed.subscribe(() => closedCount++);

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    dialog.click();
    expect(closedCount).toBe(0);

    const backdrop = fixture.nativeElement.querySelector('.bm-modal-backdrop') as HTMLElement;
    backdrop.click();
    expect(closedCount).toBe(1);
  });

  it('renders an inline role="alert" banner when error input is provided', () => {
    const fixture = TestBed.createComponent(BmModalComponent);
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('title', 'Record Cheque');
    fixture.componentRef.setInput('error', 'Cheque number is already registered.');
    fixture.detectChanges();

    const alertEl = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alertEl).not.toBeNull();
    expect(alertEl.textContent).toContain('Cheque number is already registered.');
  });
});
