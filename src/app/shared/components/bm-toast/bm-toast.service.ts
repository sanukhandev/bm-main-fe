import { Injectable, signal } from '@angular/core';

export type BmToastType = 'success' | 'error' | 'warning' | 'info';

export interface BmToastItem {
  id: string;
  type: BmToastType;
  title: string;
  detail?: string;
}

@Injectable({ providedIn: 'root' })
export class BmToastService {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private seq = 0;

  readonly toasts = signal<BmToastItem[]>([]);

  success(title: string, detail?: string): string {
    return this.push('success', title, detail, 4000);
  }

  info(title: string, detail?: string): string {
    return this.push('info', title, detail, 4000);
  }

  warning(title: string, detail?: string): string {
    return this.push('warning', title, detail, 6000);
  }

  error(title: string, detail?: string): string {
    return this.push('error', title, detail, 6000);
  }

  dismiss(id: string): void {
    const timer = this.timers.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
    this.toasts.update((items) => items.filter((t) => t.id !== id));
  }

  private push(type: BmToastType, title: string, detail: string | undefined, ttlMs: number): string {
    const id = `bm-toast-${++this.seq}-${Date.now()}`;
    const item: BmToastItem = { id, type, title, detail };
    this.toasts.update((items) => [...items, item]);

    const timer = setTimeout(() => {
      this.dismiss(id);
    }, ttlMs);
    this.timers.set(id, timer);

    return id;
  }
}
