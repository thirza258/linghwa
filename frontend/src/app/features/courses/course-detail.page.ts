import { TitleCasePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Course, LessonSummary } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { ProgressRingComponent } from '../../shared/progress-ring.component';

@Component({
  selector: 'app-course-detail',
  standalone: true,
  imports: [RouterLink, TitleCasePipe, IconComponent, ProgressRingComponent],
  template: `
    @if (loading()) {
      <div class="stack">
        <div class="skeleton" style="height: 230px"></div>
        <div class="skeleton" style="height: 400px"></div>
      </div>
    } @else if (error()) {
      <div class="card card-pad">
        <h2>Course unavailable</h2>
        <p class="muted">{{ error() }}</p>
        <a class="btn btn-ghost" routerLink="/courses">Back to courses</a>
      </div>
    } @else if (course(); as c) {
      <nav class="crumbs">
        <a routerLink="/courses">Courses</a><app-icon name="chevron-right" [size]="12" />
        @if (c.level) { <a [routerLink]="['/courses']" [queryParams]="{ level: c.level.level_number }">{{ c.level.name }}</a><app-icon name="chevron-right" [size]="12" /> }
        <span>{{ c.title }}</span>
      </nav>

      <header class="course-hero" [style.--accent]="c.accent">
        <div class="hero-glow"></div>
        <div class="hero-icon"><app-icon [name]="c.icon" [size]="30" /></div>
        <div class="hero-main">
          <div class="row wrap">
            @if (c.level) { <span class="chip" style="background:rgba(255,255,255,.12);color:#f3dcc5;border-color:rgba(255,255,255,.14)">{{ c.level.name }}</span> }
            <span class="chip" style="background:rgba(255,255,255,.08);color:#cbbda9;border-color:rgba(255,255,255,.1)">{{ c.course_type | titlecase }}</span>
            @if (c.enrolled) { <span class="chip green">Enrolled</span> }
          </div>
          <h1>{{ c.title }}</h1>
          <p>{{ c.description }}</p>
          <div class="hero-meta">
            <span><app-icon name="book-open" [size]="14" /> {{ c.lesson_count }} lessons</span>
            <span><app-icon name="clock" [size]="14" /> {{ c.duration_hours }} hours</span>
            <span><app-icon name="layers" [size]="14" /> {{ c.modules?.length ?? 0 }} modules</span>
            <span><app-icon name="languages" [size]="14" /> Simplified + Traditional</span>
          </div>
        </div>
        <div class="hero-progress">
          <app-progress-ring [percent]="c.progress_percent" [size]="102" [stroke]="7" color="#f1c99e" style="--ring-label:#fff6e8;--ring-label-muted:rgba(255,246,232,.58)" />
          <div class="hero-cta">
            @if (!auth.isAuthenticated()) {
              <a class="btn btn-cream" [routerLink]="['/lessons', nextLesson()?.id]">
                Start learning <app-icon name="arrow-right" [size]="14" />
              </a>
              <span>Guest mode · sign in to save progress</span>
            } @else if (c.enrolled) {
              <a class="btn btn-cream" [routerLink]="['/lessons', nextLesson()?.id]">
                {{ c.progress_percent > 0 ? 'Continue course' : 'Start course' }} <app-icon name="arrow-right" [size]="14" />
              </a>
              <span>{{ c.progress_percent }}% complete</span>
            } @else {
              <button class="btn btn-cream" type="button" (click)="enroll()" [disabled]="enrolling()">
                @if (enrolling()) { <span class="spinner"></span> } @else { <app-icon name="plus" [size]="14" /> }
                Enroll in course
              </button>
              <span>{{ c.progress_percent }}% complete</span>
            }
          </div>
        </div>
      </header>

      <div class="detail-layout">
        <main class="curriculum-panel">
          <div class="row-between section-bar">
            <div><p class="eyebrow">Course outline</p><h2>Modules & lessons</h2></div>
            <span class="text-xs muted">{{ completedCount() }} of {{ c.lesson_count }} complete</span>
          </div>
          <div class="module-list">
            @for (module of c.modules ?? []; track module.id; let mi = $index) {
              <section class="module-card">
                <button class="module-head" type="button" (click)="toggleModule(module.id)">
                  <span class="module-number">{{ String(mi + 1).padStart(2, '0') }}</span>
                  <div class="grow">
                    <div class="row wrap"><h3>{{ module.title }}</h3>@if (module.is_assessment) { <span class="chip gold">Assessment</span> }</div>
                    <p>{{ module.description }}</p>
                  </div>
                  <span class="module-count">{{ module.lessons.length }} lessons</span>
                  <app-icon name="chevron-down" [size]="16" [class.rotated]="isOpen(module.id)" />
                </button>
                @if (isOpen(module.id)) {
                  <div class="lesson-list">
                    @for (lesson of module.lessons; track lesson.id) {
                      <a class="lesson-row" [routerLink]="['/lessons', lesson.id]">
                        <span class="lesson-status" [class.done]="lesson.status === 'completed'" [class.progress]="lesson.status === 'in_progress'">
                          @if (lesson.status === 'completed') { <app-icon name="check" [size]="13" /> } @else { <app-icon [name]="lessonIcon(lesson.lesson_type)" [size]="14" /> }
                        </span>
                        <div class="lesson-info">
                          <strong>{{ lesson.title }}</strong>
                          <span class="lesson-sub">{{ lesson.title_zh }} · {{ lesson.lesson_type }} · {{ lesson.duration_minutes }} min</span>
                        </div>
                        <span class="lesson-xp">+{{ lesson.xp_reward }} XP</span>
                        @if (lesson.status === 'in_progress') {
                          <span class="chip blue">In progress</span>
                        } @else if (lesson.status === 'completed') {
                          <span class="chip green">Done</span>
                        }
                        <app-icon name="chevron-right" [size]="14" class="row-chevron" />
                      </a>
                    }
                  </div>
                }
              </section>
            }
          </div>
        </main>

        <aside class="detail-side">
          <div class="side-card">
            <p class="eyebrow">You will learn to</p>
            <ul class="outcomes">
              <li><app-icon name="check" [size]="13" /><span>Handle the core communicative situations of this level.</span></li>
              <li><app-icon name="check" [size]="13" /><span>Recognise and produce the target vocabulary in context.</span></li>
              <li><app-icon name="check" [size]="13" /><span>Apply the featured grammar patterns with accurate word order.</span></li>
              <li><app-icon name="check" [size]="13" /><span>Track listening, speaking, reading, and writing progress.</span></li>
            </ul>
          </div>
          <div class="side-card">
            <p class="eyebrow">Includes</p>
            <div class="include-row"><app-icon name="volume" [size]="14" /><span>Pronunciation & audio practice</span></div>
            <div class="include-row"><app-icon name="layers" [size]="14" /><span>Spaced-repetition vocabulary</span></div>
            <div class="include-row"><app-icon name="type" [size]="14" /><span>Grammar references</span></div>
            <div class="include-row"><app-icon name="mic" [size]="14" /><span>Speaking and shadowing</span></div>
            <div class="include-row"><app-icon name="clipboard" [size]="14" /><span>Checkpoint assessment</span></div>
            <div class="include-row"><app-icon name="sparkles" [size]="14" /><span>AI tutor check-ins</span></div>
          </div>
          <div class="side-card warm">
            <p class="eyebrow">Prepare for the next step</p>
            <h3>Test the skill, not the streak.</h3>
            <p>After this course, sit a timed section drill or a full mock in the Exam Lab.</p>
            <a class="btn btn-primary btn-sm" routerLink="/exams">Open exam lab <app-icon name="arrow-right" [size]="12" /></a>
          </div>
        </aside>
      </div>
    }
  `,
  styles: [
    `
      .crumbs { display: flex; align-items: center; gap: 6px; margin-bottom: 18px; font-size: 9.5px; color: var(--ink-muted); }
      .crumbs a { color: var(--ink-muted); text-decoration: none; }
      .crumbs a:hover { color: var(--red); }
      .crumbs span { color: var(--ink); font-weight: 600; }
      .course-hero {
        display: flex; align-items: center; gap: 23px; padding: 30px; border-radius: var(--radius-lg);
        background: #23201b; color: #f4eadb; position: relative; overflow: hidden; margin-bottom: 27px;
      }
      .hero-glow { position: absolute; width: 500px; height: 500px; right: 5%; top: -280px; background: radial-gradient(circle, color-mix(in srgb, var(--accent) 60%, transparent), transparent 65%); opacity: .55; }
      .hero-icon { width: 66px; height: 66px; border-radius: 15px; display: grid; place-items: center; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.12); color: #e7c8a2; flex: 0 0 auto; }
      .hero-main { flex: 1; min-width: 0; position: relative; z-index: 1; }
      .hero-main h1 { font-size: clamp(30px, 4vw, 44px); color: #fff7ea; font-weight: 500; letter-spacing: -.035em; margin: 12px 0 8px; }
      .hero-main > p { font-size: 11.5px; line-height: 1.7; color: #b0a393; max-width: 610px; margin: 0; }
      .hero-meta { display: flex; gap: 16px; flex-wrap: wrap; margin-top: 17px; font-size: 9px; color: #a99b89; }
      .hero-meta span { display: flex; align-items: center; gap: 5px; }
      .hero-progress { display: flex; flex-direction: column; align-items: center; gap: 13px; position: relative; z-index: 1; flex: 0 0 auto; }
      .hero-cta { display: flex; flex-direction: column; align-items: center; gap: 5px; }
      .hero-cta > span { font-size: 8px; color: #8f8272; }
      .btn-cream { background: #f6eddf; color: #712723; }
      .detail-layout { display: grid; grid-template-columns: minmax(0, 1fr) 286px; gap: 24px; align-items: start; }
      .curriculum-panel { min-width: 0; }
      .section-bar { margin-bottom: 14px; }
      .section-bar h2 { margin: 4px 0 0; font-size: 25px; font-weight: 500; letter-spacing: -.025em; }
      .module-list { display: flex; flex-direction: column; gap: 10px; }
      .module-card { border: 1px solid var(--line); border-radius: 12px; background: var(--surface); overflow: hidden; }
      .module-head { width: 100%; display: flex; align-items: center; gap: 13px; padding: 17px 18px; border: 0; background: none; text-align: left; cursor: pointer; }
      .module-head:hover { background: var(--surface-2); }
      .module-number { font-family: var(--font-display); font-size: 22px; color: var(--ink-muted); opacity: .65; width: 29px; flex: 0 0 auto; }
      .module-head h3 { margin: 0; font-size: 17px; font-weight: 500; }
      .module-head p { margin: 3px 0 0; font-size: 9px; color: var(--ink-muted); }
      .module-head .chip { font-size: 7px; padding: 2px 6px; }
      .module-count { font-size: 8px; color: var(--ink-muted); white-space: nowrap; }
      .module-head app-icon { color: var(--ink-muted); transition: transform .2s; }
      .module-head app-icon.rotated { transform: rotate(180deg); }
      .lesson-list { border-top: 1px solid var(--line); }
      .lesson-row { display: flex; align-items: center; gap: 11px; padding: 11px 18px; border-bottom: 1px solid var(--line); text-decoration: none; color: var(--ink); transition: background .14s; }
      .lesson-row:last-child { border-bottom: 0; }
      .lesson-row:hover { background: var(--surface-2); }
      .lesson-status { width: 27px; height: 27px; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--ink-muted); flex: 0 0 auto; }
      .lesson-status.done { background: var(--green-soft); color: var(--green); }
      .lesson-status.progress { background: var(--red-soft); color: var(--red); }
      .lesson-info { min-width: 0; flex: 1; }
      .lesson-info strong { display: block; font-size: 10.5px; font-weight: 600; }
      .lesson-sub { display: block; font-size: 8px; color: var(--ink-muted); margin-top: 2px; text-transform: capitalize; }
      .lesson-xp { font-size: 8px; color: var(--gold); font-weight: 700; }
      .lesson-row .chip { font-size: 6.5px; padding: 2px 5px; }
      .row-chevron { color: var(--ink-muted); opacity: .5; }
      .detail-side { display: flex; flex-direction: column; gap: 12px; position: sticky; top: calc(var(--header) + 16px); }
      .side-card { padding: 18px; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; }
      .side-card h3 { font-size: 18px; font-weight: 500; margin: 5px 0 7px; }
      .side-card > p:not(.eyebrow) { font-size: 9.5px; line-height: 1.6; color: var(--ink-muted); }
      .outcomes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
      .outcomes li { display: flex; gap: 7px; font-size: 9.5px; line-height: 1.55; color: var(--ink-soft); }
      .outcomes app-icon { color: var(--green); margin-top: 1px; flex: 0 0 auto; }
      .include-row { display: flex; align-items: center; gap: 8px; padding: 6px 0; font-size: 9.5px; color: var(--ink-soft); border-bottom: 1px solid var(--line); }
      .include-row:last-child { border-bottom: 0; }
      .include-row app-icon { color: var(--red); }
      .side-card.warm { background: linear-gradient(150deg, var(--red-soft), var(--surface)); }
      .side-card.warm h3 { color: var(--red-deep); }
      @media (max-width: 1000px) {
        .detail-layout { grid-template-columns: 1fr; }
        .detail-side { position: static; display: grid; grid-template-columns: repeat(3, 1fr); }
      }
      @media (max-width: 760px) {
        .course-hero { flex-wrap: wrap; padding: 23px; }
        .hero-icon { width: 48px; height: 48px; }
        .hero-progress { width: 100%; flex-direction: row; align-items: center; justify-content: space-between; }
        .hero-cta { align-items: flex-start; }
        .detail-side { grid-template-columns: 1fr; }
        .lesson-xp { display: none; }
        .module-count { display: none; }
      }
    `,
  ],
})
export class CourseDetailPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly course = signal<Course | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly enrolling = signal(false);
  readonly openIds = signal<Set<number>>(new Set());
  readonly String = String;

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const slug = params.get('slug');
      if (slug) void this.load(slug);
    });
  }

  async load(slug: string): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const course = await firstValueFrom(this.api.get<Course>(`/courses/${slug}`));
      this.course.set(course);
      this.openIds.set(new Set((course.modules ?? []).map((module) => module.id)));
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  toggleModule(id: number): void {
    const next = new Set(this.openIds());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.openIds.set(next);
  }

  isOpen(id: number): boolean {
    return this.openIds().has(id);
  }

  lessonIcon(type: string): string {
    const icons: Record<string, string> = {
      mixed: 'book-open', vocabulary: 'layers', grammar: 'type', listening: 'headphones',
      reading: 'book', writing: 'pen', speaking: 'mic',
    };
    return icons[type] ?? 'book-open';
  }

  completedCount(): number {
    return (this.course()?.modules ?? []).reduce(
      (sum, module) => sum + module.lessons.filter((lesson) => lesson.status === 'completed').length,
      0
    );
  }

  nextLesson(): LessonSummary | undefined {
    const lessons = (this.course()?.modules ?? []).flatMap((module) => module.lessons);
    return lessons.find((lesson) => lesson.status !== 'completed') ?? lessons[0];
  }

  async enroll(): Promise<void> {
    const course = this.course();
    if (!course) return;
    this.enrolling.set(true);
    try {
      await firstValueFrom(this.api.post(`/courses/${course.id}/enroll`));
      this.toast.success('You are enrolled. The first lesson is ready.');
      await this.load(course.slug);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.enrolling.set(false);
    }
  }
}