import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { TranslationService } from '../../core/translation.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { LanguageSelectorComponent } from '../../shared/language-selector.component';
import { LogoComponent } from '../../shared/logo.component';
import { TranslatePipe } from '../../shared/translate.pipe';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent, LanguageSelectorComponent, LogoComponent, TranslatePipe],
  template: `
    <div class="auth-page">
      <section class="auth-main">
        <div class="auth-top">
          <a routerLink="/" class="brand"><app-logo /></a>
          <span class="muted text-xs"><app-language-selector /> {{ 'authentication.already_learning' | translate }} <a routerLink="/login">{{ 'authentication.sign_in' | translate }}</a></span>
        </div>

        <div class="auth-box fade-up">
          <p class="eyebrow">{{ 'authentication.begin_at_level' | translate }}</p>
          <h1>{{ 'authentication.register_title' | translate }}</h1>
          <p class="auth-lead">{{ 'authentication.register_subtitle' | translate }}</p>

          <form (submit)="submit($event)" class="auth-form">
            @if (error()) {
              <div class="form-alert"><app-icon name="alert" [size]="16" /> {{ error() }}</div>
            }
            <div class="two">
              <label class="field">
                <span class="label">{{ 'authentication.full_name' | translate }}</span>
                <input class="input" [(ngModel)]="fullName" name="fullName" placeholder="Ariana Lee" required autocomplete="name" />
              </label>
              <label class="field">
                <span class="label">{{ 'authentication.native_language' | translate }}</span>
                <select class="select" [(ngModel)]="nativeLanguage" name="nativeLanguage">
                  <option value="en">English</option>
                  <option value="id">Bahasa Indonesia</option>
                  <option value="other">Other</option>
                </select>
              </label>
            </div>
            <label class="field">
                <span class="label">{{ 'authentication.email_address' | translate }}</span>
              <input class="input" type="email" [(ngModel)]="email" name="email" placeholder="you@example.com" required autocomplete="email" />
            </label>
            <div class="two">
              <label class="field">
                <span class="label">{{ 'authentication.password' | translate }}</span>
                <input class="input" type="password" [(ngModel)]="password" name="password" [placeholder]="'authentication.password_min_length' | translate" required autocomplete="new-password" />
              </label>
              <label class="field">
                <span class="label">{{ 'common.confirm_password' | translate }}</span>
                <input class="input" type="password" [(ngModel)]="confirmPassword" name="confirmPassword" [placeholder]="'authentication.repeat_password' | translate" required autocomplete="new-password" />
              </label>
            </div>
            <div class="two">
              <label class="field">
                <span class="label">{{ 'authentication.target_level' | translate }}</span>
                <select class="select" [(ngModel)]="targetLevel" name="targetLevel">
                  <option [ngValue]="0">{{ 'authentication.absolute_beginner' | translate }}</option>
                  @for (level of [1,2,3,4,5,6,7,8,9]; track level) {
                    <option [ngValue]="level">HSK {{ level }}</option>
                  }
                </select>
              </label>
              <div class="field">
                <span class="label">{{ 'authentication.target_script' | translate }}</span>
                <div class="script-toggle">
                  <button type="button" [class.active]="script === 'simplified'" (click)="script = 'simplified'">简体 <span>{{ 'authentication.simplified' | translate }}</span></button>
                  <button type="button" [class.active]="script === 'traditional'" (click)="script = 'traditional'">繁體 <span>{{ 'authentication.traditional' | translate }}</span></button>
                </div>
              </div>
            </div>
            <label class="checkbox">
              <input type="checkbox" [(ngModel)]="terms" name="terms" />
              <span>{{ 'authentication.register_terms' | translate }}</span>
            </label>
            <button class="btn btn-primary btn-lg w-full" type="submit" [disabled]="loading()">
              @if (loading()) { <span class="spinner"></span> {{ 'authentication.creating_path' | translate }} } @else { {{ 'authentication.register_button' | translate }} <app-icon name="arrow-right" [size]="15" /> }
            </button>
          </form>
          <p class="legal">{{ 'authentication.placement_editable' | translate }}</p>
        </div>
      </section>

      <aside class="auth-art">
        <div class="art-grain"></div>
        <div class="art-top">
          <span class="chip" style="background:rgba(255,255,255,.08);color:#d9c8b1;border-color:rgba(255,255,255,.12)">{{ 'authentication.deliberate_path' | translate }}</span>
          <span class="art-coord">EST. 2026 · 语言学院</span>
        </div>
        <div class="art-center">
          <span class="art-hanzi hanzi">行</span>
          <p class="hanzi">千里之行，始于足下。</p>
          <span class="art-translation">{{ 'authentication.register_quote_translation' | translate }}</span>
          <span class="art-source">— Laozi · 道德经</span>
        </div>
        <div class="art-steps">
          <div><span>01</span><strong>{{ 'authentication.step_place' | translate }}</strong><p>{{ 'authentication.step_place_body' | translate }}</p></div>
          <div><span>02</span><strong>{{ 'authentication.step_practice' | translate }}</strong><p>{{ 'authentication.step_practice_body' | translate }}</p></div>
          <div><span>03</span><strong>{{ 'authentication.step_prove' | translate }}</strong><p>{{ 'authentication.step_prove_body' | translate }}</p></div>
        </div>
        <span class="art-seal hanzi">学</span>
      </aside>
    </div>
  `,
  styles: [
    `
      .auth-page { min-height: 100vh; display: grid; grid-template-columns: 1.07fr .93fr; }
      .auth-main { padding: 26px 44px 35px; display: flex; flex-direction: column; }
      .auth-top { display: flex; align-items: center; justify-content: space-between; gap: 20px; max-width: 660px; width: 100%; margin: 0 auto; }
      .auth-top a:not(.brand) { color: var(--red); font-weight: 700; text-decoration: none; }
      .brand { text-decoration: none; }
      .auth-box { width: 100%; max-width: 570px; margin: auto; padding: 32px 0; }
      .auth-box h1 { font-size: clamp(34px, 4vw, 49px); line-height: 1.04; letter-spacing: -.045em; margin: 10px 0 14px; font-weight: 500; }
      .auth-box h1 .serif { font-style: italic; }
      .auth-lead { color: var(--ink-muted); font-size: 12.5px; margin-bottom: 22px; max-width: 490px; }
      .auth-form { display: flex; flex-direction: column; gap: 14px; }
      .two { display: grid; grid-template-columns: 1fr 1fr; gap: 13px; }
      .form-alert { display: flex; gap: 9px; align-items: flex-start; background: var(--red-soft); color: var(--red); border-radius: 8px; padding: 11px 12px; font-size: 12px; }
      .script-toggle { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 3px; border: 1px solid var(--line-strong); border-radius: 8px; background: var(--surface); }
      .script-toggle button { border: 0; background: none; border-radius: 5px; padding: 6px 5px; cursor: pointer; font-family: var(--font-hanzi); font-size: 13px; color: var(--ink-muted); }
      .script-toggle button span { display: block; font-family: var(--font-body); font-size: 7.5px; letter-spacing: .05em; margin-top: 2px; }
      .script-toggle button.active { background: var(--red-soft); color: var(--red); }
      .legal { margin-top: 16px; font-size: 8.5px; color: var(--ink-muted); }
      .auth-art {
        margin: 12px 12px 12px 0; background: #1c1916; color: #f4ede1; border-radius: 22px;
        padding: 34px 40px; position: relative; overflow: hidden; display: flex; flex-direction: column;
      }
      .art-grain {
        position: absolute; inset: 0;
        background:
          radial-gradient(circle at 70% 15%, rgba(175,86,71,.24), transparent 35%),
          radial-gradient(circle at 5% 90%, rgba(180,132,68,.17), transparent 40%),
          repeating-linear-gradient(120deg, transparent 0 22px, rgba(255,255,255,.012) 22px 23px);
      }
      .art-top, .art-center, .art-steps { position: relative; z-index: 2; }
      .art-top { display: flex; justify-content: space-between; }
      .art-coord { font-family: monospace; font-size: 8px; color: #746b5e; letter-spacing: .08em; }
      .art-center { margin: auto 0; text-align: center; display: flex; flex-direction: column; align-items: center; }
      .art-hanzi { font-size: clamp(110px, 13vw, 180px); line-height: 1; color: #eee2d1; margin-bottom: 45px; position: relative; }
      .art-hanzi::after { content: ''; position: absolute; inset: -20px; border: 1px solid rgba(255,255,255,.08); border-radius: 50%; }
      .art-center p { font-size: 17px; letter-spacing: .1em; margin: 0 0 13px; color: #e8dac7; }
      .art-translation { max-width: 340px; font-family: var(--font-display); font-size: 14px; line-height: 1.6; color: #a99d8d; font-style: italic; }
      .art-source { margin-top: 13px; font-size: 8px; letter-spacing: .16em; text-transform: uppercase; color: #b8864f; font-weight: 800; }
      .art-steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0; border-top: 1px solid rgba(255,255,255,.1); padding-top: 20px; }
      .art-steps div { padding: 0 14px; border-right: 1px solid rgba(255,255,255,.1); }
      .art-steps div:last-child { border: 0; }
      .art-steps span { font-size: 8px; color: #b8864f; font-family: monospace; }
      .art-steps strong { display: block; font-family: var(--font-display); font-size: 16px; font-weight: 500; margin-top: 5px; }
      .art-steps p { font-size: 8.5px; color: #8f8476; line-height: 1.5; margin: 3px 0 0; }
      .art-seal { position: absolute; right: 27px; bottom: 28px; width: 32px; height: 32px; display: grid; place-items: center; border: 1px solid rgba(205,105,88,.55); color: #cc6d5d; border-radius: 5px; font-size: 17px; opacity: .7; z-index: 2; }
      @media (max-width: 1000px) {
        .auth-page { grid-template-columns: 1fr; }
        .auth-art { display: none; }
        .auth-main { padding: 20px 20px 35px; }
      }
      @media (max-width: 560px) {
        .two { grid-template-columns: 1fr; }
      }
    `,
  ],
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly translation = inject(TranslationService);

  fullName = '';
  email = '';
  password = '';
  confirmPassword = '';
  nativeLanguage = 'en';
  targetLevel = 1;
  script: 'simplified' | 'traditional' = 'simplified';
  terms = false;
  readonly loading = signal(false);
  readonly error = signal('');

  async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.error.set('');
    if (!this.fullName.trim() || !this.email.trim()) {
      this.error.set(this.translation.t('authentication.register_name_email_error'));
      return;
    }
    if (this.password.length < 8) {
      this.error.set(this.translation.t('authentication.password_length_error'));
      return;
    }
    if (this.password !== this.confirmPassword) {
      this.error.set(this.translation.t('authentication.password_match_error'));
      return;
    }
    if (!this.terms) {
      this.error.set(this.translation.t('authentication.terms_error'));
      return;
    }
    this.loading.set(true);
    try {
      await this.auth.register({
        full_name: this.fullName.trim(),
        email: this.email.trim(),
        password: this.password,
        target_level: this.targetLevel,
        target_script: this.script,
        native_language: this.nativeLanguage,
      });
      this.toast.success(this.translation.t('authentication.register_success'));
      await this.router.navigate(['/dashboard']);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
