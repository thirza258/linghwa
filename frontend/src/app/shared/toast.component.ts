import { Component, inject } from '@angular/core';
import { ToastService } from '../core/toast.service';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-toast',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="stack" aria-live="polite">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast" [class]="toast.type">
          <app-icon [name]="toast.type === 'success' ? 'check' : toast.type === 'error' ? 'alert' : 'sparkles'" [size]="18" />
          <span>{{ toast.message }}</span>
          <button type="button" (click)="toasts.dismiss(toast.id)" aria-label="Dismiss">
            <app-icon name="x" [size]="14" />
          </button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .stack { position: fixed; right: 20px; bottom: 20px; z-index: 200; display: flex; flex-direction: column; gap: 10px; max-width: min(420px, calc(100vw - 40px)); }
      .toast {
        display: flex; align-items: flex-start; gap: 11px; padding: 14px 15px; border-radius: 12px;
        background: var(--ink); color: var(--paper); box-shadow: var(--shadow-lg); font-size: 13px; line-height: 1.45;
        animation: slide .25s ease;
      }
      .toast.success app-icon { color: #8dd5a7; }
      .toast.error app-icon { color: #ff9d8e; }
      .toast button { margin-left: auto; background: none; border: 0; color: inherit; opacity: .65; cursor: pointer; padding: 2px; }
      @keyframes slide { from { opacity: 0; transform: translateY(8px); } }
    `,
  ],
})
export class ToastComponent {
  readonly toasts = inject(ToastService);
}