import { Component, Input } from '@angular/core';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="empty">
      <span class="glyph"><app-icon [name]="icon" [size]="26" /></span>
      <h3>{{ title }}</h3>
      <p>{{ body }}</p>
      <ng-content />
    </div>
  `,
  styles: [
    `
      .empty {
        display: flex; flex-direction: column; align-items: center; text-align: center;
        padding: 48px 24px; border: 1px dashed var(--line-strong); border-radius: var(--radius);
        color: var(--ink-soft);
      }
      .glyph {
        width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center;
        background: var(--red-soft); color: var(--red); margin-bottom: 14px;
      }
      h3 { margin: 0 0 6px; font-family: var(--font-display); color: var(--ink); font-size: 20px; }
      p { margin: 0; max-width: 440px; font-size: 13px; line-height: 1.65; }
    `,
  ],
})
export class EmptyStateComponent {
  @Input() icon = 'sparkles';
  @Input() title = 'Nothing here yet';
  @Input() body = '';
}