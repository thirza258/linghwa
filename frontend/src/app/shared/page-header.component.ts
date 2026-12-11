import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  standalone: true,
  template: `
    <header class="page-head">
      <div>
        @if (eyebrow) { <p class="eyebrow">{{ eyebrow }}</p> }
        <h1>{{ title }}</h1>
        @if (subtitle) { <p class="subtitle">{{ subtitle }}</p> }
      </div>
      <div class="actions"><ng-content /></div>
    </header>
  `,
  styles: [
    `
      .page-head {
        display: flex; align-items: flex-end; justify-content: space-between; gap: 24px;
        margin-bottom: 28px; flex-wrap: wrap;
      }
      .eyebrow {
        margin: 0 0 8px; font-size: 11px; letter-spacing: .18em; text-transform: uppercase;
        color: var(--red); font-weight: 700;
      }
      h1 { margin: 0; font-family: var(--font-display); font-size: clamp(28px, 4vw, 42px); font-weight: 600; letter-spacing: -.035em; }
      .subtitle { margin: 10px 0 0; color: var(--ink-soft); max-width: 680px; line-height: 1.6; }
      .actions { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    `,
  ],
})
export class PageHeaderComponent {
  @Input() title = '';
  @Input() subtitle = '';
  @Input() eyebrow = '';
}