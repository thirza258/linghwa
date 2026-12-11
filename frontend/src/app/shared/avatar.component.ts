import { Component, Input } from '@angular/core';
import { InitialsPipe } from '../core/pipes';

@Component({
  selector: 'app-avatar',
  standalone: true,
  imports: [InitialsPipe],
  template: `
    <span
      class="avatar"
      [style.width.px]="size"
      [style.height.px]="size"
      [style.background]="color"
      [style.font-size.px]="size * 0.34"
      [title]="name"
    >{{ name | initials }}</span>
  `,
  styles: [
    `
      .avatar {
        display: inline-grid; place-items: center; border-radius: 50%;
        color: #fff9f0; font-weight: 700; letter-spacing: .02em;
        box-shadow: inset 0 0 0 1px rgba(255,255,255,.18);
        flex: 0 0 auto;
      }
    `,
  ],
})
export class AvatarComponent {
  @Input() name = '';
  @Input() color = '#a33a34';
  @Input() size = 40;
}