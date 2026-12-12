import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { DashboardData } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { ProgressRingComponent } from '../../shared/progress-ring.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, IconComponent, ProgressRingComponent],
  template: `
    @if (!auth.isAuthenticated()) {
      <div class="dashboard guest-dashboard">
        <header class="dash-head">
          <div>
            <p class="eyebrow">Guest preview</p>
            <h1>Explore first. <span class="serif red">Save when ready.</span></h1>
            <p class="sub">Every academy, lesson, exercise, mock exam, and tutor conversation is open without an account. Sign in only when you want to keep progress.</p>
          </div>
          <div class="head-meta">
            <a class="btn btn-ghost" routerLink="/login">Sign in</a>
            <a class="btn btn-primary" routerLink="/register">Create an account <app-icon name="arrow-right" [size]="14" /></a>
          </div>
        </header>

        <section class="guest-banner">
          <div>
            <p class="eyebrow" style="color:#e5bd94">No sign-up wall</p>
            <h2>Learn now. Save later.</h2>
            <p>Try lessons and exercises, review vocabulary, take a full mock exam, or ask the AI tutor a question. Your work becomes persistent once you create an account.</p>
            <div class="row wrap">
              <a class="btn btn-cream" routerLink="/paths">Explore learning paths <app-icon name="arrow-right" [size]="14" /></a>
              <a class="btn btn-ghost-on-dark" routerLink="/exams">Take a guest mock</a>
            </div>
          </div>
          <div class="guest-banner-mark hanzi">学</div>
        </section>

        <section class="guest-grid">
          <a class="guest-card" routerLink="/courses">
            <span class="guest-icon red"><app-icon name="book-open" [size]="21" /></span>
            <div><p class="eyebrow">Curriculum</p><h3>Browse all courses</h3><p>Foundations through HSK 9, plus practical tracks for travel, business, media, and culture.</p></div>
            <span class="guest-link">Open courses <app-icon name="arrow-right" [size]="12" /></span>
          </a>
          <a class="guest-card" routerLink="/vocabulary">
            <span class="guest-icon gold"><app-icon name="repeat" [size]="21" /></span>
            <div><p class="eyebrow">Practice</p><h3>Review vocabulary</h3><p>Run a guest review session with Hanzi, Pinyin, meanings, and example sentences.</p></div>
            <span class="guest-link">Start reviewing <app-icon name="arrow-right" [size]="12" /></span>
          </a>
          <a class="guest-card" routerLink="/exams">
            <span class="guest-icon green"><app-icon name="clipboard" [size]="21" /></span>
            <div><p class="eyebrow">Exam lab</p><h3>Try a full mock</h3><p>Take a timed paper with instant grading and explanations. Sign in to save the result.</p></div>
            <span class="guest-link">Open exam lab <app-icon name="arrow-right" [size]="12" /></span>
          </a>
          <a class="guest-card" routerLink="/tutor">
            <span class="guest-icon blue"><app-icon name="sparkles" [size]="21" /></span>
            <div><p class="eyebrow">AI tutor</p><h3>Ask a question</h3><p>Practise Chinese, get grammar explanations, or try a role-play without saving a history.</p></div>
            <span class="guest-link">Meet the tutor <app-icon name="arrow-right" [size]="12" /></span>
          </a>
          <a class="guest-card" routerLink="/dictionary">
            <span class="guest-icon red"><app-icon name="search" [size]="21" /></span>
            <div><p class="eyebrow">Reference</p><h3>Search the dictionary</h3><p>Hanzi, Pinyin, English, and Indonesian lookup with examples and HSK context.</p></div>
            <span class="guest-link">Open dictionary <app-icon name="arrow-right" [size]="12" /></span>
          </a>
          <a class="guest-card" routerLink="/characters">
            <span class="guest-icon green"><app-icon name="languages" [size]="21" /></span>
            <div><p class="eyebrow">Writing</p><h3>Practise characters</h3><p>Watch stroke order, break down radicals, and try the handwriting quiz.</p></div>
            <span class="guest-link">Open characters <app-icon name="arrow-right" [size]="12" /></span>
          </a>
        </section>

        <div class="guest-note">
          <app-icon name="shield" [size]="16" />
          <p><strong>Only saving needs an account.</strong> Progress, review schedules, exam attempts, writings, recordings, and AI conversation history are stored when you sign in.</p>
        </div>
      </div>
    } @else {
    <div class="dashboard">
      <header class="dash-head">
        <div>
          <p class="eyebrow">{{ today }}</p>
          <h1>{{ greeting }}, <span class="serif red">{{ auth.firstName() }}.</span></h1>
          <p class="sub">A little Mandarin today compounds into a lot of Mandarin next year.</p>
        </div>
        @if (data(); as d) {
          <div class="head-meta">
            <div class="level-pill">
              <span class="hanzi">{{ d.user.profile?.current_level === 0 ? '始' : '学' }}</span>
              <div><small>Current level</small><strong>{{ d.level_name }}</strong></div>
            </div>
            <a class="btn btn-primary" routerLink="/paths">Set next milestone <app-icon name="arrow-right" [size]="14" /></a>
          </div>
        }
      </header>

      @if (loading()) {
        <div class="dash-grid">
          <div class="skeleton" style="height: 270px"></div>
          <div class="skeleton" style="height: 270px"></div>
          <div class="skeleton" style="height: 160px"></div>
          <div class="skeleton" style="height: 160px"></div>
        </div>
      } @else if (error()) {
        <div class="card card-pad error-state">
          <app-icon name="alert" [size]="20" />
          <div><strong>We could not load your dashboard.</strong><p>{{ error() }}</p></div>
          <button class="btn btn-ghost btn-sm" (click)="load()">Retry</button>
        </div>
      } @else if (data(); as d) {
        <div class="dash-grid">
          <section class="continue-card">
            <div class="continue-glow"></div>
            <div class="continue-watermark hanzi">学</div>
            <div class="continue-content">
              <p class="eyebrow" style="color:#e5bd94">Continue learning</p>
              @if (d.continue_learning; as c) {
                <h2>{{ c.lesson_title }}</h2>
                <p class="continue-course">{{ c.course_title }}<span>·</span>{{ c.lesson_duration }} min<span>·</span>{{ c.lesson_progress }}% complete</p>
                <div class="bar continue-bar"><span [style.width.%]="c.lesson_progress || 3"></span></div>
                <div class="continue-actions">
                  <a class="btn btn-cream" [routerLink]="['/lessons', c.lesson_id]">
                    {{ c.lesson_progress > 0 ? 'Resume lesson' : 'Start lesson' }} <app-icon name="arrow-right" [size]="14" />
                  </a>
                  <a class="continue-link" [routerLink]="['/courses', c.course_slug]">View course outline</a>
                </div>
              } @else {
                <h2>Your first lesson is waiting.</h2>
                <p class="continue-course">Start with Foundations and build the sound system first.</p>
                <a class="btn btn-cream" routerLink="/paths">Choose a learning path <app-icon name="arrow-right" [size]="14" /></a>
              }
            </div>
            <div class="continue-seal">
              <span class="chip" style="background:rgba(255,255,255,.1);color:#f5e8d5;border-color:rgba(255,255,255,.15)">{{ d.level_name }}</span>
              <div class="mini-streak"><app-icon name="flame" [size]="16" /><strong>{{ d.stats.streak }}</strong><span>days</span></div>
            </div>
          </section>

          <section class="goal-card card">
            <div class="row-between">
              <div><p class="eyebrow">Today's practice</p><h3>{{ d.daily_goal.percent >= 100 ? 'Goal complete' : 'Keep the rhythm' }}</h3></div>
              <app-progress-ring [percent]="d.daily_goal.percent" [size]="78" [stroke]="6" />
            </div>
            <p class="goal-line"><strong>{{ d.daily_goal.minutes_today }} min</strong> of {{ d.daily_goal.target_minutes }} min</p>
            <div class="goal-actions">
              <a class="goal-action" routerLink="/vocabulary">
                <span><app-icon name="layers" [size]="17" /></span>
                <div><strong>{{ d.due_reviews }} cards due</strong><small>Adaptive review</small></div>
                <app-icon name="chevron-right" [size]="14" />
              </a>
              <a class="goal-action" routerLink="/tutor">
                <span><app-icon name="sparkles" [size]="17" /></span>
                <div><strong>5-minute tutor</strong><small>Speak or write</small></div>
                <app-icon name="chevron-right" [size]="14" />
              </a>
            </div>
          </section>

          <section class="stats-row">
            <div class="stat-card">
              <span class="stat-icon red"><app-icon name="flame" [size]="18" /></span>
              <div><strong class="stat-value">{{ d.stats.streak }}</strong><span class="stat-label">day streak</span></div>
              <span class="stat-note">Best kept daily</span>
            </div>
            <div class="stat-card">
              <span class="stat-icon gold"><app-icon name="zap" [size]="18" /></span>
              <div><strong class="stat-value">{{ d.stats.xp }}</strong><span class="stat-label">total XP</span></div>
              <span class="stat-note">Rank #{{ d.stats.leaderboard_rank }}</span>
            </div>
            <div class="stat-card">
              <span class="stat-icon green"><app-icon name="book-open" [size]="18" /></span>
              <div><strong class="stat-value">{{ d.stats.lessons_completed }}</strong><span class="stat-label">lessons done</span></div>
              <span class="stat-note">Keep sequencing</span>
            </div>
            <div class="stat-card">
              <span class="stat-icon blue"><app-icon name="layers" [size]="18" /></span>
              <div><strong class="stat-value">{{ d.stats.vocabulary_mastered }}</strong><span class="stat-label">words mastered</span></div>
              <span class="stat-note">{{ d.stats.vocabulary_tracked }} tracked</span>
            </div>
          </section>

          <section class="weekly-card card card-pad">
            <div class="section-head">
              <div><h2>This week</h2><p>{{ weeklyTotal() }} minutes across {{ d.weekly.length }} days</p></div>
              <a routerLink="/progress">Full analytics <app-icon name="arrow-right" [size]="12" /></a>
            </div>
            <div class="week-chart">
              @for (day of d.weekly; track day.date) {
                <div class="day-col">
                  <span class="minutes">{{ day.minutes > 0 ? day.minutes : '' }}</span>
                  <div class="day-track">
                    <span [style.height.%]="day.minutes > 0 ? barHeight(day.minutes) : 0" [class.today]="day.date === todayIso"></span>
                  </div>
                  <span class="day-label" [class.today]="day.date === todayIso">{{ day.label }}</span>
                </div>
              }
            </div>
            <div class="week-footer">
              <span><span class="legend-dot red"></span> Study minutes</span>
              <span><span class="legend-dot gold"></span> {{ d.daily_goal.percent }}% daily goal</span>
            </div>
          </section>

          <section class="readiness-card card card-pad">
            <div class="row-between">
              <div><p class="eyebrow">Exam readiness</p><h3>{{ (d.user.profile?.target_level ?? 1) === 0 ? 'Foundations' : 'HSK ' + (d.user.profile?.target_level ?? 1) }} readiness</h3></div>
              <app-progress-ring [percent]="d.stats.exam_readiness" [size]="68" [stroke]="5" color="var(--green)" />
            </div>
            <p class="readiness-copy">
              @if (d.days_to_exam !== null) {
                {{ d.days_to_exam }} days until your target date. {{ d.stats.exams_taken }} mock exam{{ d.stats.exams_taken === 1 ? '' : 's' }} completed.
              } @else {
                Set an exam date and take a diagnostic to make this forecast useful.
              }
            </p>
            <div class="readiness-bars">
              <div><span>Mock average</span><strong>{{ d.stats.average_exam_score }}%</strong></div>
              <div class="bar"><span [style.width.%]="d.stats.average_exam_score"></span></div>
              <div><span>Vocabulary confidence</span><strong>{{ d.stats.vocabulary_tracked }} words</strong></div>
              <div class="bar green"><span [style.width.%]="d.stats.vocabulary_tracked / 2"></span></div>
            </div>
            <a class="btn btn-ghost btn-sm" routerLink="/exams">Open exam lab <app-icon name="arrow-right" [size]="13" /></a>
          </section>

          <section class="challenge-card">
            <div class="challenge-glow"></div>
            <div class="row-between">
              <span class="chip" style="background:rgba(255,255,255,.1);color:#efd3a9;border-color:rgba(255,255,255,.13)">Daily challenge</span>
              <span class="challenge-xp">+{{ d.challenge.xp_reward }} XP</span>
            </div>
            <h3>{{ d.challenge.title }}</h3>
            <p>{{ d.challenge.description }}</p>
            @if (d.challenge.focus_word; as word) {
              <div class="focus-word">
                <span class="hanzi">{{ word.simplified }}</span>
                <div><strong>{{ word.pinyin }}</strong><span>{{ word.meaning }}</span></div>
              </div>
              <p class="focus-example hanzi">{{ word.example }}</p>
            }
            <a class="btn btn-cream btn-sm" routerLink="/vocabulary">Start the sprint <app-icon name="arrow-right" [size]="13" /></a>
          </section>

          <section class="achievements-card card card-pad">
            <div class="section-head">
              <div><h2>Recent honours</h2><p>Milestones earned through deliberate practice.</p></div>
              <a routerLink="/progress">All achievements</a>
            </div>
            @if (d.recent_achievements.length) {
              <div class="honours">
                @for (item of d.recent_achievements; track item.id) {
                  <div class="honour">
                    <span class="honour-icon"><app-icon [name]="item.icon" [size]="18" /></span>
                    <div><strong>{{ item.title }}</strong><span>{{ item.description }}</span></div>
                    <span class="xp-small">+{{ item.xp_reward }} XP</span>
                  </div>
                }
              </div>
            } @else {
              <p class="muted text-sm">Complete your first lesson to earn the First Step award.</p>
            }
          </section>

          <section class="announcements card card-pad">
            <div class="section-head"><div><h2>Academy notes</h2></div></div>
            @for (note of d.announcements; track note.id) {
              <div class="note">
                <span class="note-dot"></span>
                <div><strong>{{ note.title }}</strong><p>{{ note.body }}</p></div>
              </div>
            }
          </section>
        </div>
      }
    </div>
    }
  `,
  styles: [
    `
      .dash-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 25px; margin-bottom: 30px; flex-wrap: wrap; }
      .guest-banner { display: flex; justify-content: space-between; gap: 25px; background: #24201b; color: #f3e8d8; border-radius: 16px; padding: 28px; margin-bottom: 17px; position: relative; overflow: hidden; }
      .guest-banner h2 { color: #fff6e9; font-size: clamp(28px, 3.5vw, 40px); font-weight: 500; letter-spacing: -.04em; margin: 4px 0 8px; }
      .guest-banner p:last-child { font-size: 10px; line-height: 1.65; color: #a99b89; max-width: 620px; margin: 0 0 16px; }
      .guest-banner .btn-cream { background: #f5ecdf; color: #712723; }
      .btn-ghost-on-dark { border-color: rgba(255,255,255,.18); color: #e3d5c3; background: transparent; }
      .guest-banner-mark { position: absolute; right: 25px; bottom: -36px; font-size: 160px; color: #fff; opacity: .04; }
      .guest-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 11px; }
      .guest-card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 18px; text-decoration: none; color: var(--ink); display: flex; flex-direction: column; gap: 13px; min-height: 210px; }
      .guest-card:hover { border-color: var(--red); transform: translateY(-2px); box-shadow: var(--shadow); }
      .guest-icon { width: 36px; height: 36px; border-radius: 8px; display: grid; place-items: center; }
      .guest-icon.red { background: var(--red-soft); color: var(--red); }
      .guest-icon.gold { background: var(--gold-soft); color: var(--gold); }
      .guest-icon.green { background: var(--green-soft); color: var(--green); }
      .guest-icon.blue { background: var(--blue-soft); color: var(--blue); }
      .guest-card h3 { font-size: 20px; font-weight: 500; margin: 3px 0 5px; }
      .guest-card p:last-child { font-size: 9px; line-height: 1.55; color: var(--ink-muted); margin: 0; }
      .guest-link { display: flex; align-items: center; gap: 3px; margin-top: auto; color: var(--red); font-size: 8px; font-weight: 800; }
      .guest-note { display: flex; align-items: flex-start; gap: 8px; margin-top: 14px; padding: 14px 16px; border-radius: 9px; background: var(--surface-2); color: var(--green); }
      .guest-note p { margin: 0; font-size: 9px; line-height: 1.6; color: var(--ink-muted); }
      .guest-note strong { color: var(--ink); }
      .dash-head h1 { font-size: clamp(34px, 4.6vw, 52px); letter-spacing: -.045em; margin: 5px 0 8px; font-weight: 500; }
      .dash-head h1 .serif { font-style: italic; }
      .dash-head .sub { margin: 0; color: var(--ink-muted); font-size: 13px; }
      .head-meta { display: flex; align-items: center; gap: 13px; }
      .level-pill { display: flex; align-items: center; gap: 10px; border: 1px solid var(--line); border-radius: 10px; padding: 7px 12px 7px 7px; background: var(--surface); }
      .level-pill > span { width: 32px; height: 32px; display: grid; place-items: center; background: var(--red-soft); color: var(--red); border-radius: 7px; font-size: 18px; }
      .level-pill small { display: block; font-size: 8px; text-transform: uppercase; letter-spacing: .1em; color: var(--ink-muted); font-weight: 800; }
      .level-pill strong { display: block; font-size: 11px; margin-top: 1px; }
      .dash-grid { display: grid; grid-template-columns: 1.55fr 1fr 1fr; gap: 17px; }
      .continue-card { grid-column: span 2; min-height: 250px; border-radius: var(--radius); background: #8f302c; color: #f8eee1; padding: 30px; position: relative; overflow: hidden; display: flex; justify-content: space-between; }
      .continue-glow { position: absolute; width: 380px; height: 380px; right: -100px; top: -180px; border-radius: 50%; background: radial-gradient(circle, rgba(238,180,133,.3), transparent 67%); }
      .continue-watermark { position: absolute; right: -15px; bottom: -80px; font-size: 250px; opacity: .075; color: #fff; line-height: 1; }
      .continue-content { position: relative; z-index: 2; max-width: 74%; display: flex; flex-direction: column; align-items: flex-start; }
      .continue-card h2 { font-size: clamp(25px, 3vw, 33px); font-weight: 500; letter-spacing: -.03em; margin: 3px 0 8px; color: #fff8ee; }
      .continue-course { font-size: 10.5px; color: rgba(255,244,230,.67); margin: 0; display: flex; gap: 7px; flex-wrap: wrap; }
      .continue-bar { width: min(380px, 100%); height: 5px; margin-top: 24px; background: rgba(255,255,255,.16); }
      .continue-bar span { background: #f0c89d; }
      .continue-actions { display: flex; align-items: center; gap: 17px; margin-top: 24px; flex-wrap: wrap; }
      .btn-cream { background: #f9f0e1; color: #732621; }
      .btn-cream:hover { background: #fff8ed; }
      .continue-link { font-size: 10px; color: rgba(255,245,231,.68); text-decoration: none; border-bottom: 1px solid rgba(255,255,255,.3); padding-bottom: 2px; }
      .continue-link:hover { color: #fff; }
      .continue-seal { position: relative; z-index: 2; display: flex; flex-direction: column; align-items: flex-end; justify-content: space-between; }
      .mini-streak { display: flex; align-items: center; gap: 4px; color: #f4d4a5; }
      .mini-streak strong { font-family: var(--font-display); font-size: 30px; font-weight: 500; }
      .mini-streak span { font-size: 8px; color: rgba(255,245,231,.55); text-transform: uppercase; letter-spacing: .1em; }
      .goal-card { padding: 22px; display: flex; flex-direction: column; }
      .goal-card h3 { margin: 4px 0 0; font-size: 19px; font-weight: 500; }
      .goal-line { font-size: 11px; color: var(--ink-muted); margin: 17px 0; }
      .goal-line strong { color: var(--ink); }
      .goal-actions { display: flex; flex-direction: column; gap: 7px; margin-top: auto; }
      .goal-action { display: flex; align-items: center; gap: 9px; padding: 9px; border-radius: 8px; background: var(--surface-2); text-decoration: none; color: var(--ink-soft); }
      .goal-action > span:first-child { width: 29px; height: 29px; border-radius: 7px; display: grid; place-items: center; background: var(--surface); color: var(--red); }
      .goal-action div { flex: 1; min-width: 0; }
      .goal-action strong { display: block; font-size: 10px; color: var(--ink); }
      .goal-action small { display: block; font-size: 8px; color: var(--ink-muted); margin-top: 1px; }
      .goal-action app-icon { color: var(--ink-muted); }
      .stats-row { grid-column: span 3; display: grid; grid-template-columns: repeat(4, 1fr); gap: 17px; }
      .stat-card { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 18px; display: flex; align-items: center; gap: 13px; flex-wrap: wrap; }
      .stat-icon { width: 36px; height: 36px; border-radius: 9px; display: grid; place-items: center; flex: 0 0 auto; }
      .stat-icon.red { background: var(--red-soft); color: var(--red); }
      .stat-icon.gold { background: var(--gold-soft); color: var(--gold); }
      .stat-icon.green { background: var(--green-soft); color: var(--green); }
      .stat-icon.blue { background: var(--blue-soft); color: var(--blue); }
      .stat-card > div { display: flex; flex-direction: column; gap: 3px; }
      .stat-value { font-size: 25px; }
      .stat-note { margin-left: auto; font-size: 8px; color: var(--ink-muted); text-transform: uppercase; letter-spacing: .06em; font-weight: 700; }
      .weekly-card { grid-column: span 2; }
      .week-chart { display: flex; align-items: flex-end; justify-content: space-between; gap: 8px; height: 150px; padding-top: 10px; }
      .day-col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; height: 100%; }
      .minutes { font-size: 8px; color: var(--ink-muted); height: 12px; font-weight: 700; }
      .day-track { flex: 1; width: 100%; max-width: 34px; display: flex; align-items: flex-end; border-radius: 5px; background: transparent; border: 1px solid var(--line); overflow: hidden; }
      .day-track span { width: 100%; background: var(--red); border-radius: 5px; min-height: 2px; opacity: .7; transition: height .5s ease; }
      .day-track span.today { opacity: 1; background: var(--red-deep); }
      .day-label { font-size: 8px; color: var(--ink-muted); text-transform: uppercase; letter-spacing: .05em; }
      .day-label.today { color: var(--red); font-weight: 800; }
      .week-footer { display: flex; gap: 20px; padding-top: 13px; margin-top: 12px; border-top: 1px solid var(--line); font-size: 9px; color: var(--ink-muted); }
      .legend-dot { width: 6px; height: 6px; border-radius: 50%; display: inline-block; margin-right: 4px; }
      .legend-dot.red { background: var(--red); }
      .legend-dot.gold { background: var(--gold); }
      .readiness-card { display: flex; flex-direction: column; gap: 12px; }
      .readiness-card h3 { margin: 4px 0 0; font-size: 18px; font-weight: 500; }
      .readiness-copy { font-size: 10.5px; line-height: 1.6; color: var(--ink-muted); margin: 0; }
      .readiness-bars { display: grid; gap: 5px; margin: 2px 0 4px; }
      .readiness-bars > div:not(.bar) { display: flex; justify-content: space-between; font-size: 9px; color: var(--ink-muted); }
      .readiness-bars strong { color: var(--ink-soft); }
      .readiness-bars .bar { height: 5px; margin-bottom: 5px; }
      .challenge-card { background: #24201b; color: #f2e7d8; border-radius: var(--radius); padding: 22px; position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 11px; }
      .challenge-glow { position: absolute; width: 200px; height: 200px; right: -70px; top: -100px; border-radius: 50%; background: radial-gradient(circle, rgba(188,128,72,.3), transparent 70%); }
      .challenge-card h3 { margin: 3px 0 0; color: #fff6e8; font-size: 22px; font-weight: 500; }
      .challenge-card > p { margin: 0; color: #a99b89; font-size: 10.5px; line-height: 1.6; position: relative; z-index: 1; }
      .challenge-xp { font-size: 9px; color: #e4b47b; font-weight: 800; }
      .focus-word { display: flex; align-items: center; gap: 11px; padding: 10px; border-radius: 8px; background: rgba(255,255,255,.055); position: relative; z-index: 1; }
      .focus-word > span { font-size: 29px; color: #f4e4ce; line-height: 1; }
      .focus-word strong { display: block; font-size: 10px; color: #e6cfaf; font-weight: 600; }
      .focus-word span { display: block; font-size: 8.5px; color: #a99b89; }
      .focus-example { font-size: 10px !important; color: #cfc1ae !important; }
      .challenge-card .btn { align-self: flex-start; position: relative; z-index: 1; margin-top: auto; }
      .achievements-card { grid-column: span 2; }
      .achievements-card .section-head { margin-bottom: 15px; }
      .honours { display: flex; flex-direction: column; gap: 9px; }
      .honour { display: flex; align-items: center; gap: 11px; padding: 10px; border-radius: 8px; border: 1px solid var(--line); }
      .honour-icon { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: var(--gold-soft); color: var(--gold); flex: 0 0 auto; }
      .honour div { min-width: 0; flex: 1; }
      .honour strong { display: block; font-size: 10.5px; }
      .honour span:not(.honour-icon) { display: block; font-size: 8.5px; color: var(--ink-muted); margin-top: 2px; }
      .xp-small { font-size: 8px; color: var(--gold) !important; font-weight: 800; white-space: nowrap; }
      .announcements .section-head { margin-bottom: 8px; }
      .note { display: flex; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--line); }
      .note:last-child { border-bottom: 0; padding-bottom: 0; }
      .note-dot { width: 6px; height: 6px; background: var(--red); border-radius: 50%; margin-top: 5px; flex: 0 0 auto; }
      .note strong { display: block; font-size: 10px; }
      .note p { margin: 3px 0 0; font-size: 9px; line-height: 1.6; color: var(--ink-muted); }
      .error-state { display: flex; align-items: center; gap: 13px; color: var(--red); }
      .error-state strong { color: var(--ink); font-size: 13px; }
      .error-state p { margin: 2px 0 0; font-size: 11px; color: var(--ink-muted); }
      .error-state .btn { margin-left: auto; }

      @media (max-width: 1240px) {
        .dash-grid { grid-template-columns: 1.4fr 1fr; }
        .continue-card { grid-column: span 1; }
        .stats-row { grid-column: span 2; }
        .weekly-card { grid-column: span 1; }
        .challenge-card { grid-column: span 1; }
        .achievements-card { grid-column: span 2; }
      }
      @media (max-width: 900px) {
        .guest-grid { grid-template-columns: 1fr 1fr; }
        .dash-grid { grid-template-columns: 1fr; }
        .continue-card, .stats-row, .weekly-card, .achievements-card { grid-column: span 1; }
        .stats-row { grid-template-columns: 1fr 1fr; }
      }
      @media (max-width: 620px) {
        .guest-grid { grid-template-columns: 1fr; }
        .guest-banner { flex-direction: column; padding: 21px; }
        .dash-head { align-items: flex-start; }
        .head-meta { width: 100%; justify-content: space-between; }
        .continue-card { min-height: 290px; padding: 23px; }
        .continue-content { max-width: 100%; }
        .continue-seal { display: none; }
        .stats-row { gap: 10px; }
        .stat-card { padding: 14px; align-items: flex-start; gap: 9px; }
        .stat-note { display: none; }
        .stat-value { font-size: 22px; }
        .weekly-card { padding: 18px; }
      }
    `,
  ],
})
export class DashboardPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);
  readonly Math = Math;

  readonly data = signal<DashboardData | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly todayIso = new Date().toISOString().slice(0, 10);
  readonly today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  readonly greeting = (() => {
    const hour = new Date().getHours();
    return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  })();

  readonly weeklyTotal = computed(() =>
    (this.data()?.weekly ?? []).reduce((sum, day) => sum + day.minutes, 0)
  );

  ngOnInit(): void {
    if (!this.auth.isAuthenticated()) {
      this.loading.set(false);
      return;
    }
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const data = await firstValueFrom(this.api.get<DashboardData>('/dashboard'));
      this.data.set(data);
      if (data.user) this.auth.updateUser(data.user);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  barHeight(minutes: number): number {
    const max = Math.max(...(this.data()?.weekly ?? []).map((day) => day.minutes), 30);
    return Math.max(3, (minutes / max) * 100);
  }
}