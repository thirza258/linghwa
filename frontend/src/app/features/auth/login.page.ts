import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { TranslationService } from '../../core/translation.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { LanguageSelectorComponent } from '../../shared/language-selector.component';
import { LogoComponent } from '../../shared/logo.component';
import { TranslatePipe } from '../../shared/translate.pipe';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent, LanguageSelectorComponent, LogoComponent, TranslatePipe],
  template: `
    <div class="auth-page">
      <section class="auth-main">
        <div class="auth-top">
          <a routerLink="/" class="brand"><app-logo /></a>
          <span class="muted text-xs"><app-language-selector /> {{ 'authentication.new_here' | translate }} <a routerLink="/register">{{ 'authentication.register' | translate }}</a></span>
        </div>

        <div class="auth-box fade-up">
          <p class="eyebrow">{{ 'authentication.welcome_back' | translate }}</p>
          <h1>{{ 'authentication.continue_your_chinese_journey' | translate }}</h1>
          <p class="auth-lead">{{ 'authentication.login_intro' | translate }}</p>

          <form (submit)="submit($event)" class="auth-form">
            @if (error()) {
              <div class="form-alert"><app-icon name="alert" [size]="16" /> {{ error() }}</div>
            }
            <label class="field">
              <span class="label">{{ 'authentication.email_address' | translate }}</span>
              <input class="input" type="email" [(ngModel)]="email" name="email" placeholder="you@example.com" required autocomplete="email" />
            </label>
            <label class="field">
              <span class="label">{{ 'authentication.password' | translate }}</span>
              <span class="password-wrap">
                <input
                  class="input"
                  [type]="showPassword() ? 'text' : 'password'"
                  [(ngModel)]="password"
                  name="password"
                  [placeholder]="'authentication.password_placeholder' | translate"
                  required
                  autocomplete="current-password"
                />
                <button type="button" class="eye" (click)="showPassword.set(!showPassword())" [attr.aria-label]="(showPassword() ? 'authentication.hide_password' : 'authentication.show_password') | translate">
                  <app-icon [name]="showPassword() ? 'eye' : 'lock'" [size]="16" />
                </button>
              </span>
            </label>
            <div class="row-between">
              <label class="checkbox"><input type="checkbox" [(ngModel)]="remember" name="remember" /> {{ 'authentication.keep_me_signed_in' | translate }}</label>
              <span class="text-xs muted">{{ 'authentication.jwt_session' | translate }}</span>
            </div>
            <button class="btn btn-primary btn-lg w-full" type="submit" [disabled]="loading()">
              @if (loading()) { <span class="spinner"></span> {{ 'authentication.signing_in' | translate }} } @else { {{ 'authentication.sign_in_button' | translate }} <app-icon name="arrow-right" [size]="15" /> }
            </button>
          </form>

          <a class="guest-continue" routerLink="/courses">
            <span><app-icon name="compass" [size]="16" /></span>
            <div><strong>{{ 'authentication.continue_without_account' | translate }}</strong><span>{{ 'authentication.explore_courses' | translate }}</span></div>
            <app-icon name="arrow-right" [size]="14" />
          </a>

          <p class="legal">{{ 'authentication.legal_use_policy' | translate }} {{ 'authentication.sample_content' | translate }}</p>
        </div>
      </section>

      <aside class="auth-art">
        <div class="art-grain"></div>
        <div class="art-top">
          <span class="chip" style="background:rgba(255,255,255,.08);color:#d9c8b1;border-color:rgba(255,255,255,.12)">{{ 'home.hero_eyebrow' | translate }}</span>
          <span class="art-coord">31.2304° N · 121.4737° E</span>
        </div>
        <div class="art-center">
          <span class="art-hanzi hanzi">学</span>
          <p class="hanzi">学而时习之，不亦说乎？</p>
          <span class="art-translation">{{ 'authentication.login_quote_translation' | translate }}</span>
          <span class="art-source">— The Analects · 论语</span>
        </div>
        <div class="art-bottom">
          <div><strong>9</strong><span>{{ 'home.stat_hsk_levels' | translate }}</span></div>
          <div><strong>6</strong><span>{{ 'home.stat_core_skills' | translate }}</span></div>
          <div><strong>10</strong><span>{{ 'home.stat_mock_exams' | translate }}</span></div>
        </div>
        <span class="art-seal hanzi">语</span>
      </aside>
    </div>
  `,
  styles: [
    `
      .auth-page { min-height: 100vh; display: grid; grid-template-columns: 1.06fr .94fr; }
      .auth-main { padding: 26px 48px 40px; display: flex; flex-direction: column; }
      .auth-top { display: flex; align-items: center; justify-content: space-between; gap: 20px; max-width: 520px; width: 100%; margin: 0 auto; }
      .auth-top a:not(.brand) { color: var(--red); font-weight: 700; text-decoration: none; }
      .brand { text-decoration: none; }
      .auth-box { width: 100%; max-width: 430px; margin: auto; padding: 40px 0; }
      .auth-box h1 { font-size: clamp(37px, 4.5vw, 54px); line-height: 1.03; letter-spacing: -.045em; margin: 10px 0 16px; font-weight: 500; }
      .auth-box h1 .serif { font-style: italic; }
      .auth-lead { color: var(--ink-muted); font-size: 13px; margin-bottom: 26px; }
      .auth-form { display: flex; flex-direction: column; gap: 16px; }
      .form-alert { display: flex; gap: 9px; align-items: flex-start; background: var(--red-soft); color: var(--red); border-radius: 8px; padding: 11px 12px; font-size: 12px; }
      .password-wrap { position: relative; display: block; }
      .password-wrap .input { padding-right: 46px; }
      .eye { position: absolute; right: 5px; top: 5px; width: 34px; height: 34px; border: 0; background: none; color: var(--ink-muted); cursor: pointer; display: grid; place-items: center; }
      .guest-continue { display: flex; align-items: center; gap: 10px; margin-top: 22px; padding: 12px 13px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); color: var(--ink); text-decoration: none; }
      .guest-continue:hover { border-color: var(--red); }
      .guest-continue > span { width: 31px; height: 31px; display: grid; place-items: center; border-radius: 8px; background: var(--red-soft); color: var(--red); flex: 0 0 auto; }
      .guest-continue > div { flex: 1; }
      .guest-continue strong { display: block; font-size: 10px; }
      .guest-continue div span { display: block; font-size: 8.5px; color: var(--ink-muted); margin-top: 2px; line-height: 1.4; }
      .guest-continue > app-icon { color: var(--ink-muted); }
      .legal { margin-top: 18px; font-size: 8.5px; color: var(--ink-muted); line-height: 1.6; }
      .auth-art {
        margin: 12px 12px 12px 0; background: #1d1a16; color: #f5eee2; border-radius: 22px;
        padding: 34px 40px; position: relative; overflow: hidden; display: flex; flex-direction: column;
      }
      .art-grain {
        position: absolute; inset: 0; opacity: .55;
        background:
          radial-gradient(circle at 75% 20%, rgba(185,87,73,.25), transparent 35%),
          radial-gradient(circle at 15% 80%, rgba(176,130,69,.16), transparent 40%),
          repeating-linear-gradient(120deg, transparent 0 22px, rgba(255,255,255,.012) 22px 23px);
      }
      .art-top, .art-bottom, .art-center { position: relative; z-index: 2; }
      .art-top { display: flex; justify-content: space-between; }
      .art-coord { font-family: monospace; font-size: 8px; color: #746b5e; letter-spacing: .08em; }
      .art-center { margin: auto 0; text-align: center; display: flex; flex-direction: column; align-items: center; }
      .art-hanzi { font-size: clamp(120px, 14vw, 196px); line-height: 1; color: #f0e4d4; margin-bottom: 48px; position: relative; }
      .art-hanzi::after {
        content: ''; position: absolute; inset: -20px; border: 1px solid rgba(255,255,255,.08);
        border-radius: 50%; transform: rotate(-7deg);
      }
      .art-center p { font-size: 17px; letter-spacing: .1em; color: #e8dac7; margin: 0 0 13px; }
      .art-translation { max-width: 340px; font-family: var(--font-display); font-size: 15px; line-height: 1.55; color: #a99d8d; font-style: italic; }
      .art-source { margin-top: 13px; font-size: 8px; text-transform: uppercase; letter-spacing: .16em; color: #b8864f; font-weight: 800; }
      .art-bottom { display: grid; grid-template-columns: repeat(3, 1fr); border-top: 1px solid rgba(255,255,255,.1); padding-top: 20px; }
      .art-bottom div { border-right: 1px solid rgba(255,255,255,.1); padding-left: 18px; }
      .art-bottom div:first-child { padding-left: 0; }
      .art-bottom div:last-child { border-right: 0; }
      .art-bottom strong { display: block; font-family: var(--font-display); font-size: 26px; font-weight: 500; }
      .art-bottom span { display: block; font-size: 7.5px; text-transform: uppercase; letter-spacing: .14em; color: #8f8476; margin-top: 4px; }
      .art-seal {
        position: absolute; right: 26px; bottom: 28px; width: 33px; height: 33px; display: grid;
        place-items: center; border: 1px solid rgba(205,105,88,.55); color: #cc6d5d;
        border-radius: 5px; font-size: 18px; opacity: .7; z-index: 2;
      }
      @media (max-width: 980px) {
        .auth-page { grid-template-columns: 1fr; }
        .auth-art { display: none; }
        .auth-main { padding: 20px 22px 35px; }
      }
    `,
  ],
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly translation = inject(TranslationService);

  email = '';
  password = '';
  remember = true;
  readonly loading = signal(false);
  readonly error = signal('');
  readonly showPassword = signal(false);

  async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.email || !this.password) {
      this.error.set(this.translation.t('authentication.login_error'));
      return;
    }
    this.loading.set(true);
    this.error.set('');
    try {
      await this.auth.login(this.email.trim(), this.password);
      this.toast.success(this.translation.t('authentication.login_success'));
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') || '/dashboard';
      await this.router.navigateByUrl(returnUrl);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
