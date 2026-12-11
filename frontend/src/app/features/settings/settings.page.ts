import { Component, inject, OnInit, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ThemeService } from '../../core/theme.service';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [FormsModule, RouterLink, TitleCasePipe, IconComponent, AvatarComponent, PageHeaderComponent],
  template: `
    <app-page-header
      eyebrow="Account & preferences"
      title="Settings"
      subtitle="Your level, target, calendar, and display preferences. Changes affect recommendations and review defaults."
    >
      @if (auth.user(); as user) {
        <button class="btn btn-primary" type="button" (click)="save()" [disabled]="saving()">
          @if (saving()) { <span class="spinner"></span> Saving… } @else { <app-icon name="check" [size]="14" /> Save changes }
        </button>
      }
    </app-page-header>

    @if (auth.user(); as user) {
      <div class="settings-layout">
        <main class="settings-main">
          <section class="settings-card">
            <div class="profile-strip">
              <app-avatar [name]="user.full_name" [color]="user.avatar_color" [size]="58" />
              <div><h2>{{ user.full_name }}</h2><p>{{ user.email }} · {{ user.role | titlecase }}</p></div>
              <span class="chip gold">{{ user.xp }} XP</span>
            </div>
            <div class="form-grid">
              <label class="field"><span class="label">Full name</span><input class="input" [(ngModel)]="form.full_name" /></label>
              <label class="field"><span class="label">Email</span><input class="input" [value]="user.email" disabled /></label>
              <label class="field"><span class="label">Current level</span><select class="select" [(ngModel)]="form.current_level">@for (n of levels; track n) { <option [ngValue]="n">{{ n === 0 ? 'Foundations' : 'HSK ' + n }}</option> }</select></label>
              <label class="field"><span class="label">Target level</span><select class="select" [(ngModel)]="form.target_level">@for (n of levels; track n) { <option [ngValue]="n">{{ n === 0 ? 'Foundations' : 'HSK ' + n }}</option> }</select></label>
              <label class="field"><span class="label">Native language</span><select class="select" [(ngModel)]="form.native_language"><option value="en">English</option><option value="id">Bahasa Indonesia</option><option value="other">Other</option></select></label>
              <label class="field"><span class="label">Character script</span><select class="select" [(ngModel)]="form.target_script"><option value="simplified">Simplified 简体</option><option value="traditional">Traditional 繁體</option></select></label>
            </div>
          </section>

          <section class="settings-card">
            <div class="card-head"><div><p class="eyebrow">Learning plan</p><h2>Calendar & cadence</h2></div><span class="hanzi head-mark">习</span></div>
            <div class="form-grid">
              <label class="field"><span class="label">Target examination date</span><input class="input" type="date" [(ngModel)]="form.exam_date" /></label>
              <label class="field"><span class="label">Daily goal (minutes)</span><input class="input" type="number" min="5" max="240" [(ngModel)]="form.daily_goal_minutes" /></label>
              <label class="field"><span class="label">Weekly study time (minutes)</span><input class="input" type="number" min="0" max="3000" [(ngModel)]="form.weekly_minutes" /></label>
              <label class="field"><span class="label">Why are you learning?</span><input class="input" [(ngModel)]="form.bio" placeholder="A short reminder for your future self." /></label>
            </div>
            <p class="helper">The path generator uses these values to estimate pace and create a weekly rhythm. It never changes your answers or examination scores.</p>
          </section>

          <section class="settings-card">
            <div class="card-head"><div><p class="eyebrow">Appearance</p><h2>Theme</h2></div></div>
            <div class="theme-grid">
              <button type="button" class="theme-option" [class.active]="!theme.isDark()" (click)="theme.set('light')">
                <div class="theme-preview light"><span></span><span></span><span></span></div>
                <div><strong>Warm ivory</strong><span>Light mode · paper & ink</span></div>
                @if (!theme.isDark()) { <app-icon name="check" [size]="14" /> }
              </button>
              <button type="button" class="theme-option" [class.active]="theme.isDark()" (click)="theme.set('dark')">
                <div class="theme-preview dark"><span></span><span></span><span></span></div>
                <div><strong>Ink & seal</strong><span>Dark mode · low-light reading</span></div>
                @if (theme.isDark()) { <app-icon name="check" [size]="14" /> }
              </button>
            </div>
          </section>

          <section class="settings-card">
            <div class="card-head"><div><p class="eyebrow">Membership</p><h2>Plans</h2></div><span class="chip gold">Demo</span></div>
            <div class="plan-grid">
              <div class="plan selected"><div class="row-between"><strong>Learner</strong><span class="chip green">Current</span></div><p>Full curriculum, review engine, three mocks per month, and local AI coach.</p><span class="price">$0</span></div>
              <div class="plan"><div class="row-between"><strong>Scholar</strong><span class="chip plain">Planned</span></div><p>Unlimited mocks, model-backed AI feedback, writing review credits, and certificates.</p><span class="price">$12<small>/mo</small></span></div>
              <div class="plan"><div class="row-between"><strong>Academy</strong><span class="chip plain">Planned</span></div><p>Teacher groups, live classes, custom examinations, and institution analytics.</p><span class="price">Custom</span></div>
            </div>
            <p class="helper">Payment integration is intentionally disabled in this demonstration. Plan entitlements are modelled in the backend but not enforced.</p>
          </section>

          <section class="settings-card danger">
            <div><p class="eyebrow">Session</p><h2>Sign out of this device</h2><p>Your progress is saved on the server. Local writing drafts remain in this browser until submitted or cleared.</p></div>
            <button class="btn btn-ghost" type="button" (click)="auth.logout()"><app-icon name="logout" [size]="14" /> Sign out</button>
          </section>
        </main>

        <aside class="settings-side">
          <div class="side-card">
            <p class="eyebrow">Profile snapshot</p>
            <div class="snapshot"><span>Current</span><strong>{{ form.current_level === 0 ? 'Foundations' : 'HSK ' + form.current_level }}</strong></div>
            <div class="snapshot"><span>Target</span><strong>{{ form.target_level === 0 ? 'Foundations' : 'HSK ' + form.target_level }}</strong></div>
            <div class="snapshot"><span>Daily goal</span><strong>{{ form.daily_goal_minutes }} min</strong></div>
            <div class="snapshot"><span>Script</span><strong>{{ form.target_script === 'simplified' ? '简体' : '繁體' }}</strong></div>
            @if (form.exam_date) { <div class="snapshot"><span>Exam date</span><strong>{{ form.exam_date }}</strong></div> }
            <a class="btn btn-ghost btn-sm w-full mt-2" routerLink="/paths">Adjust my learning plan</a>
          </div>
          <div class="side-card">
            <p class="eyebrow">Data & privacy</p>
            <p class="privacy">Progress, exam attempts, writing, and speaking submissions are stored by this platform. AI conversations are sent to the configured provider only when an API key is present; otherwise a local demo coach responds.</p>
            <a class="side-link" routerLink="/progress">View my progress summary <app-icon name="chart" [size]="11" /></a>
          </div>
          <div class="side-card warm">
            <p class="eyebrow">Need to reset?</p>
            <p class="privacy">This demo does not expose destructive account deletion through the UI. A production platform should provide export and deletion workflows with confirmation.</p>
          </div>
        </aside>
      </div>
    }
  `,
  styles: [
    `
      .settings-layout { display: grid; grid-template-columns: minmax(0, 1fr) 270px; gap: 16px; align-items: start; }
      .settings-main { display: flex; flex-direction: column; gap: 12px; }
      .settings-card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 22px; }
      .profile-strip { display: flex; align-items: center; gap: 13px; padding-bottom: 17px; margin-bottom: 16px; border-bottom: 1px solid var(--line); }
      .profile-strip h2 { margin: 0; font-size: 22px; font-weight: 500; }
      .profile-strip p { margin: 2px 0 0; font-size: 8px; color: var(--ink-muted); }
      .profile-strip .chip { margin-left: auto; }
      .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 13px; }
      .card-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px; }
      .card-head h2 { margin: 3px 0 0; font-size: 22px; font-weight: 500; }
      .head-mark { font-size: 34px; color: var(--red); opacity: .12; }
      .helper { font-size: 8px; line-height: 1.6; color: var(--ink-muted); margin: 13px 0 0; }
      .theme-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
      .theme-option { display: flex; align-items: center; gap: 11px; border: 1px solid var(--line); background: var(--surface); border-radius: 9px; padding: 10px; cursor: pointer; color: var(--ink); text-align: left; }
      .theme-option.active { border-color: var(--red); }
      .theme-option > div:nth-child(2) { flex: 1; }
      .theme-option strong { display: block; font-size: 9px; }
      .theme-option span { display: block; font-size: 7px; color: var(--ink-muted); margin-top: 1px; }
      .theme-option > app-icon { color: var(--red); }
      .theme-preview { width: 46px; height: 34px; border-radius: 5px; padding: 5px; display: flex; flex-direction: column; gap: 3px; flex: 0 0 auto; border: 1px solid var(--line); }
      .theme-preview span { display: block; height: 4px; border-radius: 2px; width: 80%; }
      .theme-preview.light { background: #f4efe5; }
      .theme-preview.light span { background: #a33a34; }
      .theme-preview.light span:nth-child(2) { background: #8a8173; width: 55%; }
      .theme-preview.dark { background: #1c1a17; }
      .theme-preview.dark span { background: #cf6357; }
      .theme-preview.dark span:nth-child(2) { background: #938878; width: 55%; }
      .plan-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
      .plan { border: 1px solid var(--line); border-radius: 8px; padding: 13px; }
      .plan.selected { border-color: var(--red); background: color-mix(in srgb, var(--red-soft) 35%, var(--surface)); }
      .plan strong { font-size: 10px; }
      .plan .chip { font-size: 6px; padding: 2px 5px; }
      .plan p { font-size: 7.5px; line-height: 1.5; color: var(--ink-muted); min-height: 47px; margin: 8px 0; }
      .price { font-family: var(--font-display); font-size: 21px; font-weight: 500; }
      .price small { font-family: var(--font-body); font-size: 7px; color: var(--ink-muted); }
      .danger { display: flex; justify-content: space-between; align-items: center; gap: 20px; }
      .danger h2 { font-size: 18px; margin: 3px 0 4px; }
      .danger p:last-child { font-size: 8px; color: var(--ink-muted); margin: 0; line-height: 1.55; }
      .settings-side { display: flex; flex-direction: column; gap: 11px; position: sticky; top: calc(var(--header) + 16px); }
      .side-card { border: 1px solid var(--line); border-radius: 10px; background: var(--surface); padding: 16px; }
      .snapshot { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid var(--line); font-size: 8px; color: var(--ink-muted); }
      .snapshot strong { color: var(--ink); }
      .privacy { font-size: 8px; line-height: 1.6; color: var(--ink-muted); }
      .side-link { display: flex; align-items: center; gap: 4px; font-size: 8px; color: var(--red); text-decoration: none; font-weight: 700; }
      .side-card.warm { background: var(--surface-2); }
      @media (max-width: 1000px) { .settings-layout { grid-template-columns: 1fr; } .settings-side { position: static; display: grid; grid-template-columns: repeat(3, 1fr); } }
      @media (max-width: 720px) { .form-grid { grid-template-columns: 1fr; } .settings-side { grid-template-columns: 1fr; } .theme-grid, .plan-grid { grid-template-columns: 1fr; } .danger { flex-direction: column; align-items: flex-start; } }
    `,
  ],
})
export class SettingsPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  private readonly toast = inject(ToastService);

  readonly saving = signal(false);
  readonly levels = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  form: any = {
    full_name: '',
    current_level: 0,
    target_level: 3,
    native_language: 'en',
    target_script: 'simplified',
    exam_date: null,
    weekly_minutes: 120,
    daily_goal_minutes: 20,
    bio: '',
  };

  ngOnInit(): void {
    const user = this.auth.user();
    if (user) {
      this.form = {
        full_name: user.full_name,
        current_level: user.profile?.current_level ?? 0,
        target_level: user.profile?.target_level ?? 3,
        native_language: user.profile?.native_language ?? 'en',
        target_script: user.profile?.target_script ?? 'simplified',
        exam_date: user.profile?.exam_date ?? null,
        weekly_minutes: user.profile?.weekly_minutes ?? 120,
        daily_goal_minutes: user.daily_goal_minutes ?? 20,
        bio: user.profile?.bio ?? '',
      };
    }
  }

  async save(): Promise<void> {
    this.saving.set(true);
    try {
      const payload = { ...this.form, exam_date: this.form.exam_date || null };
      const user = await firstValueFrom(this.api.patch<any>('/auth/profile', payload));
      this.auth.updateUser(user);
      this.toast.success('Settings saved. Recommendations will use the new target.');
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }
}
