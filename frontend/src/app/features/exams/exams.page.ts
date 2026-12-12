import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ExamSummary } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EmptyStateComponent } from '../../shared/empty-state.component';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { ProgressRingComponent } from '../../shared/progress-ring.component';

@Component({
  selector: 'app-exams',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, IconComponent, PageHeaderComponent, EmptyStateComponent, ProgressRingComponent],
  template: `
    <app-page-header
      eyebrow="Exam lab · timed simulation"
      title="Know the room before the day"
      subtitle="Full-screen mock examinations with section navigation, flagging, autosave, explanations, and performance analysis."
    >
      <a class="btn btn-ghost" routerLink="/progress"><app-icon name="chart" [size]="14" /> Performance</a>
    </app-page-header>

    <section class="exam-hero">
      <div class="hero-copy">
        <div class="row wrap"><span class="chip" style="background:rgba(255,255,255,.1);color:#e7cba8;border-color:rgba(255,255,255,.12)">HSK 3.0 + HSK 2.0</span><span class="chip" style="background:rgba(255,255,255,.05);color:#a99b89;border-color:rgba(255,255,255,.08)">Full-screen</span></div>
        <h2>Practice under<br />the same constraints.</h2>
        <p>A countdown changes how you read. Section navigation exposes hesitation. Our simulator keeps the pressure honest and the explanations close.</p>
        <div class="hero-actions">
          @if (recommended(); as exam) {
            <a class="btn btn-cream" [routerLink]="['/exams', exam.slug]">Start recommended mock <app-icon name="arrow-right" [size]="14" /></a>
          }
          <a class="btn btn-ghost-light" routerLink="/progress">View exam history</a>
        </div>
      </div>
      <div class="hero-stats">
        <div class="hero-stat"><strong>{{ exams().length }}</strong><span>mock formats</span></div>
        <div class="hero-stat"><strong>{{ examTypes().length }}</strong><span>exam systems</span></div>
        <div class="hero-stat"><strong>{{ attempts().length }}</strong><span>attempts recorded</span></div>
        <div class="readiness"><app-progress-ring [percent]="analytics()?.average_score ?? 0" [size]="74" [stroke]="5" color="#e4b88d" style="--ring-label:#fff6e8;--ring-label-muted:rgba(255,246,232,.58)" /><span>average score</span></div>
      </div>
    </section>

    <div class="exam-filters">
      <div class="type-tabs">
        <button type="button" [class.active]="type() === 'all'" (click)="type.set('all')">All</button>
        @for (item of examTypes(); track item) {
          <button type="button" [class.active]="type() === item" (click)="type.set(item)">{{ item }}</button>
        }
      </div>
      <div class="filters">
        <select class="select compact" [ngModel]="framework()" (ngModelChange)="framework.set($event)" aria-label="Framework">
          <option value="all">All frameworks</option>
          <option value="HSK 3.0">HSK 3.0</option>
          <option value="HSK 2.0">HSK 2.0 legacy</option>
          <option value="HSKK">HSKK</option>
          <option value="BCT">BCT</option>
          <option value="YCT">YCT</option>
          <option value="TOCFL">TOCFL</option>
          <option value="CTCSOL">CTCSOL</option>
        </select>
        <select class="select compact" [ngModel]="level()" (ngModelChange)="level.set($event)" aria-label="Level">
          <option [ngValue]="null">All levels</option>
          @for (n of [1,2,3,4,5,6,7,8,9]; track n) { <option [ngValue]="n">HSK {{ n }}</option> }
        </select>
      </div>
    </div>

    @if (loading()) {
      <div class="exam-grid">@for (i of [1,2,3,4]; track i) { <div class="skeleton" style="height: 310px"></div> }</div>
    } @else if (!filtered().length) {
      <app-empty-state icon="clipboard" title="No exams match" body="Try another framework or level. HSK 2.0 legacy and HSK 3.0 are kept separate." />
    } @else {
      <div class="exam-grid">
        @for (exam of filtered(); track exam.id) {
          <a class="exam-card" [routerLink]="['/exams', exam.slug]">
            <div class="exam-card-top">
              <div class="row wrap"><span class="exam-type">{{ exam.exam_type }}</span><span class="chip plain">{{ exam.framework }}</span></div>
              <span class="exam-level">{{ exam.level === 0 ? 'Intro' : 'HSK ' + exam.level }}</span>
            </div>
            <h3>{{ exam.title }}</h3>
            <p>{{ exam.description }}</p>
            <div class="section-pills">
              @for (section of exam.sections; track section.name) { <span>{{ section.name }} · {{ section.question_count }}</span> }
            </div>
            <div class="exam-facts">
              <span><app-icon name="clock" [size]="12" /> {{ exam.duration_minutes }} min</span>
              <span><app-icon name="target" [size]="12" /> {{ exam.total_points }} pts</span>
              <span><app-icon name="check" [size]="12" /> pass {{ exam.pass_score }}</span>
            </div>
            <div class="exam-card-foot">
              @if (exam.latest_attempt) {
                <div class="last-score"><span>Last score</span><strong [class.pass]="exam.latest_attempt.score >= exam.pass_score">{{ exam.latest_attempt.score }}</strong></div>
              } @else {
                <span class="not-attempted">Not attempted</span>
              }
              <span class="open-exam">Open briefing <app-icon name="arrow-right" [size]="12" /></span>
            </div>
          </a>
        }
      </div>
    }

    <p class="exam-disclaimer">Demonstration item bank: these papers are structured by specification but are not official HSK, HSKK, BCT, YCT, TOCFL, or CTCSOL materials. Academic review and calibration are required before certification use.</p>

    @if (attempts().length) {
      <section class="history-section">
        <div class="section-head"><div><p class="eyebrow">Recent attempts</p><h2>Your examination record</h2></div><a routerLink="/progress">Full analytics <app-icon name="arrow-right" [size]="12" /></a></div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Examination</th><th>Date</th><th>Score</th><th>Time</th><th>Status</th><th></th></tr></thead>
            <tbody>
              @for (attempt of attempts(); track attempt.id) {
                <tr>
                  <td><strong>{{ attempt.exam_title }}</strong><span class="table-sub">{{ attempt.exam_type }}</span></td>
                  <td>{{ attempt.submitted_at | date: 'mediumDate' }}</td>
                  <td><strong class="score-cell">{{ attempt.score ?? '—' }}</strong></td>
                  <td>{{ Math.round((attempt.time_spent_seconds || 0) / 60) }} min</td>
                  <td><span class="chip" [class.green]="attempt.status === 'submitted'">{{ attempt.status.replace('_', ' ') }}</span></td>
                  <td><a class="table-link" [routerLink]="['/exams', attempt.exam_slug || '', 'take', attempt.id]">Review</a></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }
  `,
  styles: [
    `
      .exam-hero { display: flex; justify-content: space-between; gap: 30px; align-items: center; background: #1c1916; color: #f4e9da; border-radius: 17px; padding: 30px; margin-bottom: 24px; position: relative; overflow: hidden; }
      .exam-hero::after { content: '考'; position: absolute; right: 31%; bottom: -60px; font-family: var(--font-hanzi); font-size: 210px; color: #fff; opacity: .025; }
      .hero-copy { position: relative; z-index: 1; }
      .exam-hero h2 { font-size: clamp(30px, 3.8vw, 45px); font-weight: 500; letter-spacing: -.045em; color: #fff6e9; margin: 11px 0 9px; }
      .hero-copy > p { max-width: 520px; font-size: 10.5px; line-height: 1.7; color: #a99b89; margin: 0; }
      .hero-actions { display: flex; gap: 8px; margin-top: 20px; flex-wrap: wrap; }
      .btn-cream { background: #f5ecdf; color: #712723; }
      .btn-ghost-light { border-color: rgba(255,255,255,.18); color: #d8c9b6; background: transparent; }
      .hero-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.1); border-radius: 10px; overflow: hidden; flex: 0 0 280px; position: relative; z-index: 1; }
      .hero-stat { background: #24201b; padding: 15px; }
      .hero-stat strong { display: block; font-family: var(--font-display); font-size: 29px; font-weight: 500; color: #e8d3b8; }
      .hero-stat span { display: block; font-size: 7px; text-transform: uppercase; letter-spacing: .08em; color: #8f8271; }
      .readiness { grid-column: span 2; background: #24201b; display: flex; align-items: center; gap: 12px; padding: 10px 15px; }
      .readiness span { font-size: 8px; color: #a99b89; text-transform: uppercase; letter-spacing: .08em; }
      .exam-filters { display: flex; justify-content: space-between; align-items: center; gap: 15px; margin-bottom: 16px; flex-wrap: wrap; }
      .type-tabs { display: flex; gap: 3px; flex-wrap: wrap; }
      .type-tabs button { border: 1px solid var(--line); background: var(--surface); border-radius: 99px; padding: 5px 10px; font-size: 8px; color: var(--ink-muted); cursor: pointer; }
      .type-tabs button.active { background: var(--red-soft); border-color: transparent; color: var(--red); font-weight: 700; }
      .filters { display: flex; gap: 6px; }
      .select.compact { width: 130px; min-height: 33px; padding: 6px 28px 6px 9px; font-size: 8px; background-position: calc(100% - 13px) 13px, calc(100% - 9px) 13px; }
      .exam-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
      .exam-card { border: 1px solid var(--line); border-radius: 12px; background: var(--surface); padding: 18px; text-decoration: none; color: var(--ink); display: flex; flex-direction: column; }
      .exam-card:hover { border-color: var(--red); transform: translateY(-2px); box-shadow: var(--shadow); }
      .exam-card-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
      .exam-type { font-size: 7px; font-weight: 800; color: var(--red); letter-spacing: .1em; }
      .exam-card-top .chip { font-size: 6.5px; padding: 2px 5px; }
      .exam-level { font-family: var(--font-display); font-size: 19px; color: var(--ink-muted); opacity: .55; }
      .exam-card h3 { font-size: 20px; font-weight: 500; margin: 13px 0 5px; letter-spacing: -.02em; }
      .exam-card > p { font-size: 8.5px; line-height: 1.55; color: var(--ink-muted); margin: 0 0 11px; min-height: 39px; }
      .section-pills { display: flex; gap: 4px; flex-wrap: wrap; margin-bottom: 11px; }
      .section-pills span { font-size: 6.5px; border: 1px solid var(--line); border-radius: 3px; padding: 2px 5px; color: var(--ink-muted); text-transform: capitalize; }
      .exam-facts { display: flex; gap: 11px; border-top: 1px solid var(--line); padding-top: 9px; margin-top: auto; font-size: 7.5px; color: var(--ink-muted); flex-wrap: wrap; }
      .exam-facts span { display: flex; gap: 3px; align-items: center; }
      .exam-card-foot { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 10px; }
      .last-score span { display: block; font-size: 6px; text-transform: uppercase; letter-spacing: .08em; color: var(--ink-muted); }
      .last-score strong { font-family: var(--font-display); font-size: 17px; font-weight: 500; color: var(--gold); }
      .last-score strong.pass { color: var(--green); }
      .not-attempted { font-size: 7px; color: var(--ink-muted); }
      .open-exam { font-size: 8px; color: var(--red); font-weight: 800; display: flex; align-items: center; gap: 3px; }
      .exam-disclaimer { font-size: 8px; color: var(--ink-muted); line-height: 1.55; margin: 18px 0 0; max-width: 800px; }
      .history-section { margin-top: 35px; }
      .history-section h2 { margin: 3px 0 0; font-size: 24px; font-weight: 500; }
      .table-sub { display: block; font-size: 7px; color: var(--ink-muted); margin-top: 1px; }
      .score-cell { font-family: var(--font-display); font-size: 17px; color: var(--green); }
      .table-link { font-size: 8px; color: var(--red); text-decoration: none; font-weight: 700; }
      @media (max-width: 1100px) { .exam-grid { grid-template-columns: repeat(2, 1fr); } }
      @media (max-width: 850px) {
        .exam-hero { flex-direction: column; align-items: flex-start; }
        .hero-stats { width: 100%; flex-basis: auto; }
        .readiness { grid-column: span 2; }
      }
      @media (max-width: 620px) { .exam-grid { grid-template-columns: 1fr; } .filters { width: 100%; } .filters .select { flex: 1; } }
    `,
  ],
})
export class ExamsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);
  readonly Math = Math;

  readonly exams = signal<ExamSummary[]>([]);
  readonly attempts = signal<any[]>([]);
  readonly analytics = signal<any | null>(null);
  readonly loading = signal(true);
  readonly type = signal('all');
  readonly framework = signal('all');
  readonly level = signal<number | null>(null);

  readonly examTypes = computed(() => [...new Set(this.exams().map((exam) => exam.exam_type))]);
  readonly filtered = computed(() =>
    this.exams().filter((exam) =>
      (this.type() === 'all' || exam.exam_type === this.type()) &&
      (this.framework() === 'all' || exam.framework === this.framework()) &&
      (this.level() === null || exam.level === this.level())
    )
  );
  readonly recommended = computed(() => this.filtered().find((exam) => exam.exam_type === 'HSK') ?? this.filtered()[0]);

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const exams = await firstValueFrom(this.api.get<ExamSummary[]>('/exams'));
      this.exams.set(exams);
      if (this.auth.isAuthenticated()) {
        const [attempts, analytics] = await Promise.all([
          firstValueFrom(this.api.get<any[]>('/attempts', { limit: 5 })),
          firstValueFrom(this.api.get<any>('/exam-analytics')),
        ]);
        this.attempts.set(attempts);
        this.analytics.set(analytics);
      }
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
