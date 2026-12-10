import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  ViewChild,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';

@Component({
  selector: 'bm-search-input',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="'relative ' + containerClass">
      <div
        class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 z-10"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
      </div>
      <input
        #searchEl
        type="text"
        [value]="value"
        (input)="onInput($event)"
        [placeholder]="placeholder"
        [attr.aria-label]="ariaLabel"
        class="bm-input bm-input-search text-xs text-slate-900 placeholder:text-slate-500"
      />
      @if (value) {
        <button
          type="button"
          (click)="clear()"
          aria-label="Clear search"
          class="absolute inset-y-0 right-1 my-auto min-w-9 min-h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-700 hover:bg-slate-100 cursor-pointer z-10 transition"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      }
    </div>
  `,
})
export class BmSearchInputComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('searchEl') searchEl?: ElementRef<HTMLInputElement>;

  @Input() value = '';
  @Input() placeholder = 'Search...';
  @Input() ariaLabel = 'Search';
  @Input() containerClass = 'w-full sm:w-80 md:w-96 max-w-lg';
  @Output() searchChange = new EventEmitter<string>();

  private readonly searchSubject = new Subject<string>();

  ngOnInit(): void {
    this.searchSubject
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((val) => this.searchChange.emit(val));
  }

  onInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.value = val;
    this.searchSubject.next(val);
  }

  clear(): void {
    this.value = '';
    this.searchSubject.next('');
  }

  focus(): void {
    this.searchEl?.nativeElement.focus();
  }
}
