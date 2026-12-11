import { DecimalPipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Level } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { ModalComponent } from '../../shared/modal.component';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { ProgressRingComponent } from '../../shared/progress-ring.component';

@Component({
  selector: 'app-paths',
  standalone: true,
  imports: [RouterLink, FormsModule, DecimalPipe, IconComponent, PageHeaderComponent, ProgressRingComponent, ModalComponent],
  template: `
    <app-page-header
      eyebrow="Curriculum · HSK 3.0"
      title="Your learning path"
      subtitle="A complete ladder from the first tone to academic Chinese. Every level has a core track, practical branches, and a checkpoint."
    >
      <button class="btn btn-primary" type="button" (click)="planOpen.set(true)">
        <app-icon name="sparkles" [size]="15" /> Generate a study plan
      </button>
    </app-page-header>

    @if (loading()) {
      <div class="grid">
        @for (i of [1,2,3,4]; track i) { <div class="skeleton" style="height: 150px"></div> }
      </div>
    } @else {
      <div class="path-layout">
        <section class="path-main">
          @if (currentLevel(); as current) {
            <div class="current-banner">
              <div class="current-seal hanzi">{{ current.level_number === 0 ? '始' : '学' }}</div>
              <div class="grow">
                <p class="eyebrow" style="color:#f0c59b">Your position</p>
                <h2>{{ current.name }} <span>· {{ current.description }}</span></h2>
                <div class="current-meta">
                  <span><app-icon name="layers" [size]="13" /> {{ current.vocabulary_target }} word target</span>
                  <span><app-icon name="languages" [size]="13" /> {{ current.character_target }} character target</span>
                  <span><app-icon name="book-open" [size]="13" /> {{ current.course_count }} courses</span>
                </div>
              </div>
              <app-progress-ring [percent]="current.progress_percent ?? 0" [size]="86" [stroke]="6" color="#f1c99e" style="--ring-label:#fff6e8;--ring-label-muted:rgba(255,246,232,.58)" />
            </div>
          }

          <div class="ladder">
            @for (level of levels(); track level.id; let index = $index) {
              <article class="level-card" [class.current]="level.level_number === currentNumber()" [style.--accent]="level.accent">
                @if (index > 0) { <div class="ladder-line"></div> }
                <div class="level-marker">
                  <span>{{ level.level_number === 0 ? '0' : level.level_number }}</span>
                </div>
                <div class="level-card-body">
                  <div class="level-title-row">
                    <div>
                      <div class="row wrap">
                        <h2>{{ level.name }}</h2>
                        @if (level.level_number === currentNumber()) { <span class="chip red">You are here</span> }
                        @if (level.level_number < currentNumber()) { <span class="chip green">Earlier stage</span> }
                      </div>
                      <p>{{ level.description }}</p>
                    </div>
                    <div class="level-targets">
                      <div><strong>{{ level.vocabulary_target | number }}</strong><span>words</span></div>
                      <div><strong>{{ level.character_target | number }}</strong><span>characters</span></div>
                    </div>
                  </div>
                  <div class="level-meta">
                    <div class="level-progress">
                      <span>{{ level.progress_percent ?? 0 }}% path progress</span>
                      <div class="bar"><span [style.width.%]="level.progress_percent ?? 0" [style.background]="level.accent"></span></div>
                    </div>
                    <span class="text-xs muted">{{ level.course_count }} courses · {{ level.lesson_count }} lessons</span>
                    <a class="btn btn-ghost btn-sm" [routerLink]="['/courses']" [queryParams]="{ level: level.level_number }">
                      Explore level <app-icon name="arrow-right" [size]="12" />
                    </a>
                  </div>
                </div>
              </article>
            }
          </div>
        </section>

        <aside class="path-side">
          <div class="side-card">
            <p class="eyebrow">How the path works</p>
            <h3>Sequence, not a playlist.</h3>
            <p>Lessons are ordered by prerequisite knowledge. Each level ends in a checkpoint before the next stage opens in your recommended plan.</p>
            <div class="principle"><span class="principle-icon"><app-icon name="volume" [size]="15" /></span><div><strong>Sound first</strong><p>Pinyin and tones anchor every new word.</p></div></div>
            <div class="principle"><span class="principle-icon"><app-icon name="languages" [size]="15" /></span><div><strong>Characters second</strong><p>Radicals and components make Hanzi learnable.</p></div></div>
            <div class="principle"><span class="principle-icon"><app-icon name="message" [size]="15" /></span><div><strong>Use it early</strong><p>Speaking and listening from the first lesson.</p></div></div>
            <div class="principle"><span class="principle-icon"><app-icon name="clipboard" [size]="15" /></span><div><strong>Prove it regularly</strong><p>Section drills and timed mocks expose gaps.</p></div></div>
          </div>

          <div class="side-card warm">
            <div class="row-between"><span class="chip gold">Recommended</span><app-icon name="sparkles" [size]="16" /></div>
            <h3>A plan built around your calendar.</h3>
            <p>Tell us your target and available time. We will turn the curriculum into a weekly rhythm and realistic milestones.</p>
            <button class="btn btn-primary btn-sm" type="button" (click)="planOpen.set(true)">Build my plan <app-icon name="arrow-right" [size]="13" /></button>
          </div>

          <div class="side-card">
            <p class="eyebrow">Curriculum versions</p>
            <div class="version-row"><span>HSK 3.0</span><span class="chip green">Active</span></div>
            <p class="text-xs muted mt-1">Nine levels · integrated four skills · translation for 7–9.</p>
            <div class="version-row mt-2"><span>HSK 2.0 legacy</span><span class="chip">Exam support</span></div>
            <p class="text-xs muted mt-1">Kept separate in the Exam Lab for candidates using the six-level specification.</p>
          </div>
        </aside>
      </div>
    }

    <app-modal
      [open]="planOpen()"
      title="Generate your study plan"
      subtitle="A transparent schedule grounded in the real curriculum."
      [wide]="!!plan()"
      (close)="closePlan()"
    >
      @if (!plan()) {
        <form class="plan-form" (submit)="generate($event)">
          <div class="form-row">
            <label class="field">
              <span class="label">Current level</span>
              <select class="select" [(ngModel)]="form.current_level" name="current">
                @for (level of levels(); track level.id) {
                  <option [ngValue]="level.level_number">{{ level.name }}</option>
                }
              </select>
            </label>
            <label class="field">
              <span class="label">Target level</span>
              <select class="select" [(ngModel)]="form.target_level" name="target">
                @for (level of levels(); track level.id) {
                  <option [ngValue]="level.level_number">{{ level.name }}</option>
                }
              </select>
            </label>
          </div>
          <div class="form-row">
            <label class="field">
              <span class="label">Timeline</span>
              <select class="select" [(ngModel)]="form.weeks" name="weeks">
                <option [ngValue]="4">4 weeks · intensive</option>
                <option [ngValue]="8">8 weeks</option>
                <option [ngValue]="12">12 weeks · recommended</option>
                <option [ngValue]="24">24 weeks · steady</option>
                <option [ngValue]="52">1 year</option>
              </select>
            </label>
            <label class="field">
              <span class="label">Minutes per day</span>
              <input class="input" type="number" min="10" max="240" [(ngModel)]="form.minutes_per_day" name="minutes" />
            </label>
          </div>
          <div class="field">
            <span class="label">Focus skills</span>
            <div class="focus-chips">
              @for (item of focusOptions; track item) {
                <button type="button" class="focus-chip" [class.active]="form.focus.includes(item)" (click)="toggleFocus(item)">
                  <app-icon name="check" [size]="11" /> {{ item }}
                </button>
              }
            </div>
          </div>
          <p class="text-xs muted" style="margin: 0">The generator uses lesson counts, level targets, and your available time. It does not send data to an AI provider.</p>
          <button class="btn btn-primary w-full" type="submit" [disabled]="generating()">
            @if (generating()) { <span class="spinner"></span> Building plan… } @else { Generate my path <app-icon name="arrow-right" [size]="14" /> }
          </button>
        </form>
      } @else {
        @if (plan(); as p) {
          <div class="plan-result">
            <div class="plan-summary">
              <div><span>Path</span><strong>HSK {{ p.current_level }} → HSK {{ p.target_level }}</strong></div>
              <div><span>Cadence</span><strong>{{ p.minutes_per_day }} min/day</strong></div>
              <div><span>Timeline</span><strong>{{ p.weeks }} weeks</strong></div>
              <div><span>Lessons</span><strong>{{ p.total_lessons }}</strong></div>
            </div>
            <div class="plan-note" [class.warn]="!p.feasible">
              <app-icon [name]="p.feasible ? 'check' : 'alert'" [size]="16" />
              <div><strong>{{ p.feasible ? 'This pace is realistic.' : 'This target needs a longer runway.' }}</strong><p>{{ p.recommendation }}</p></div>
            </div>
            <div class="plan-columns">
              <div>
                <h4>Weekly rhythm</h4>
                @for (day of p.weekly_rhythm; track day.day) {
                  <div class="rhythm-row"><strong>{{ day.day }}</strong><span>{{ day.activity }}</span><em>{{ day.minutes }}m</em></div>
                }
              </div>
              <div>
                <h4>Milestones</h4>
                @for (milestone of p.milestones; track milestone.week) {
                  <div class="milestone-row">
                    <span class="week">W{{ milestone.week }}</span>
                    <div><strong>{{ milestone.title }}</strong><span>{{ milestone.target }}</span></div>
                  </div>
                }
              </div>
            </div>
            <div class="plan-actions">
              <button class="btn btn-ghost btn-sm" type="button" (click)="plan.set(null)">Adjust plan</button>
              <a class="btn btn-primary btn-sm" [routerLink]="['/courses']" [queryParams]="{ level: p.current_level }" (click)="closePlan()">Start level {{ p.current_level }} <app-icon name="arrow-right" [size]="12" /></a>
            </div>
            <p class="text-xs muted" style="margin: 0">{{ p.disclaimer }}</p>
          </div>
        }
      }
    </app-modal>
  `,
  styles: [
    `
      .path-layout { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 25px; align-items: start; }
      .current-banner {
        display: flex; align-items: center; gap: 18px; padding: 24px; border-radius: var(--radius);
        background: #26221d; color: #f4eadc; margin-bottom: 18px; position: relative; overflow: hidden;
      }
      .current-seal { width: 55px; height: 55px; border: 1px solid rgba(255,255,255,.18); color: #e2b387; display: grid; place-items: center; border-radius: 12px; font-size: 30px; flex: 0 0 auto; }
      .current-banner h2 { margin: 3px 0 7px; font-size: 25px; font-weight: 500; color: #fff6e8; }
      .current-banner h2 span { font-family: var(--font-body); font-size: 10px; color: #a99b89; font-weight: 400; margin-left: 7px; }
      .current-meta { display: flex; gap: 18px; flex-wrap: wrap; font-size: 9px; color: #b3a594; }
      .current-meta span { display: flex; align-items: center; gap: 5px; }
      .ladder { display: flex; flex-direction: column; gap: 10px; }
      .level-card { display: flex; gap: 15px; position: relative; }
      .level-marker { width: 38px; flex: 0 0 auto; display: flex; flex-direction: column; align-items: center; padding-top: 21px; }
      .level-marker span {
        width: 29px; height: 29px; border-radius: 50%; background: var(--surface); border: 1px solid var(--line-strong);
        display: grid; place-items: center; font-family: var(--font-display); font-size: 13px; font-weight: 600;
        color: var(--accent); z-index: 2;
      }
      .level-card.current .level-marker span { background: var(--accent); color: #fffaf2; border-color: var(--accent); }
      .ladder-line { position: absolute; left: 18px; top: 0; bottom: calc(100% - 35px); width: 1px; background: var(--line-strong); }
      .level-card-body { flex: 1; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 19px 20px; min-width: 0; }
      .level-card.current .level-card-body { border-color: color-mix(in srgb, var(--accent) 35%, var(--line)); box-shadow: 0 8px 28px color-mix(in srgb, var(--accent) 8%, transparent); }
      .level-title-row { display: flex; justify-content: space-between; gap: 20px; }
      .level-title-row h2 { margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -.02em; }
      .level-title-row p { margin: 7px 0 0; font-size: 11px; color: var(--ink-muted); max-width: 540px; line-height: 1.6; }
      .level-targets { display: flex; gap: 17px; flex: 0 0 auto; }
      .level-targets div { text-align: right; }
      .level-targets strong { display: block; font-family: var(--font-display); font-size: 17px; font-weight: 500; }
      .level-targets span { font-size: 8px; text-transform: uppercase; letter-spacing: .09em; color: var(--ink-muted); }
      .level-meta { margin-top: 16px; display: flex; align-items: center; gap: 18px; flex-wrap: wrap; }
      .level-progress { flex: 1; min-width: 160px; }
      .level-progress > span { display: block; font-size: 8px; color: var(--ink-muted); margin-bottom: 5px; }
      .level-progress .bar { height: 5px; }
      .level-meta .btn { margin-left: auto; }
      .path-side { display: flex; flex-direction: column; gap: 14px; position: sticky; top: calc(var(--header) + 18px); }
      .side-card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 19px; }
      .side-card h3 { margin: 5px 0 8px; font-size: 19px; font-weight: 500; }
      .side-card > p { font-size: 10.5px; line-height: 1.65; color: var(--ink-muted); }
      .principle { display: flex; gap: 9px; margin-top: 13px; }
      .principle-icon { width: 28px; height: 28px; border-radius: 7px; display: grid; place-items: center; background: var(--red-soft); color: var(--red); flex: 0 0 auto; }
      .principle strong { display: block; font-size: 10px; }
      .principle p { margin: 2px 0 0; font-size: 8.5px; line-height: 1.5; color: var(--ink-muted); }
      .side-card.warm { background: linear-gradient(145deg, var(--red-soft), var(--surface)); }
      .side-card.warm h3 { color: var(--red-deep); }
      .version-row { display: flex; align-items: center; justify-content: space-between; font-size: 10px; font-weight: 700; }
      .plan-form { display: flex; flex-direction: column; gap: 15px; }
      .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
      .focus-chips { display: flex; gap: 6px; flex-wrap: wrap; }
      .focus-chip { border: 1px solid var(--line-strong); background: var(--surface); border-radius: 99px; padding: 6px 10px; font-size: 9px; text-transform: capitalize; color: var(--ink-muted); cursor: pointer; display: flex; align-items: center; gap: 4px; }
      .focus-chip.active { border-color: var(--red); background: var(--red-soft); color: var(--red); font-weight: 700; }
      .plan-result { display: flex; flex-direction: column; gap: 15px; }
      .plan-summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
      .plan-summary div { background: var(--surface-2); padding: 11px; border-radius: 8px; }
      .plan-summary span { display: block; font-size: 7.5px; text-transform: uppercase; letter-spacing: .1em; color: var(--ink-muted); font-weight: 800; }
      .plan-summary strong { display: block; font-size: 11px; margin-top: 4px; }
      .plan-note { display: flex; gap: 9px; padding: 11px 13px; border-radius: 8px; background: var(--green-soft); color: var(--green); }
      .plan-note.warn { background: var(--gold-soft); color: var(--gold); }
      .plan-note strong { font-size: 10px; display: block; color: var(--ink); }
      .plan-note p { margin: 2px 0 0; font-size: 9px; color: var(--ink-soft); line-height: 1.5; }
      .plan-columns { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; }
      .plan-columns h4 { font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--ink-muted); margin: 0 0 9px; }
      .rhythm-row { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--line); font-size: 9px; }
      .rhythm-row strong { width: 60px; flex: 0 0 auto; color: var(--ink); }
      .rhythm-row span { flex: 1; color: var(--ink-muted); }
      .rhythm-row em { font-style: normal; color: var(--red); font-weight: 700; font-size: 8px; }
      .milestone-row { display: flex; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--line); }
      .milestone-row .week { font-size: 8px; font-weight: 800; color: var(--red); background: var(--red-soft); padding: 3px 5px; border-radius: 4px; height: fit-content; }
      .milestone-row strong { display: block; font-size: 9px; }
      .milestone-row div span { display: block; font-size: 8px; color: var(--ink-muted); margin-top: 1px; }
      .plan-actions { display: flex; justify-content: flex-end; gap: 8px; }
      @media (max-width: 1100px) {
        .path-layout { grid-template-columns: 1fr; }
        .path-side { position: static; display: grid; grid-template-columns: repeat(3, 1fr); }
      }
      @media (max-width: 750px) {
        .path-side { grid-template-columns: 1fr; }
        .level-title-row { flex-direction: column; gap: 10px; }
        .level-targets { justify-content: flex-start; }
        .form-row, .plan-columns, .plan-summary { grid-template-columns: 1fr 1fr; }
        .current-banner { align-items: flex-start; }
        .current-banner app-progress-ring { display: none; }
        .current-banner h2 span { display: block; margin: 4px 0 0; }
      }
      @media (max-width: 520px) {
        .form-row, .plan-columns, .plan-summary { grid-template-columns: 1fr; }
        .current-seal { display: none; }
        .level-targets { gap: 20px; }
      }
    `,
  ],
})
export class PathsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  readonly levels = signal<Level[]>([]);
  readonly loading = signal(true);
  readonly planOpen = signal(false);
  readonly generating = signal(false);
  readonly plan = signal<any | null>(null);
  readonly focusOptions = ['listening', 'speaking', 'reading', 'writing', 'vocabulary', 'grammar'];

  form = {
    current_level: this.auth.user()?.profile?.current_level ?? 0,
    target_level: this.auth.user()?.profile?.target_level ?? 3,
    weeks: 12,
    minutes_per_day: this.auth.user()?.daily_goal_minutes ?? 20,
    focus: ['listening', 'speaking', 'vocabulary'],
  };

  ngOnInit(): void {
    void this.load();
  }

  currentNumber(): number {
    return this.form.current_level;
  }

  currentLevel(): Level | undefined {
    return this.levels().find((level) => level.level_number === this.currentNumber());
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const levels = await firstValueFrom(this.api.get<Level[]>('/levels'));
      this.levels.set(levels);
      const profile = this.auth.user()?.profile;
      if (profile) {
        this.form.current_level = profile.current_level;
        this.form.target_level = profile.target_level;
      }
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  toggleFocus(item: string): void {
    const has = this.form.focus.includes(item);
    this.form.focus = has ? this.form.focus.filter((value) => value !== item) : [...this.form.focus, item];
  }

  async generate(event: Event): Promise<void> {
    event.preventDefault();
    this.generating.set(true);
    try {
      const plan = await firstValueFrom(this.api.post<any>('/learning-path/generate', this.form));
      this.plan.set(plan);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.generating.set(false);
    }
  }

  closePlan(): void {
    this.planOpen.set(false);
    this.plan.set(null);
  }
}