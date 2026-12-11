import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { Course, Level } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EmptyStateComponent } from '../../shared/empty-state.component';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

@Component({
  selector: 'app-courses',
  standalone: true,
  imports: [RouterLink, FormsModule, IconComponent, PageHeaderComponent, EmptyStateComponent],
  template: `
    <app-page-header
      eyebrow="Curriculum library"
      title="Courses"
      subtitle="Core HSK tracks, exam preparation, and practical Mandarin for work, travel, culture, and media."
    >
      <a class="btn btn-ghost" routerLink="/paths"><app-icon name="map" [size]="14" /> Learning paths</a>
    </app-page-header>

    <div class="filter-bar card">
      <div class="type-tabs">
        @for (tab of types; track tab.value) {
          <button type="button" class="type-tab" [class.active]="type === tab.value" (click)="setType(tab.value)">
            {{ tab.label }}
          </button>
        }
      </div>
      <div class="filters">
        <select class="select compact" [(ngModel)]="level" (ngModelChange)="load()" aria-label="Filter by level">
          <option [ngValue]="null">All levels</option>
          <option [ngValue]="0">Foundations</option>
          @for (n of [1,2,3,4,5,6,7,8,9]; track n) { <option [ngValue]="n">HSK {{ n }}</option> }
        </select>
        <label class="search-field">
          <app-icon name="search" [size]="15" />
          <input [(ngModel)]="search" (ngModelChange)="debouncedLoad()" name="search" placeholder="Search courses…" />
        </label>
        @if (level !== null || search) {
          <button class="icon-btn" type="button" (click)="clearFilters()" aria-label="Clear filters"><app-icon name="x" [size]="15" /></button>
        }
      </div>
    </div>

    <div class="results-meta">
      <span>{{ courses().length }} course{{ courses().length === 1 ? '' : 's' }}</span>
      @if (level !== null) { <span class="chip plain">{{ level === 0 ? 'Foundations' : 'HSK ' + level }}</span> }
      @if (type !== 'all') { <span class="chip plain">{{ type }}</span> }
    </div>

    @if (loading()) {
      <div class="course-grid">
        @for (i of [1,2,3,4,5,6]; track i) { <div class="skeleton" style="height: 290px"></div> }
      </div>
    } @else if (!courses().length) {
      <app-empty-state icon="search" title="No courses match these filters" body="Try a different level or search term. All HSK levels and practical tracks are available to demo accounts.">
        <button class="btn btn-ghost btn-sm mt-3" type="button" (click)="clearFilters()">Clear filters</button>
      </app-empty-state>
    } @else {
      <div class="course-grid">
        @for (course of courses(); track course.id) {
          <a class="course-card hover-lift" [routerLink]="['/courses', course.slug]" [style.--accent]="course.accent">
            <div class="course-top">
              <span class="course-icon"><app-icon [name]="course.icon" [size]="22" /></span>
              <div class="course-badges">
                @if (course.level) { <span class="chip plain">{{ course.level.name }}</span> }
                <span class="chip" [class.red]="course.course_type === 'core'" [class.gold]="course.course_type === 'practical'">{{ course.course_type }}</span>
              </div>
            </div>
            <div class="course-body">
              <h2>{{ course.title }}</h2>
              <p class="course-sub">{{ course.subtitle }}</p>
              <p class="course-desc">{{ course.description }}</p>
              <div class="course-tags">
                @for (tag of course.tags.slice(0, 3); track tag) { <span class="tag">{{ tag }}</span> }
              </div>
            </div>
            <div class="course-foot">
              <div class="course-meta">
                <span><app-icon name="book-open" [size]="12" /> {{ course.lesson_count }} lessons</span>
                <span><app-icon name="clock" [size]="12" /> {{ course.duration_hours }}h</span>
              </div>
              @if (course.enrolled) {
                <div class="course-progress">
                  <div class="row-between"><span>{{ course.progress_percent }}% complete</span><span>{{ course.progress_percent >= 100 ? 'Review' : 'Continue' }} <app-icon name="arrow-right" [size]="11" /></span></div>
                  <div class="bar"><span [style.width.%]="course.progress_percent"></span></div>
                </div>
              } @else {
                <span class="start-link">View course <app-icon name="arrow-right" [size]="13" /></span>
              }
            </div>
          </a>
        }
      </div>
    }
  `,
  styles: [
    `
      .filter-bar { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 10px 13px; margin-bottom: 18px; flex-wrap: wrap; }
      .type-tabs { display: flex; gap: 3px; }
      .type-tab { border: 0; background: none; padding: 8px 13px; border-radius: 7px; font-size: 11px; font-weight: 700; color: var(--ink-muted); cursor: pointer; }
      .type-tab:hover { color: var(--ink); }
      .type-tab.active { background: var(--red-soft); color: var(--red); }
      .filters { display: flex; gap: 8px; align-items: center; }
      .select.compact { min-height: 36px; padding: 6px 31px 6px 10px; font-size: 10.5px; width: 125px; background-position: calc(100% - 14px) 15px, calc(100% - 9px) 15px; }
      .search-field { display: flex; align-items: center; gap: 7px; height: 36px; border: 1px solid var(--line-strong); border-radius: 8px; padding: 0 10px; background: var(--surface); color: var(--ink-muted); }
      .search-field input { border: 0; outline: 0; background: none; width: 170px; font-size: 10.5px; color: var(--ink); }
      .results-meta { display: flex; align-items: center; gap: 8px; margin-bottom: 11px; font-size: 10px; color: var(--ink-muted); }
      .course-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 15px; }
      .course-card { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: var(--radius); background: var(--surface); overflow: hidden; text-decoration: none; position: relative; }
      .course-card::before { content: ''; position: absolute; left: 0; top: 0; right: 0; height: 3px; background: var(--accent); opacity: .75; }
      .course-top { display: flex; align-items: flex-start; justify-content: space-between; padding: 20px 20px 0; }
      .course-icon { width: 44px; height: 44px; border-radius: 11px; display: grid; place-items: center; background: color-mix(in srgb, var(--accent) 11%, transparent); color: var(--accent); }
      .course-badges { display: flex; gap: 5px; flex-wrap: wrap; justify-content: flex-end; }
      .course-badges .chip { font-size: 7.5px; padding: 3px 7px; }
      .course-body { padding: 18px 20px 13px; flex: 1; }
      .course-body h2 { margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -.025em; }
      .course-sub { margin: 4px 0 10px; font-size: 10.5px; color: var(--accent); font-weight: 600; }
      .course-desc { font-size: 10.5px; line-height: 1.6; color: var(--ink-muted); margin: 0 0 12px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      .course-tags { display: flex; gap: 5px; flex-wrap: wrap; }
      .course-tags .tag { font-size: 8px; padding: 3px 7px; }
      .course-foot { padding: 13px 20px 16px; border-top: 1px solid var(--line); }
      .course-meta { display: flex; justify-content: space-between; font-size: 8.5px; color: var(--ink-muted); }
      .course-meta span { display: flex; align-items: center; gap: 4px; }
      .start-link { display: flex; justify-content: flex-end; align-items: center; gap: 4px; margin-top: 11px; color: var(--red); font-size: 9px; font-weight: 800; }
      .course-progress { margin-top: 11px; }
      .course-progress .row-between { font-size: 8.5px; color: var(--ink-muted); margin-bottom: 5px; }
      .course-progress .row-between span:last-child { color: var(--red); font-weight: 700; display: flex; align-items: center; gap: 2px; }
      .course-progress .bar { height: 5px; }
      @media (max-width: 1100px) { .course-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      @media (max-width: 720px) {
        .course-grid { grid-template-columns: 1fr; }
        .filter-bar { align-items: stretch; }
        .type-tabs { overflow-x: auto; }
        .filters { width: 100%; }
        .search-field { flex: 1; }
        .search-field input { width: 100%; }
      }
    `,
  ],
})
export class CoursesPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private searchTimer?: ReturnType<typeof setTimeout>;

  readonly courses = signal<Course[]>([]);
  readonly loading = signal(true);
  readonly types = [
    { label: 'All courses', value: 'all' },
    { label: 'Core HSK', value: 'core' },
    { label: 'Practical', value: 'practical' },
  ];
  type = 'all';
  level: number | null = null;
  search = '';

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const level = params.get('level');
      this.level = level !== null ? Number(level) : null;
      void this.load();
    });
  }

  setType(value: string): void {
    this.type = value;
    void this.load();
  }

  debouncedLoad(): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.load(), 280);
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const courses = await firstValueFrom(
        this.api.get<Course[]>('/courses', {
          course_type: this.type,
          level: this.level,
          search: this.search,
        })
      );
      this.courses.set(courses);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  clearFilters(): void {
    this.level = null;
    this.search = '';
    this.type = 'all';
    void this.load();
  }
}