import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../shared/icon.component';
import { LanguageSelectorComponent } from '../shared/language-selector.component';
import { LogoComponent } from '../shared/logo.component';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink, IconComponent, LanguageSelectorComponent, LogoComponent],
  template: `
    <div class="not-found">
      <app-language-selector />
      <a routerLink="/" class="brand"><app-logo /></a>
      <div class="seal hanzi">迷</div>
      <p class="eyebrow">404 · Page not found</p>
      <h1>You have wandered<br />off the <span class="serif red">path.</span></h1>
      <p>That page does not exist. The curriculum, however, does.</p>
      <div class="row" style="justify-content:center; gap:9px; flex-wrap:wrap">
        <a class="btn btn-primary" routerLink="/dashboard">Go to dashboard <app-icon name="arrow-right" [size]="14" /></a>
        <a class="btn btn-ghost" routerLink="/">Return home</a>
      </div>
      <span class="hanzi footnote">学如逆水行舟，不进则退。</span>
    </div>
  `,
  styles: [
    `
      .not-found { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 30px; position: relative; }
      app-language-selector { position: absolute; top: 24px; right: 28px; }
      .brand { position: absolute; top: 24px; left: 28px; text-decoration: none; }
      .seal { width: 58px; height: 58px; display: grid; place-items: center; border: 1px solid var(--red); color: var(--red); border-radius: 10px; font-size: 31px; transform: rotate(-3deg); margin-bottom: 20px; }
      .not-found h1 { font-size: clamp(39px, 6vw, 68px); font-weight: 500; letter-spacing: -.05em; margin: 8px 0 13px; line-height: 1.02; }
      .not-found h1 .serif { font-style: italic; }
      .not-found > p:not(.eyebrow) { color: var(--ink-muted); font-size: 12px; margin: 0 0 24px; }
      .footnote { margin-top: 50px; font-size: 10px; color: var(--ink-muted); opacity: .6; letter-spacing: .08em; }
    `,
  ],
})
export class NotFoundPage {}
