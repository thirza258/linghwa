import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-logo',
  standalone: true,
  template: `
    <span class="logo" [class.compact]="compact">
      <span class="seal">文</span>
      <span class="wordmark">
        <span class="name">Mandarin <em>Academy</em></span>
        @if (!compact) {
          <span class="tagline">语言 · 文化 · 精通</span>
        }
      </span>
    </span>
  `,
  styles: [
    `
      .logo { display: inline-flex; align-items: center; gap: 12px; text-decoration: none; color: inherit; }
      .seal {
        width: 42px; height: 42px; display: grid; place-items: center; flex: 0 0 auto;
        background: var(--red); color: #fff8ef; border-radius: 10px 10px 10px 3px;
        font-family: var(--font-hanzi); font-size: 25px; font-weight: 700;
        box-shadow: inset 0 0 0 1px rgba(255,255,255,.2), 0 8px 22px rgba(144,40,36,.2);
        transform: rotate(-2deg);
      }
      .wordmark { display: flex; flex-direction: column; line-height: 1.05; }
      .name { font-family: var(--font-display); font-size: 18px; letter-spacing: -.02em; white-space: nowrap; }
      .name em { font-style: normal; color: var(--red); }
      .tagline { font-size: 9px; letter-spacing: .22em; text-transform: uppercase; color: var(--ink-muted); margin-top: 5px; }
      .compact .seal { width: 36px; height: 36px; font-size: 21px; }
      .compact .name { font-size: 16px; }
    `,
  ],
})
export class LogoComponent {
  @Input() compact = false;
}