import { Component, Injectable, inject, signal } from '@angular/core';
import { Message } from '../utils/message';
import { SayPipe } from './pipes';

export interface Toast {
  id: number;
  message: Message;
  kind: 'success' | 'error';
}

/** Short confirmations ("Saved") and failures, shown at the bottom of the screen. */
@Injectable({ providedIn: 'root' })
export class Toasts {
  readonly list = signal<Toast[]>([]);
  private next = 1;

  success(message: Message): void {
    this.show(message, 'success');
  }

  error(message: Message): void {
    this.show(message, 'error');
  }

  dismiss(id: number): void {
    this.list.update((l) => l.filter((t) => t.id !== id));
  }

  private show(message: Message, kind: Toast['kind']): void {
    const id = this.next++;
    this.list.update((l) => [...l.slice(-2), { id, message, kind }]);
    setTimeout(() => this.dismiss(id), kind === 'error' ? 7000 : 3500);
  }
}

@Component({
  selector: 'app-toasts',
  imports: [SayPipe],
  template: `
    <div class="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4" aria-live="polite">
      @for (t of toasts.list(); track t.id) {
        <button
          type="button"
          (click)="toasts.dismiss(t.id)"
          class="pointer-events-auto max-w-md rounded-lg px-4 py-2.5 text-sm font-medium shadow-lg"
          [class]="t.kind === 'success' ? 'bg-secondary text-white' : 'bg-destructive text-white'"
        >
          {{ t.message | say }}
        </button>
      }
    </div>
  `,
})
export class ToastHost {
  protected readonly toasts = inject(Toasts);
}
