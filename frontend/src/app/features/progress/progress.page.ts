import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { Achievement, Analytics, DashboardData } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { ProgressRingComponent } from '../../shared/progress-ring.component';

@Component({
  selector: 'app-progress',
  standalone: true,
  imports: [RouterLink, DatePipe, TitleCasePipe, IconComponent, PageHeaderComponent, ProgressRingComponent],
  template: `
    <app-page-header
      eyebrow="Learning analytics"
      title="My progress"
      subtitle="A record of what you have actually built: time, retrieval, completion, and performance under examination conditions."
    >
      <a class="btn btn-ghost" routerLink="/exams"><app-icon name="clipboard" [size]="14" /> Take a mock</a>
    </app-page-header>

    @if (loading()) {
      <div class="stat-grid">@for (i of [1,2,3,4]; track i) { <div class="skeleton" style="height: 130px"></div> }</div>
    } @else if (analytics(); as a) {
      <div class="stat-grid">
        <div class="stat-card card"><span class="stat-icon red"><app-icon name="flame" [size]="18" /></span><div><strong class="stat-value">{{ dashboard()?.stats?.streak ?? 0 }}</strong><span class="stat-label">day streak</span></div><small>{{ a.total_minutes_week }} min this week</small></div>
        <div class="stat-card card"><span class="stat-icon green"><app-icon name="book-open" [size]="18" /></span><div><strong class="stat-value">{{ a.lessons_completed }}</strong><span class="stat-label">lessons completed</span></div><small>Across all enrolled tracks</small></div>
        <div class="stat-card card"><span class="stat-icon gold"><app-icon name="repeat" [size]="18" /></span><div><strong class="stat-value">{{ a.vocabulary.mastered }}</strong><span class="stat-label">words mastered</span></div><small>{{ a.vocabulary.tracked }} tracked · {{ a.vocabulary.due }} due</small></div>
        <div class="stat-card card"><span class="stat-icon blue"><app-icon name="clipboard" [size]="18" /></span><div><strong class="stat-value">{{ a.exam_timeline.length }}</strong><span class="stat-label">exams completed</span></div><small>Average {{ dashboard()?.stats?.average_exam_score ?? 0 }}%</small></div>
      </div>

      <div class="progress-grid">
        <section class="chart-card card card-pad">
          <div class="section-head"><div><p class="eyebrow">Weekly rhythm</p><h2>Study minutes</h2><p>{{ a.total_minutes_week }} minutes across this week</p></div><span class="chip green">Live</span></div>
          <div class="line-chart">
            <svg viewBox="0 0 700 190" preserveAspectRatio="none" aria-label="Weekly study minutes">
              <defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--red)" stop-opacity=".22" /><stop offset="100%" stop-color="var(--red)" stop-opacity="0" /></linearGradient></defs>
              <line x1="20" y1="30" x2="680" y2="30" stroke="var(--line)" />
              <line x1="20" y1="85" x2="680" y2="85" stroke="var(--line)" />
              <line x1="20" y1="140" x2="680" y2="140" stroke="var(--line)" />
              <path [attr.d]="areaPath()" fill="url(#areaFill)" />
              <polyline [attr.points]="linePoints()" fill="none" stroke="var(--red)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
              @for (point of points(); track $index) {
                <circle [attr.cx]="point.x" [attr.cy]="point.y" r="4" fill="var(--surface)" stroke="var(--red)" stroke-width="2" />
              }
            </svg>
            <div class="chart-labels">
              @for (day of a.weekly; track day.date) { <span>{{ day.label }}</span> }
            </div>
            <div class="chart-values">
              @for (day of a.weekly; track day.date) { <span>{{ day.minutes }}m</span> }
            </div>
          </div>
          <div class="chart-legend"><span><i></i>Minutes studied</span><span>Daily goal: {{ dashboard()?.daily_goal?.target_minutes ?? 0 }} min</span></div>
        </section>

        <section class="retention-card card card-pad">
          <div class="section-head"><div><p class="eyebrow">Retrieval health</p><h2>Vocabulary</h2></div></div>
          <div class="retention-main"><app-progress-ring [percent]="a.vocabulary.retention" [size]="136" [stroke]="8" color="var(--green)" /><p>Estimated mastery<br /><span>stability ≥ 21 days</span></p></div>
          <div class="retention-rows">
            <div><span>Tracked</span><strong>{{ a.vocabulary.tracked }}</strong></div>
            <div><span>Mastered</span><strong>{{ a.vocabulary.mastered }}</strong></div>
            <div><span>Due now</span><strong class="red">{{ a.vocabulary.due }}</strong></div>
          </div>
          <a class="btn btn-soft btn-sm w-full" routerLink="/vocabulary"><app-icon name="repeat" [size]="13" /> Review due cards</a>
        </section>

        <section class="skill-card card card-pad">
          <div class="section-head"><div><p class="eyebrow">Exam performance</p><h2>Skill profile</h2></div><a routerLink="/exams">Exam lab</a></div>
          @if (a.exam_sections.length) {
            @for (section of a.exam_sections; track section.section) {
              <div class="skill-row"><div class="row-between"><span>{{ section.section }}</span><strong>{{ section.score }}%</strong></div><div class="bar"><span [style.width.%]="section.score" [style.background]="section.score >= 60 ? 'var(--green)' : 'var(--red)'"></span></div></div>
            }
          } @else {
            <p class="muted text-sm">Take a mock examination to build a section-level skill profile.</p>
            <a class="btn btn-ghost btn-sm" routerLink="/exams">Choose a mock exam</a>
          }
          <div class="exam-date">
            <app-icon name="calendar" [size]="16" />
            <div>@if (dashboard()?.exam_date) { <strong>{{ dashboard()?.days_to_exam }} days until your target date</strong><span>{{ dashboard()?.exam_date | date: 'mediumDate' }}</span> } @else { <strong>No target date set</strong><span><a routerLink="/settings">Add one in settings</a></span> }</div>
          </div>
        </section>

        <section class="types-card card card-pad">
          <div class="section-head"><div><p class="eyebrow">Practice mix</p><h2>Lesson types completed</h2></div></div>
          @if (a.lesson_types.length) {
            <div class="types-list">
              @for (type of a.lesson_types; track type.type) {
                <div class="type-row"><span class="type-dot"></span><div><strong>{{ type.type | titlecase }}</strong><span>{{ type.minutes }} minutes</span></div><em>{{ type.completed }}</em></div>
              }
            </div>
          } @else {
            <p class="muted text-sm">Complete lessons to see your practice mix.</p>
          }
        </section>

        <section class="achievements-card card card-pad">
          <div class="section-head"><div><p class="eyebrow">Milestones</p><h2>Achievements</h2></div><span class="text-xs muted">{{ earnedCount() }} / {{ achievements().length }}</span></div>
          <div class="achievement-grid">
            @for (achievement of achievements(); track achievement.id) {
              <div class="achievement" [class.earned]="achievement.earned">
                <span class="achievement-icon"><app-icon [name]="achievement.icon" [size]="18" /></span>
                <div><strong>{{ achievement.title }}</strong><span>{{ achievement.description }}</span></div>
                @if (achievement.earned) { <span class="chip green">Earned</span> } @else { <span class="xp-required">+{{ achievement.xp_reward }} XP</span> }
              </div>
            }
          </div>
        </section>
      </div>

      <section class="exam-history card">
        <div class="section-head" style="padding: 20px 22px 0"><div><p class="eyebrow">Full record</p><h2>Examination history</h2></div><a routerLink="/exams">Take another <app-icon name="arrow-right" [size]="12" /></a></div>
        @if (attempts().length) {
          <div class="table-wrap" style="border:0;border-radius:0 0 12px 12px">
            <table class="table">
              <thead><tr><th>Examination</th><th>Type</th><th>Date</th><th>Score</th><th>Time</th><th>Result</th></tr></thead>
              <tbody>
                @for (attempt of attempts(); track attempt.id) {
                  <tr>
                    <td><strong>{{ attempt.exam_title }}</strong></td>
                    <td>{{ attempt.exam_type }}</td>
                    <td>{{ attempt.submitted_at | date: 'mediumDate' }}</td>
                    <td><strong class="score">{{ attempt.score ?? '—' }}</strong></td>
                    <td>{{ Math.round((attempt.time_spent_seconds || 0) / 60) }} min</td>
                    <td><span class="chip" [class.green]="(attempt.score || 0) >= 60" [class.gold]="(attempt.score || 0) < 60 && attempt.status === 'submitted'">{{ attempt.status === 'in_progress' ? 'In progress' : (attempt.score || 0) >= 60 ? 'Pass' : 'Review' }}</span></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="muted text-sm" style="padding: 10px 22px 22px">No examination attempts recorded yet.</p>
        }
      </section>
    }
  `,
  styles: [
    `
      .stat-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 15px; }
      .stat-card { padding: 17px; display: flex; align-items: center; gap: 11px; flex-wrap: wrap; }
      .stat-icon { width: 34px; height: 34px; border-radius: 8px; display: grid; place-items: center; flex: 0 0 auto; }
      .stat-icon.red { background: var(--red-soft); color: var(--red); }
      .stat-icon.green { background: var(--green-soft); color: var(--green); }
      .stat-icon.gold { background: var(--gold-soft); color: var(--gold); }
      .stat-icon.blue { background: var(--blue-soft); color: var(--blue); }
      .stat-value { font-size: 25px; }
      .stat-card small { margin-left: auto; font-size: 7px; color: var(--ink-muted); }
      .progress-grid { display: grid; grid-template-columns: 1.65fr 1fr; gap: 12px; }
      .chart-card { grid-column: span 1; }
      .chart-card .section-head h2 { font-size: 22px; margin: 3px 0 0; }
      .chart-card .section-head p:last-child { margin: 2px 0 0; }
      .line-chart { margin-top: 12px; }
      .line-chart svg { width: 100%; height: 180px; overflow: visible; }
      .chart-labels, .chart-values { display: flex; justify-content: space-between; padding: 0 15px; }
      .chart-labels { margin-top: 7px; font-size: 7px; color: var(--ink-muted); text-transform: uppercase; letter-spacing: .05em; }
      .chart-values { margin-top: 2px; font-size: 7px; color: var(--red); font-weight: 700; }
      .chart-legend { display: flex; justify-content: space-between; font-size: 7.5px; color: var(--ink-muted); border-top: 1px solid var(--line); padding-top: 9px; margin-top: 9px; }
      .chart-legend span { display: flex; align-items: center; gap: 4px; }
      .chart-legend i { width: 14px; height: 2px; background: var(--red); display: inline-block; }
      .retention-card .section-head h2, .skill-card .section-head h2, .types-card .section-head h2, .achievements-card .section-head h2 { font-size: 21px; margin: 3px 0 0; }
      .retention-main { display: flex; align-items: center; gap: 17px; margin: 15px 0 12px; }
      .retention-main p { font-size: 9px; color: var(--ink-muted); line-height: 1.6; margin: 0; }
      .retention-main p span { font-size: 7.5px; }
      .retention-rows { display: flex; flex-direction: column; margin-bottom: 12px; }
      .retention-rows div { display: flex; justify-content: space-between; font-size: 8px; color: var(--ink-muted); padding: 5px 0; border-bottom: 1px solid var(--line); }
      .retention-rows strong { color: var(--ink); }
      .retention-rows strong.red { color: var(--red); }
      .skill-row { margin-bottom: 10px; }
      .skill-row .row-between { font-size: 8.5px; margin-bottom: 4px; color: var(--ink-soft); }
      .skill-row .row-between strong { color: var(--ink); }
      .skill-row .bar { height: 5px; }
      .exam-date { display: flex; align-items: center; gap: 8px; background: var(--surface-2); border-radius: 7px; padding: 10px; margin-top: 13px; color: var(--red); }
      .exam-date strong { display: block; font-size: 8.5px; color: var(--ink); }
      .exam-date span { display: block; font-size: 7px; color: var(--ink-muted); margin-top: 1px; }
      .exam-date a { color: var(--red); }
      .types-list { display: flex; flex-direction: column; }
      .type-row { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--line); }
      .type-row:last-child { border-bottom: 0; }
      .type-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--red); opacity: .55; }
      .type-row div { flex: 1; }
      .type-row strong { display: block; font-size: 8.5px; text-transform: capitalize; }
      .type-row span { display: block; font-size: 7px; color: var(--ink-muted); }
      .type-row em { font-style: normal; font-family: var(--font-display); font-size: 17px; color: var(--ink-soft); }
      .achievement-grid { display: flex; flex-direction: column; gap: 5px; }
      .achievement { display: flex; align-items: center; gap: 8px; padding: 7px; border-radius: 7px; background: var(--surface-2); opacity: .5; }
      .achievement.earned { opacity: 1; background: var(--green-soft); }
      .achievement-icon { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: var(--surface); color: var(--gold); flex: 0 0 auto; }
      .achievement.earned .achievement-icon { color: var(--green); }
      .achievement div { flex: 1; }
      .achievement strong { display: block; font-size: 8.5px; }
      .achievement div span { display: block; font-size: 7px; color: var(--ink-muted); margin-top: 1px; }
      .achievement .chip { font-size: 6px; padding: 2px 5px; }
      .xp-required { font-size: 7px; color: var(--gold); }
      .exam-history { margin-top: 15px; padding-bottom: 0; overflow: hidden; }
      .exam-history h2 { font-size: 22px; margin: 3px 0 0; }
      .score { font-family: var(--font-display); font-size: 17px; color: var(--green); }
      @media (max-width: 1100px) { .progress-grid { grid-template-columns: 1fr 1fr; } .chart-card { grid-column: span 2; } }
      @media (max-width: 850px) { .stat-grid { grid-template-columns: 1fr 1fr; } }
      @media (max-width: 650px) { .progress-grid { grid-template-columns: 1fr; } .chart-card { grid-column: span 1; } .line-chart svg { height: 140px; } .stat-card small { display: none; } }
    `,
  ],
})
export class ProgressPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  readonly Math = Math;

  readonly analytics = signal<Analytics | null>(null);
  readonly dashboard = signal<DashboardData | null>(null);
  readonly achievements = signal<Achievement[]>([]);
  readonly attempts = signal<any[]>([]);
  readonly loading = signal(true);

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const [analytics, dashboard, achievements, attempts] = await Promise.all([
        firstValueFrom(this.api.get<Analytics>('/analytics')),
        firstValueFrom(this.api.get<DashboardData>('/dashboard')),
        firstValueFrom(this.api.get<Achievement[]>('/achievements')),
        firstValueFrom(this.api.get<any[]>('/attempts', { limit: 20 })),
      ]);
      this.analytics.set(analytics);
      this.dashboard.set(dashboard);
      this.achievements.set(achievements);
      this.attempts.set(attempts);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  points(): { x: number; y: number }[] {
    const weekly = this.analytics()?.weekly ?? [];
    const max = Math.max(...weekly.map((day) => day.minutes), 30);
    const width = 660;
    const height = 140;
    return weekly.map((day, index) => ({
      x: 20 + (weekly.length > 1 ? (index / (weekly.length - 1)) * width : 0),
      y: 160 - (day.minutes / max) * height,
    }));
  }

  linePoints(): string {
    return this.points().map((point) => `${point.x},${point.y}`).join(' ');
  }

  areaPath(): string {
    const points = this.points();
    if (!points.length) return '';
    return `M20,165 L${points.map((point) => `${point.x},${point.y}`).join(' L')} L${points[points.length - 1].x},165 Z`;
  }

  earnedCount(): number {
    return this.achievements().filter((achievement) => achievement.earned).length;
  }
}
