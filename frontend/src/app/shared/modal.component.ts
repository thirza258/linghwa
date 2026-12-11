import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [IconComponent],
  template: `
    @if (open) {
      <div class="overlay" (click)="onBackdrop($event)">
        <section class="dialog" [class.wide]="wide" role="dialog" aria-modal="true" [attr.aria-label]="title">
          <header>
            <div>
              <h2>{{ title }}</h2>
              @if (subtitle) { <p>{{ subtitle }}</p> }
            </div>
            <button class="icon-btn" type="button" (click)="close.emit()" aria-label="Close dialog">
              <app-icon name="x" [size]="18" />
            </button>
          </header>
          <div class="body"><ng-content /></div>
          @if (hasFooter) {
            <footer><ng-content select="[modal-footer]" /></footer>
          }
        </section>
      </div>
    }
  `,
  styles: [
    `
      .overlay {
        position: fixed; inset: 0; z-index: 100; background: rgba(15,14,12,.52);
        backdrop-filter: blur(5px); display: grid; place-items: center; padding: 20px;
        animation: fade .18s ease;
      }
      .dialog {
        width: min(560px, 100%); max-height: 90vh; overflow: auto; background: var(--surface);
        border: 1px solid var(--line); border-radius: var(--radius-lg); box-shadow: var(--shadow-lg);
        animation: rise .25s cubic-bezier(.2,.8,.2,1);
      }
      .dialog.wide { width: min(880px, 100%); }
      header {
        display: flex; align-items: flex-start; justify-content: space-between; gap: 20px;
        padding: 24px 24px 0;
      }
      h2 { margin: 0; font-family: var(--font-display); font-size: 24px; font-weight: 600; letter-spacing: -.02em; }
      header p { margin: 7px 0 0; color: var(--ink-muted); font-size: 13px; }
      .body { padding: 20px 24px 24px; }
      footer { padding: 16px 24px; border-top: 1px solid var(--line); display: flex; justify-content: flex-end; gap: 10px; }
      @keyframes fade { from { opacity: 0; } }
      @keyframes rise { from { opacity: 0; transform: translateY(14px) scale(.99); } }
    `,
  ],
})
export class ModalComponent {
  @Input() open = false;
  @Input() title = '';
  @Input() subtitle = '';
  @Input() wide = false;
  @Input() hasFooter = false;
  @Output() close = new EventEmitter<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open) this.close.emit();
  }

  onBackdrop(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('overlay')) this.close.emit();
  }
}