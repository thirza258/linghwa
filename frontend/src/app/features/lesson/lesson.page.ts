import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ContentBlock, Exercise, Lesson } from '../../core/models';
import { SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { ProgressRingComponent } from '../../shared/progress-ring.component';
import { ExercisePlayerComponent } from './exercise-player.component';

@Component({
  selector: 'app-lesson',
  standalone: true,
  imports: [RouterLink, IconComponent, ProgressRingComponent, ExercisePlayerComponent],
  template: `
    @if (loading()) {
      <div class="lesson-loading">
        <div class="skeleton" style="height: 85px"></div>
        <div class="lesson-layout">
          <div class="skeleton" style="height: 600px"></div>
          <div class="skeleton" style="height: 380px"></div>
        </div>
      </div>
    } @else if (error()) {
      <div class="card card-pad">
        <h2>Lesson unavailable</h2>
        <p class="muted">{{ error() }}</p>
        <a class="btn btn-ghost" routerLink="/courses">Back to courses</a>
      </div>
    } @else if (lesson(); as l) {
      <header class="lesson-head">
        <div class="head-left">
          <a class="back-link" routerLink="/courses"><app-icon name="arrow-left" [size]="13" /> All courses</a>
          <div class="row wrap">
            <span class="chip red">{{ l.lesson_type }}</span>
            <span class="chip plain">{{ l.duration_minutes }} min</span>
            <span class="chip gold">+{{ l.xp_reward }} XP</span>
            @if (l.status === 'completed') { <span class="chip green">Completed</span> }
            @if (!auth.isAuthenticated()) { <span class="chip gold">Guest mode</span> }
          </div>
          <h1>{{ l.title }}</h1>
          <p class="lesson-zh hanzi">{{ l.title_zh }} <span>·</span> <span class="en">{{ l.summary }}</span></p>
        </div>
        <div class="head-progress">
          <app-progress-ring [percent]="completion() || l.status === 'completed' ? 100 : l.progress_percent" [size]="76" [stroke]="6" />
          <span>{{ completion() || l.status === 'completed' ? 'Completed' : 'In progress' }}</span>
        </div>
      </header>

      <div class="lesson-layout">
        <main class="lesson-main">
          <section class="objectives-card">
            <div class="row-between">
              <div><p class="eyebrow">Lesson objectives</p><h2>By the end, you can…</h2></div>
              <span class="chip gold">HSK-aligned</span>
            </div>
            <div class="objective-grid">
              @for (objective of l.content.objectives ?? []; track objective; let i = $index) {
                <div class="objective"><span>{{ String(i + 1).padStart(2, '0') }}</span><p>{{ objective }}</p></div>
              }
            </div>
          </section>

          @for (block of l.content.blocks ?? []; track $index) {
            @switch (block.type) {
              @case ('text') {
                <section class="content-card prose-card">
                  <p class="eyebrow">Context</p>
                  <h2>{{ block.title }}</h2>
                  <p class="prose">{{ block.body }}</p>
                </section>
              }
              @case ('dialogue') {
                <section class="content-card dialogue-card">
                  <div class="row-between">
                    <div><p class="eyebrow">Listening & speaking</p><h2>{{ block.title }}</h2></div>
                    <div class="dialogue-tools">
                      <button class="tool-btn" type="button" [class.active]="showPinyin()" (click)="showPinyin.set(!showPinyin())">Pinyin</button>
                      <button class="tool-btn" type="button" [class.active]="showEnglish()" (click)="showEnglish.set(!showEnglish())">English</button>
                      <button class="btn btn-primary btn-sm" type="button" (click)="playAll(block)" [disabled]="playingAll()">
                        <app-icon [name]="playingAll() ? 'volume' : 'play'" [size]="13" /> {{ playingAll() ? 'Playing' : 'Play dialogue' }}
                      </button>
                    </div>
                  </div>
                  <div class="dialogue">
                    @for (line of block.lines ?? []; track $index; let i = $index) {
                      <div class="dialogue-line" [class.right]="i % 2 === 1">
                        <span class="speaker">{{ line.speaker }}</span>
                        <div class="bubble">
                          <div class="bubble-top">
                            <p class="hanzi">{{ line.zh }}</p>
                            <button class="speak-btn" type="button" (click)="speak(line.zh)" aria-label="Play line">
                              <app-icon name="volume" [size]="13" />
                            </button>
                          </div>
                          @if (showPinyin()) { <p class="pinyin">{{ line.pinyin }}</p> }
                          @if (showEnglish()) { <p class="english">{{ line.en }}</p> }
                        </div>
                      </div>
                    }
                  </div>
                  <p class="audio-note"><app-icon name="alert" [size]="12" /> Demo audio uses browser speech synthesis. Production should supply licensed native recordings.</p>
                </section>
              }
              @case ('vocabulary') {
                <section class="content-card">
                  <div class="row-between">
                    <div><p class="eyebrow">Core vocabulary</p><h2>{{ block.title }}</h2></div>
                    <a class="text-link" routerLink="/vocabulary">Review all words <app-icon name="arrow-right" [size]="12" /></a>
                  </div>
                  <div class="vocab-strip">
                    @for (item of block.items ?? []; track item.zh) {
                      <a class="vocab-item" [routerLink]="['/dictionary']" [queryParams]="{ q: item.zh }">
                        <div class="vocab-top"><span class="hanzi">{{ item.zh }}</span><button type="button" class="speak-btn" (click)="speak(item.zh); $event.preventDefault(); $event.stopPropagation()"><app-icon name="volume" [size]="12" /></button></div>
                        <span class="pinyin">{{ item.pinyin }}</span>
                        <span class="meaning">{{ item.en }}</span>
                      </a>
                    }
                  </div>
                </section>
              }
              @case ('grammar') {
                <section class="content-card grammar-card">
                  <p class="eyebrow">Pattern</p>
                  <h2>{{ block.title }}</h2>
                  <div class="formula hanzi">{{ block.formula }}</div>
                  <p class="prose">{{ block.body }}</p>
                  <a class="text-link" routerLink="/grammar">Open grammar academy <app-icon name="arrow-right" [size]="12" /></a>
                </section>
              }
              @case ('tip') {
                <section class="tip-card">
                  <span class="tip-icon"><app-icon name="sparkles" [size]="18" /></span>
                  <div><p class="eyebrow">Coach's note</p><h3>{{ block.title }}</h3><p>{{ block.body }}</p></div>
                </section>
              }
              @default {
                <section class="content-card"><h2>{{ block.title }}</h2><p class="prose">{{ block.body }}</p></section>
              }
            }
          }

          @if (!l.exercises.length) {
            <section class="content-card">
              <p class="eyebrow">Practice</p>
              <h2>Apply what you noticed</h2>
              <p class="prose">{{ l.content.practice_prompt || 'Record a short answer using the language from this lesson.' }}</p>
            </section>
          }

          <section class="practice-section" id="practice">
            <div class="section-head">
              <div><p class="eyebrow">Retrieval practice</p><h2>Check your understanding</h2></div>
              @if (l.exercises.length) {
                <span class="text-xs muted">{{ solved().length }} of {{ l.exercises.length }} answered</span>
              }
            </div>

            @if (l.exercises.length && !finished()) {
              <div class="exercise-progress">
                @for (exercise of l.exercises; track exercise.id; let i = $index) {
                  <span [class.done]="i < currentIndex()" [class.active]="i === currentIndex()"></span>
                }
              </div>
              <app-exercise-player
                [exercise]="l.exercises[currentIndex()]"
                [index]="currentIndex()"
                [total]="l.exercises.length"
                (solved)="onSolved($event)"
                (next)="advance(l)"
              />
            } @else if (!completion()) {
              <div class="summary-card">
                <div class="summary-icon"><app-icon name="check" [size]="24" /></div>
                <p class="eyebrow">Ready to close the loop</p>
                <h2>{{ l.exercises.length ? 'Lesson practice complete' : 'Lesson ready to complete' }}</h2>
                <p>
                  @if (l.exercises.length) {
                    You answered {{ solved().length }} question{{ solved().length === 1 ? '' : 's' }} and earned
                    {{ totalXp() }} XP in practice. Mark the lesson complete to add it to your progress and update your streak.
                  } @else {
                    This is a guided lesson. Mark it complete after working through the dialogue and practice prompt.
                  }
                </p>
                @if (solved().length) {
                  <div class="summary-stats">
                    <div><strong>{{ correctCount() }}</strong><span>correct</span></div>
                    <div><strong>{{ solved().length - correctCount() }}</strong><span>to review</span></div>
                    <div><strong>{{ totalXp() }}</strong><span>practice XP</span></div>
                  </div>
                }
                @if (auth.isAuthenticated()) {
                  <button class="btn btn-primary btn-lg" type="button" (click)="completeLesson()" [disabled]="completing()">
                    @if (completing()) { <span class="spinner"></span> Saving progress… } @else { Complete lesson & claim {{ l.xp_reward }} XP <app-icon name="arrow-right" [size]="15" /> }
                  </button>
                } @else {
                  <a class="btn btn-primary btn-lg" routerLink="/login" [queryParams]="{ returnUrl: '/lessons/' + l.id }">
                    Sign in to save this lesson <app-icon name="arrow-right" [size]="15" />
                  </a>
                  <span class="guest-save-note">You can keep practising as a guest. Sign in only when you want the progress saved.</span>
                }
                <a class="btn btn-ghost btn-sm" routerLink="/courses">Leave for now</a>
              </div>
            } @else {
              <div class="completion-card">
                <div class="completion-seal hanzi">成</div>
                <p class="eyebrow" style="color:#dbb98e">Lesson complete</p>
                <h2>{{ l.title }}</h2>
                <p class="completion-copy">{{ completion()?.xp_earned }} XP added. Your learning progress is saved and your review queue will adapt.</p>
                @if (completion()?.achievements?.length) {
                  <div class="new-achievements">
                    @for (award of completion()?.achievements; track award.title) {
                      <span class="chip gold"><app-icon name="award" [size]="12" /> {{ award.title }}</span>
                    }
                  </div>
                }
                <div class="completion-actions">
                  <a class="btn btn-cream" routerLink="/dashboard">Back to dashboard <app-icon name="arrow-right" [size]="14" /></a>
                  <a class="btn btn-ghost" style="color:#e6d7c4;border-color:rgba(255,255,255,.18)" routerLink="/vocabulary">Review vocabulary</a>
                </div>
              </div>
            }
          </section>
        </main>

        <aside class="lesson-side">
          <div class="side-card">
            <div class="row-between">
              <span class="eyebrow">Lesson route</span>
              <span class="text-xs muted">{{ l.exercises.length }} exercises</span>
            </div>
            <div class="route-list">
              <div class="route-item done"><span><app-icon name="check" [size]="11" /></span><div><strong>Read & notice</strong><small>Concepts and dialogue</small></div></div>
              <div class="route-item" [class.done]="solved().length > 0" [class.active]="!finished() && solved().length === 0"><span>{{ solved().length ? '✓' : '2' }}</span><div><strong>Retrieve & apply</strong><small>Exercise engine</small></div></div>
              <div class="route-item" [class.done]="!!completion()" [class.active]="finished() && !completion()"><span>{{ completion() ? '✓' : '3' }}</span><div><strong>Consolidate</strong><small>Complete & review</small></div></div>
            </div>
          </div>

          <div class="side-card">
            <p class="eyebrow">Study tools</p>
            <a class="tool-link" routerLink="/dictionary"><span><app-icon name="search" [size]="15" /></span><div><strong>Dictionary</strong><small>Click-to-translate any word</small></div><app-icon name="chevron-right" [size]="12" /></a>
            <a class="tool-link" routerLink="/characters"><span><app-icon name="languages" [size]="15" /></span><div><strong>Character academy</strong><small>Stroke order & radicals</small></div><app-icon name="chevron-right" [size]="12" /></a>
            <a class="tool-link" routerLink="/tutor"><span><app-icon name="sparkles" [size]="15" /></span><div><strong>Ask the AI tutor</strong><small>Explain this lesson's grammar</small></div><app-icon name="chevron-right" [size]="12" /></a>
          </div>

          <div class="side-card accent">
            <p class="eyebrow">Practice out loud</p>
            <p class="side-quote hanzi">说出来，才算会。</p>
            <p class="text-xs muted">Record your answer in the Speaking Academy or ask the tutor for a role-play based on this lesson.</p>
            <a class="btn btn-primary btn-sm" routerLink="/speaking"><app-icon name="mic" [size]="13" /> Open speaking room</a>
          </div>

          @if (l.status === 'completed' && !completion()) {
            <div class="side-card">
              <div class="row"><span class="chip green">Completed</span></div>
              <p class="text-xs muted mt-2">You have completed this lesson before. Revisit any part freely, or review the exercises.</p>
              <a class="btn btn-ghost btn-sm" routerLink="/courses">Back to course</a>
            </div>
          }
        </aside>
      </div>
    }
  `,
  styles: [
    `
      .lesson-loading { display: flex; flex-direction: column; gap: 18px; }
      .lesson-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; margin-bottom: 26px; }
      .back-link { display: inline-flex; align-items: center; gap: 5px; font-size: 9.5px; color: var(--ink-muted); text-decoration: none; margin-bottom: 16px; }
      .back-link:hover { color: var(--red); }
      .lesson-head h1 { font-size: clamp(30px, 4vw, 44px); font-weight: 500; letter-spacing: -.04em; margin: 10px 0 7px; }
      .lesson-zh { font-size: 12px; color: var(--ink-muted); margin: 0; line-height: 1.6; }
      .lesson-zh > span:first-child { color: var(--red); margin-right: 3px; }
      .lesson-zh .en { font-family: var(--font-body); font-size: 10px; }
      .head-progress { display: flex; flex-direction: column; align-items: center; gap: 5px; flex: 0 0 auto; padding-top: 13px; }
      .head-progress span { font-size: 8px; color: var(--ink-muted); }
      .lesson-layout { display: grid; grid-template-columns: minmax(0, 1fr) 286px; gap: 22px; align-items: start; }
      .lesson-main { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
      .objectives-card, .content-card { background: var(--surface); border: 1px solid var(--line); border-radius: 13px; padding: 24px; }
      .objectives-card { background: linear-gradient(135deg, var(--surface-2), var(--surface)); }
      .objectives-card h2, .content-card h2 { margin: 4px 0 7px; font-size: 25px; font-weight: 500; letter-spacing: -.02em; }
      .objective-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 9px 20px; margin-top: 16px; }
      .objective { display: flex; gap: 9px; align-items: flex-start; }
      .objective > span { font-family: var(--font-display); font-size: 12px; color: var(--red); opacity: .7; padding-top: 1px; }
      .objective p { margin: 0; font-size: 10.5px; line-height: 1.6; color: var(--ink-soft); }
      .prose { font-size: 12px; line-height: 1.8; color: var(--ink-soft); margin: 0; max-width: 690px; }
      .prose-card { padding-bottom: 26px; }
      .dialogue-card .row-between { align-items: flex-start; margin-bottom: 17px; }
      .dialogue-tools { display: flex; gap: 5px; align-items: center; flex-wrap: wrap; }
      .tool-btn { border: 1px solid var(--line-strong); background: var(--surface); padding: 5px 9px; border-radius: 6px; font-size: 8px; letter-spacing: .05em; text-transform: uppercase; font-weight: 800; color: var(--ink-muted); cursor: pointer; }
      .tool-btn.active { background: var(--red-soft); color: var(--red); border-color: transparent; }
      .dialogue { display: flex; flex-direction: column; gap: 13px; }
      .dialogue-line { display: flex; gap: 9px; align-items: flex-start; }
      .dialogue-line.right { flex-direction: row-reverse; }
      .speaker { width: 24px; height: 24px; flex: 0 0 auto; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); border: 1px solid var(--line); font-size: 8px; font-weight: 800; color: var(--ink-muted); margin-top: 3px; }
      .bubble { background: var(--surface-2); border-radius: 4px 12px 12px 12px; padding: 11px 14px; max-width: 80%; }
      .dialogue-line.right .bubble { background: var(--red-soft); border-radius: 12px 4px 12px 12px; }
      .bubble-top { display: flex; align-items: flex-start; gap: 8px; }
      .bubble p { margin: 0; }
      .bubble .hanzi { font-size: 16px; line-height: 1.5; }
      .speak-btn { border: 0; background: none; color: var(--red); cursor: pointer; padding: 2px; opacity: .7; }
      .speak-btn:hover { opacity: 1; }
      .pinyin { font-size: 9px; color: var(--red); letter-spacing: .02em; margin-top: 5px !important; line-height: 1.5; }
      .english { font-size: 9.5px; color: var(--ink-muted); margin-top: 3px !important; line-height: 1.5; }
      .audio-note { display: flex; gap: 5px; align-items: center; font-size: 8px; color: var(--ink-muted); margin: 15px 0 0; }
      .vocab-strip { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 13px; }
      .vocab-item { border: 1px solid var(--line); border-radius: 9px; padding: 12px; text-decoration: none; background: var(--surface-2); }
      .vocab-item:hover { border-color: var(--red); }
      .vocab-top { display: flex; justify-content: space-between; align-items: flex-start; }
      .vocab-top .hanzi { font-size: 24px; line-height: 1; }
      .vocab-item .pinyin { display: block; font-size: 8px; color: var(--red); margin-top: 5px; }
      .vocab-item .meaning { display: block; font-size: 8.5px; color: var(--ink-muted); margin-top: 3px; }
      .grammar-card .formula { font-size: 17px; padding: 13px; background: var(--red-soft); color: var(--red); border-radius: 7px; margin: 8px 0 13px; text-align: center; }
      .text-link { display: inline-flex; align-items: center; gap: 4px; color: var(--red); font-size: 9px; font-weight: 800; text-decoration: none; }
      .tip-card { display: flex; gap: 14px; padding: 20px 24px; border-radius: 13px; background: var(--gold-soft); border: 1px solid color-mix(in srgb, var(--gold) 20%, transparent); }
      .tip-icon { width: 34px; height: 34px; border-radius: 50%; background: var(--surface); color: var(--gold); display: grid; place-items: center; flex: 0 0 auto; }
      .tip-card h3 { margin: 2px 0 5px; font-size: 18px; font-weight: 500; }
      .tip-card p:last-child { margin: 0; font-size: 10.5px; line-height: 1.7; color: var(--ink-soft); }
      .practice-section { margin-top: 10px; }
      .exercise-progress { display: flex; gap: 5px; margin-bottom: 10px; }
      .exercise-progress span { height: 3px; flex: 1; border-radius: 99px; background: var(--surface-3); }
      .exercise-progress span.active { background: var(--red); }
      .exercise-progress span.done { background: var(--green); opacity: .55; }
      .summary-card, .completion-card { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 34px; text-align: center; display: flex; flex-direction: column; align-items: center; }
      .summary-icon { width: 48px; height: 48px; border-radius: 50%; background: var(--green-soft); color: var(--green); display: grid; place-items: center; margin-bottom: 15px; }
      .summary-card h2 { font-size: 27px; font-weight: 500; margin: 3px 0 8px; }
      .summary-card > p:not(.eyebrow) { font-size: 11px; line-height: 1.7; color: var(--ink-muted); max-width: 530px; margin-bottom: 20px; }
      .summary-stats { display: flex; gap: 28px; padding: 14px 25px; background: var(--surface-2); border-radius: 9px; margin-bottom: 22px; }
      .summary-stats div { text-align: center; }
      .summary-stats strong { display: block; font-family: var(--font-display); font-size: 23px; font-weight: 500; }
      .summary-stats span { display: block; font-size: 8px; text-transform: uppercase; letter-spacing: .1em; color: var(--ink-muted); margin-top: 2px; }
      .summary-card .btn-ghost { margin-top: 9px; }
      .guest-save-note { font-size: 8px; color: var(--ink-muted); max-width: 390px; line-height: 1.5; }
      .completion-card { background: #28231d; color: #f3e8d8; border: 0; }
      .completion-seal { width: 52px; height: 52px; border: 1px solid rgba(255,255,255,.2); color: #e6b98a; display: grid; place-items: center; border-radius: 10px; font-size: 28px; margin-bottom: 17px; }
      .completion-card h2 { color: #fff6e8; font-size: 30px; font-weight: 500; margin: 5px 0 8px; }
      .completion-copy { font-size: 10.5px; color: #a99b89; max-width: 460px; line-height: 1.65; margin-bottom: 15px; }
      .new-achievements { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; margin-bottom: 15px; }
      .completion-actions { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
      .lesson-side { display: flex; flex-direction: column; gap: 12px; position: sticky; top: calc(var(--header) + 16px); }
      .side-card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 17px; }
      .route-list { display: flex; flex-direction: column; margin-top: 8px; }
      .route-item { display: flex; gap: 9px; padding: 7px 0; position: relative; }
      .route-item > span { width: 21px; height: 21px; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--ink-muted); font-size: 8px; font-weight: 800; border: 1px solid var(--line); flex: 0 0 auto; }
      .route-item.done > span { background: var(--green-soft); color: var(--green); border-color: transparent; }
      .route-item.active > span { background: var(--red); color: #fff; border-color: var(--red); }
      .route-item strong { display: block; font-size: 9.5px; }
      .route-item small { display: block; font-size: 8px; color: var(--ink-muted); margin-top: 1px; }
      .tool-link { display: flex; align-items: center; gap: 9px; padding: 8px 0; border-bottom: 1px solid var(--line); text-decoration: none; color: var(--ink); }
      .tool-link:last-child { border-bottom: 0; padding-bottom: 0; }
      .tool-link > span { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 6px; background: var(--surface-2); color: var(--red); flex: 0 0 auto; }
      .tool-link div { flex: 1; }
      .tool-link strong { display: block; font-size: 9px; }
      .tool-link small { display: block; font-size: 7.5px; color: var(--ink-muted); margin-top: 1px; }
      .tool-link > app-icon { color: var(--ink-muted); }
      .side-card.accent { background: linear-gradient(150deg, var(--red-soft), var(--surface)); }
      .side-quote { font-size: 17px; color: var(--red-deep); margin: 3px 0 7px; }
      @media (max-width: 1080px) {
        .lesson-layout { grid-template-columns: 1fr; }
        .lesson-side { position: static; display: grid; grid-template-columns: repeat(3, 1fr); }
      }
      @media (max-width: 760px) {
        .lesson-side { grid-template-columns: 1fr; }
        .objective-grid { grid-template-columns: 1fr; }
        .vocab-strip { grid-template-columns: 1fr 1fr; }
        .objectives-card, .content-card { padding: 19px; }
        .dialogue-card .row-between { flex-direction: column; gap: 11px; }
        .bubble { max-width: 100%; }
        .head-progress { display: none; }
      }
    `,
  ],
})
export class LessonPage implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly speech = inject(SpeechService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly lesson = signal<Lesson | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly currentIndex = signal(0);
  readonly solved = signal<{ correct: boolean; xp_earned: number }[]>([]);
  readonly finished = signal(false);
  readonly completing = signal(false);
  readonly completion = signal<any | null>(null);
  readonly showPinyin = signal(true);
  readonly showEnglish = signal(true);
  readonly playingAll = signal(false);
  readonly String = String;

  private startedAt = Date.now();

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('id'));
      if (id) void this.load(id);
    });
  }

  ngOnDestroy(): void {
    this.speech.stopSpeaking();
  }

  async load(id: number): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    this.currentIndex.set(0);
    this.solved.set([]);
    this.finished.set(false);
    this.completion.set(null);
    this.startedAt = Date.now();
    try {
      const lesson = await firstValueFrom(this.api.get<Lesson>(`/lessons/${id}`));
      this.lesson.set(lesson);
      if (lesson.status === 'not_started' && this.auth.isAuthenticated()) {
        this.saveProgress(10);
      }
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  private saveProgress(percent: number): void {
    const lesson = this.lesson();
    if (!lesson || !this.auth.isAuthenticated()) return;
    this.api.put(`/lessons/${lesson.id}/progress`, {
      progress_percent: percent,
      time_spent_seconds: Math.max(1, Math.round((Date.now() - this.startedAt) / 1000)),
    }).subscribe({ error: () => undefined });
  }

  onSolved(result: { correct: boolean; xp_earned: number }): void {
    this.solved.update((items) => [...items, result]);
  }

  advance(lesson: Lesson): void {
    if (this.currentIndex() + 1 >= lesson.exercises.length) {
      this.finished.set(true);
      this.saveProgress(80);
    } else {
      this.currentIndex.update((index) => index + 1);
      this.saveProgress(Math.min(80, 10 + this.currentIndex() * 10));
    }
    setTimeout(() => document.querySelector('.practice-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }

  correctCount(): number {
    return this.solved().filter((item) => item.correct).length;
  }

  totalXp(): number {
    return this.solved().reduce((sum, item) => sum + item.xp_earned, 0);
  }

  async completeLesson(): Promise<void> {
    const lesson = this.lesson();
    if (!lesson) return;
    if (!this.auth.isAuthenticated()) {
      this.toast.show('Sign in to save your lesson progress.', 'info');
      await this.router.navigate(['/login'], { queryParams: { returnUrl: `/lessons/${lesson.id}` } });
      return;
    }
    this.completing.set(true);
    try {
      const result = await firstValueFrom(
        this.api.post<any>(`/lessons/${lesson.id}/complete`, {
          time_spent_seconds: Math.max(30, Math.round((Date.now() - this.startedAt) / 1000)),
        })
      );
      this.completion.set(result);
      this.lesson.set({ ...lesson, status: 'completed', progress_percent: 100 });
      this.toast.success(result.xp_earned > 0 ? `Lesson complete — +${result.xp_earned} XP` : 'Lesson complete. Progress saved.');
      setTimeout(() => document.querySelector('.completion-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.completing.set(false);
    }
  }

  speak(text: string): void {
    this.speech.speak(text).catch((error) => this.toast.error(error.message));
  }

  async playAll(block: ContentBlock): Promise<void> {
    const lines = block.lines ?? [];
    this.playingAll.set(true);
    try {
      for (const line of lines) {
        await this.speech.speak(line.zh, 0.78);
      }
    } catch (error: any) {
      this.toast.error(error.message);
    } finally {
      this.playingAll.set(false);
    }
  }
}