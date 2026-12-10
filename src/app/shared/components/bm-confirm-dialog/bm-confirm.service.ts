import { Injectable, signal } from '@angular/core';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  isDanger?: boolean;
}

export interface ConfirmRequest extends ConfirmOptions {
  confirmLabel: string;
  isDanger: boolean;
}

@Injectable({ providedIn: 'root' })
export class BmConfirmService {
  private pendingResolver: ((accepted: boolean) => void) | null = null;

  readonly state = signal<ConfirmRequest | null>(null);

  confirm(options: ConfirmOptions): Promise<boolean> {
    if (this.pendingResolver) {
      const prev = this.pendingResolver;
      this.pendingResolver = null;
      prev(false);
    }

    this.state.set({
      title: options.title,
      message: options.message,
      confirmLabel: options.confirmLabel ?? 'Confirm',
      isDanger: options.isDanger ?? false,
    });

    return new Promise<boolean>((resolve) => {
      this.pendingResolver = resolve;
    });
  }

  resolve(accepted: boolean): void {
    const resolver = this.pendingResolver;
    this.pendingResolver = null;
    this.state.set(null);
    if (resolver) {
      resolver(accepted);
    }
  }
}
