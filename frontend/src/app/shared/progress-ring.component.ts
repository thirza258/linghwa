import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-progress-ring',
  standalone: true,
  template: `
    <div class="ring" [style.width.px]="size" [style.height.px]="size">
      <svg [attr.width]="size" [attr.height]="size" [attr.viewBox]="'0 0 ' + size + ' ' + size">
        <circle
          class="track"
          [attr.cx]="size / 2"
          [attr.cy]="size / 2"
          [attr.r]="radius"
          fill="none"
          [attr.stroke-width]="stroke"
        />
        <circle
          class="value"
          [attr.cx]="size / 2"
          [attr.cy]="size / 2"
          [attr.r]="radius"
          fill="none"
          [attr.stroke]="color"
          [attr.stroke-width]="stroke"
          [attr.stroke-dasharray]="circumference"
          [attr.stroke-dashoffset]="offset"
          stroke-linecap="round"
        />
      </svg>
      <span class="label" [style.font-size.px]="size * 0.2">
        @if (showValue) { {{ percent }}<small>%</small> } @else { <ng-content /> }
      </span>
    </div>
  `,
  styles: [
    `
      .ring { position: relative; display: grid; place-items: center; }
      svg { transform: rotate(-90deg); }
      .track { stroke: var(--line); }
      .value { transition: stroke-dashoffset .6s cubic-bezier(.2,.7,.2,1); }
      .label {
        position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
        font-weight: 700; font-variant-numeric: tabular-nums; color: var(--ring-label, var(--ink));
      }
      .label small { font-size: .65em; margin-left: 1px; color: var(--ring-label-muted, var(--ink-muted)); font-weight: 500; }
    `,
  ],
})
export class ProgressRingComponent {
  @Input() percent = 0;
  @Input() size = 72;
  @Input() stroke = 6;
  @Input() color = 'var(--red)';
  @Input() showValue = true;

  get radius(): number {
    return (this.size - this.stroke) / 2;
  }
  get circumference(): number {
    return 2 * Math.PI * this.radius;
  }
  get offset(): number {
    return this.circumference * (1 - Math.max(0, Math.min(100, this.percent)) / 100);
  }
}