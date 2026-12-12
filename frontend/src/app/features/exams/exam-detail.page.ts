import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Exam } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-exam-detail',
  standalone: true,
  imports: [RouterLink, DatePipe, IconComponent],
  template: `
    @if (loading()) {
      <div class="stack"><div class="skeleton" style="height: 300px"></div><div class="skeleton" style="height: 300px"></div></div>
    } @else if (error()) {
      <div class="card card-pad"><h2>Examination unavailable</h2><p class="muted">{{ error() }}</p><a class="btn btn-ghost" routerLink="/exams">Back to exam lab</a></div>
    } @else if (exam(); as e) {
      <nav class="crumbs"><a routerLink="/exams">Exam lab</a><app-icon name="chevron-right" [size]="12" /><span>{{ e.exam_type }}</span><app-icon name="chevron-right" [size]="12" /><span>{{ e.title }}</span></nav>

      <header class="brief-hero">
        <div class="brief-main">
          <div class="row wrap"><span class="exam-type">{{ e.exam_type }}</span><span class="chip" style="background:rgba(255,255,255,.09);color:#d7c7b3;border-color:rgba(255,255,255,.11)">{{ e.framework }}</span><span class="chip" style="background:rgba(255,255,255,.06);color:#b0a292;border-color:rgba(255,255,255,.08)">HSK {{ e.level }}</span></div>
          <h1>{{ e.title }}</h1>
          <p>{{ e.description }}</p>
          <div class="brief-facts">
            <span><app-icon name="clock" [size]="14" /> {{ e.duration_minutes }} minutes</span>
            <span><app-icon name="clipboard" [size]="14" /> {{ e.questions.length }} questions</span>
            <span><app-icon name="target" [size]="14" /> {{ e.total_points }} points</span>
            <span><app-icon name="check" [size]="14" /> Pass {{ e.pass_score }}</span>
          </div>
        </div>
        <div class="brief-start">
          <div class="start-seal hanzi">试</div>
          <button class="btn btn-cream btn-lg" type="button" (click)="start()" [disabled]="starting()">
            @if (starting()) { <span class="spinner"></span> Preparing… } @else { {{ auth.isAuthenticated() ? 'Begin examination' : 'Take guest examination' }} <app-icon name="arrow-right" [size]="15" /> }
          </button>
          <span>{{ auth.isAuthenticated() ? 'Timer begins immediately · Auto-save enabled' : 'Guest attempt · sign in to save the result' }}</span>
        </div>
      </header>

      <div class="brief-layout">
        <main class="brief-content">
          <section class="brief-card">
            <p class="eyebrow">Examination structure</p>
            <h2>Sections and weighting</h2>
            <div class="section-table">
              @for (section of e.sections; track section.name; let i = $index) {
                <div class="section-row">
                  <span class="section-num">{{ String(i + 1).padStart(2, '0') }}</span>
                  <div class="section-info"><strong>{{ section.name }}</strong><span>{{ section.question_count }} question{{ section.question_count === 1 ? '' : 's' }}</span></div>
                  <div class="section-bar"><span [style.width.%]="section.points / e.total_points * 100"></span></div>
                  <strong>{{ section.points }} pts</strong>
                </div>
              }
            </div>
            <p class="note-text">Section scores and overall performance are calculated after submission. Every question includes an explanation for review. This is a demonstration paper, not an official certification examination.</p>
          </section>

          <section class="brief-card">
            <p class="eyebrow">Before you begin</p>
            <h2>Simulator rules</h2>
            <div class="rules">
              <div><span><app-icon name="clock" [size]="15" /></span><div><strong>The countdown is real.</strong><p>Your remaining time is calculated by the server. The examination auto-submits when time expires.</p></div></div>
              <div><span><app-icon name="check" [size]="15" /></span><div><strong>Answers auto-save.</strong><p>Every selection and text response is persisted. A temporary connection loss does not erase your work.</p></div></div>
              <div><span><app-icon name="flag" [size]="15" /></span><div><strong>Flag what you want to revisit.</strong><p>Use the question palette to navigate between unanswered and flagged items.</p></div></div>
              <div><span><app-icon name="volume" [size]="15" /></span><div><strong>Audio is demo audio.</strong><p>Listening prompts use browser Mandarin speech. A production deployment should use licensed native recordings.</p></div></div>
            </div>
          </section>

          @if (attempts().length) {
            <section class="brief-card">
              <div class="row-between"><div><p class="eyebrow">Your record</p><h2>Previous attempts</h2></div><a routerLink="/progress" class="text-link">Full analytics <app-icon name="arrow-right" [size]="11" /></a></div>
              @for (attempt of attempts(); track attempt.id) {
                <div class="attempt-row">
                  <div><strong>{{ attempt.submitted_at ? (attempt.submitted_at | date: 'mediumDate') : 'In progress' }}</strong><span>{{ Math.round((attempt.time_spent_seconds || 0) / 60) }} minutes</span></div>
                  <span class="attempt-score" [class.pass]="(attempt.score || 0) >= e.pass_score">{{ attempt.score ?? '—' }}</span>
                  <span class="chip" [class.green]="(attempt.score || 0) >= e.pass_score" [class.gold]="attempt.status === 'in_progress'">{{ attempt.status === 'in_progress' ? 'Resume available' : ((attempt.score || 0) >= e.pass_score ? 'Pass' : 'Review') }}</span>
                  <a class="review-link" [routerLink]="['/exams', e.slug, 'take', attempt.id]">{{ attempt.status === 'submitted' ? 'Review' : 'Resume' }} <app-icon name="arrow-right" [size]="10" /></a>
                </div>
              }
            </section>
          }
        </main>

        <aside class="brief-side">
          <div class="side-card">
            <p class="eyebrow">At a glance</p>
            <div class="fact"><span>Framework</span><strong>{{ e.framework }}</strong></div>
            <div class="fact"><span>Type</span><strong>{{ e.exam_type }}</strong></div>
            <div class="fact"><span>Duration</span><strong>{{ e.duration_minutes }} minutes</strong></div>
            <div class="fact"><span>Questions</span><strong>{{ e.questions.length }}</strong></div>
            <div class="fact"><span>Pass score</span><strong>{{ e.pass_score }} / {{ e.total_points }}</strong></div>
          </div>
          <div class="side-card warm">
            <p class="eyebrow">Exam readiness</p>
            <h3>Take the diagnostic first?</h3>
            <p>If this is your first mock, choose a lower-level paper and use the explanations as a diagnostic before attempting this one.</p>
            <a class="btn btn-primary btn-sm" routerLink="/exams">Choose another paper</a>
          </div>
          <div class="side-card">
            <p class="eyebrow">Candidates also use</p>
            <a class="side-link" routerLink="/listening"><span><app-icon name="headphones" [size]="14" /></span><div><strong>Listening lab</strong><small>Section-specific practice</small></div><app-icon name="chevron-right" [size]="11" /></a>
            <a class="side-link" routerLink="/writing"><span><app-icon name="pen" [size]="14" /></span><div><strong>Writing academy</strong><small>Exam templates & feedback</small></div><app-icon name="chevron-right" [size]="11" /></a>
            <a class="side-link" routerLink="/tutor"><span><app-icon name="sparkles" [size]="14" /></span><div><strong>AI tutor</strong><small>Review a weak grammar point</small></div><app-icon name="chevron-right" [size]="11" /></a>
          </div>
        </aside>
      </div>
    }
  `,
  styles: [
    `
      .crumbs { display: flex; gap: 6px; align-items: center; margin-bottom: 17px; font-size: 9px; color: var(--ink-muted); }
      .crumbs a { color: var(--ink-muted); text-decoration: none; }
      .crumbs a:hover { color: var(--red); }
      .brief-hero { display: flex; justify-content: space-between; gap: 30px; background: #1c1916; color: #f3e8d9; border-radius: 16px; padding: 29px; margin-bottom: 20px; align-items: center; }
      .exam-type { font-size: 8px; letter-spacing: .13em; font-weight: 800; color: #d99972; }
      .brief-main h1 { color: #fff6e9; font-size: clamp(30px, 4vw, 46px); font-weight: 500; letter-spacing: -.04em; margin: 10px 0 8px; }
      .brief-main > p { color: #a99b89; font-size: 10.5px; line-height: 1.7; max-width: 640px; margin: 0; }
      .brief-facts { display: flex; gap: 16px; flex-wrap: wrap; margin-top: 16px; font-size: 8px; color: #bcae9c; }
      .brief-facts span { display: flex; align-items: center; gap: 4px; }
      .brief-start { display: flex; flex-direction: column; align-items: center; gap: 8px; flex: 0 0 auto; }
      .start-seal { width: 48px; height: 48px; display: grid; place-items: center; border: 1px solid rgba(255,255,255,.2); border-radius: 9px; color: #d99873; font-size: 26px; }
      .btn-cream { background: #f5ecdf; color: #712723; }
      .brief-start > span { font-size: 7px; color: #8f8271; }
      .brief-layout { display: grid; grid-template-columns: minmax(0, 1fr) 275px; gap: 16px; align-items: start; }
      .brief-content { display: flex; flex-direction: column; gap: 12px; }
      .brief-card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 22px; }
      .brief-card h2 { font-size: 24px; font-weight: 500; letter-spacing: -.02em; margin: 4px 0 12px; }
      .section-table { display: flex; flex-direction: column; }
      .section-row { display: flex; align-items: center; gap: 11px; padding: 10px 0; border-bottom: 1px solid var(--line); }
      .section-row:last-child { border-bottom: 0; }
      .section-num { font-family: var(--font-display); font-size: 16px; color: var(--red); opacity: .5; width: 23px; }
      .section-info { width: 150px; }
      .section-info strong { display: block; font-size: 9.5px; text-transform: capitalize; }
      .section-info span { display: block; font-size: 7.5px; color: var(--ink-muted); }
      .section-bar { flex: 1; height: 5px; background: var(--surface-2); border-radius: 99px; overflow: hidden; }
      .section-bar span { display: block; height: 100%; background: var(--red); border-radius: inherit; }
      .section-row > strong { font-size: 9px; color: var(--ink-muted); width: 40px; text-align: right; }
      .note-text { margin: 11px 0 0; font-size: 8px; color: var(--ink-muted); line-height: 1.55; }
      .rules { display: grid; grid-template-columns: 1fr 1fr; gap: 13px; }
      .rules > div { display: flex; gap: 8px; align-items: flex-start; }
      .rules > div > span { width: 28px; height: 28px; border-radius: 7px; background: var(--red-soft); color: var(--red); display: grid; place-items: center; flex: 0 0 auto; }
      .rules strong { display: block; font-size: 9px; }
      .rules p { margin: 2px 0 0; font-size: 8px; color: var(--ink-muted); line-height: 1.55; }
      .text-link { color: var(--red); font-size: 8px; font-weight: 700; text-decoration: none; display: flex; align-items: center; gap: 3px; }
      .attempt-row { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--line); }
      .attempt-row:last-child { border-bottom: 0; }
      .attempt-row > div { flex: 1; }
      .attempt-row div strong { display: block; font-size: 9px; }
      .attempt-row div span { display: block; font-size: 7px; color: var(--ink-muted); margin-top: 1px; }
      .attempt-score { font-family: var(--font-display); font-size: 19px; color: var(--gold); }
      .attempt-score.pass { color: var(--green); }
      .attempt-row .chip { font-size: 6.5px; padding: 2px 5px; }
      .review-link { font-size: 8px; color: var(--red); text-decoration: none; display: flex; align-items: center; gap: 2px; font-weight: 700; }
      .brief-side { display: flex; flex-direction: column; gap: 11px; position: sticky; top: calc(var(--header) + 16px); }
      .side-card { background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 16px; }
      .fact { display: flex; justify-content: space-between; padding: 6px 0; font-size: 8px; border-bottom: 1px solid var(--line); }
      .fact:last-child { border-bottom: 0; }
      .fact span { color: var(--ink-muted); }
      .fact strong { font-weight: 600; }
      .side-card.warm { background: linear-gradient(145deg, var(--red-soft), var(--surface)); }
      .side-card.warm h3 { margin: 4px 0 6px; font-size: 17px; font-weight: 500; }
      .side-card.warm p:not(.eyebrow) { font-size: 8.5px; line-height: 1.55; color: var(--ink-muted); }
      .side-link { display: flex; align-items: center; gap: 7px; padding: 7px 0; border-bottom: 1px solid var(--line); text-decoration: none; color: var(--ink); }
      .side-link:last-child { border-bottom: 0; padding-bottom: 0; }
      .side-link > span { width: 25px; height: 25px; border-radius: 5px; background: var(--surface-2); color: var(--red); display: grid; place-items: center; }
      .side-link div { flex: 1; }
      .side-link strong { display: block; font-size: 8.5px; }
      .side-link small { display: block; font-size: 7px; color: var(--ink-muted); }
      .side-link > app-icon { color: var(--ink-muted); }
      @media (max-width: 1000px) { .brief-layout { grid-template-columns: 1fr; } .brief-side { position: static; display: grid; grid-template-columns: repeat(3, 1fr); } }
      @media (max-width: 750px) {
        .brief-hero { flex-direction: column; align-items: flex-start; }
        .brief-start { align-items: flex-start; }
        .brief-side { grid-template-columns: 1fr; }
        .rules { grid-template-columns: 1fr; }
        .brief-card { padding: 17px; }
      }
    `,
  ],
})
export class ExamDetailPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly exam = signal<Exam | null>(null);
  readonly attempts = signal<any[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly starting = signal(false);
  readonly Math = Math;
  readonly String = String;

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const slug = params.get('slug');
      if (slug) void this.load(slug);
    });
  }

  async load(slug: string): Promise<void> {
    this.loading.set(true);
    try {
      const exam = await firstValueFrom(this.api.get<Exam>(`/exams/${slug}`));
      this.exam.set(exam);
      if (this.auth.isAuthenticated()) {
        const attempts = await firstValueFrom(this.api.get<any[]>('/attempts', { limit: 50 }));
        this.attempts.set(attempts.filter((attempt) => attempt.exam_id === exam.id));
      } else {
        this.attempts.set([]);
      }
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async start(): Promise<void> {
    const exam = this.exam();
    if (!exam) return;
    if (!this.auth.isAuthenticated()) {
      await this.router.navigate(['/exams', exam.slug, 'take', 0]);
      return;
    }
    this.starting.set(true);
    try {
      const response = await firstValueFrom(this.api.post<any>(`/exams/${exam.id}/start`));
      this.toast.show(response.resumed ? 'Resuming your saved attempt.' : 'Timer started. Good luck.', 'info');
      await this.router.navigate(['/exams', exam.slug, 'take', response.attempt_id]);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.starting.set(false);
    }
  }
}
