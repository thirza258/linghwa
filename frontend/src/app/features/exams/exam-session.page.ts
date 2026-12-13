import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, HostListener, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Attempt, Exam, Question } from '../../core/models';
import { ClockPipe } from '../../core/pipes';
import { SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { LanguageSelectorComponent } from '../../shared/language-selector.component';
import { LogoComponent } from '../../shared/logo.component';
import { ProgressRingComponent } from '../../shared/progress-ring.component';

interface LocalAnswer {
  response: any;
  flagged: boolean;
  timeSpent: number;
}

@Component({
  selector: 'app-exam-session',
  standalone: true,
  imports: [RouterLink, FormsModule, NgTemplateOutlet, IconComponent, LanguageSelectorComponent, LogoComponent, ClockPipe, ProgressRingComponent],
  template: `
    @if (loading()) {
      <div class="exam-loading"><span class="spinner"></span><p>Preparing the examination room…</p></div>
    } @else if (error()) {
      <div class="exam-error">
        <app-icon name="alert" [size]="26" />
        <h1>Examination unavailable</h1>
        <p>{{ error() }}</p>
        <a class="btn btn-primary" routerLink="/exams">Return to exam lab</a>
      </div>
    } @else if (exam(); as e) {
      @if (submitted() && result(); as r) {
        <div class="result-shell">
          <header class="result-top">
            <a class="result-brand" routerLink="/exams"><app-logo [compact]="true" /></a>
            <span class="result-top-title">{{ e.title }}</span>
            <app-language-selector />
            <a class="btn btn-ghost btn-sm" routerLink="/exams">Back to exam lab</a>
          </header>
          <main class="result-main">
            <section class="result-hero">
              <div class="result-score">
                <app-progress-ring [percent]="r.score ?? 0" [size]="150" [stroke]="9" [color]="(r.score ?? 0) >= e.pass_score ? 'var(--green)' : 'var(--red)'" style="--ring-label:#fff6e8;--ring-label-muted:rgba(255,246,232,.58)" />
                <span class="result-outcome" [class.pass]="(r.score ?? 0) >= e.pass_score">{{ (r.score ?? 0) >= e.pass_score ? 'Pass' : 'Keep building' }}</span>
              </div>
              <div class="result-copy">
                <p class="eyebrow">Examination result</p>
                <h1>{{ e.title }}</h1>
                <p>{{ (r.score ?? 0) >= e.pass_score ? 'You met the pass threshold. Review the explanations to turn this result into durable knowledge.' : 'This is diagnostic data, not a verdict. Identify the weakest section, review each explanation, and schedule a retake.' }}</p>
                <div class="result-meta">
                  <div><strong>{{ r.score }}</strong><span>of 100</span></div>
                  <div><strong>{{ Math.round((r.time_spent_seconds || 0) / 60) }}</strong><span>minutes</span></div>
                  <div><strong>{{ correctCount() }}</strong><span>correct</span></div>
                  <div><strong>{{ e.pass_score }}</strong><span>pass mark</span></div>
                </div>
              </div>
            </section>

            <div class="result-grid">
              <section class="result-card">
                <p class="eyebrow">Section performance</p>
                <h2>Where the score came from</h2>
                @for (section of e.sections; track section.name) {
                  @let data = r.section_scores[section.name];
                  <div class="section-result">
                    <div class="row-between"><strong>{{ section.name }}</strong><span>{{ data?.percent ?? 0 }}%</span></div>
                    <div class="bar"><span [style.width.%]="data?.percent ?? 0" [style.background]="(data?.percent ?? 0) >= 60 ? 'var(--green)' : 'var(--red)'"></span></div>
                    <small>{{ data?.earned ?? 0 }} / {{ data?.total ?? section.points }} points</small>
                  </div>
                }
              </section>
              <section class="result-card">
                <p class="eyebrow">Next move</p>
                <h2>Turn feedback into a plan</h2>
                <div class="next-steps">
                  <a routerLink="/progress"><app-icon name="chart" [size]="15" /><div><strong>Analytics</strong><span>See skill-level trends and history.</span></div><app-icon name="chevron-right" [size]="11" /></a>
                  <a routerLink="/vocabulary"><app-icon name="repeat" [size]="15" /><div><strong>Review weak words</strong><span>Clear the due cards from this session.</span></div><app-icon name="chevron-right" [size]="11" /></a>
                  <a routerLink="/tutor"><app-icon name="sparkles" [size]="15" /><div><strong>Ask about a mistake</strong><span>Have the tutor explain one grammar point.</span></div><app-icon name="chevron-right" [size]="11" /></a>
                </div>
                <a class="btn btn-primary btn-sm" routerLink="/exams">Take another paper <app-icon name="arrow-right" [size]="12" /></a>
              </section>
            </div>

            <section class="review-section">
              <div class="review-head">
                <div><p class="eyebrow">Answer review</p><h2>Every question, explained</h2></div>
                <div class="review-filter">
                  <button type="button" [class.active]="reviewFilter() === 'all'" (click)="reviewFilter.set('all')">All {{ e.questions.length }}</button>
                  <button type="button" [class.active]="reviewFilter() === 'wrong'" (click)="reviewFilter.set('wrong')">Incorrect {{ e.questions.length - correctCount() }}</button>
                  <button type="button" [class.active]="reviewFilter() === 'flagged'" (click)="reviewFilter.set('flagged')">Flagged {{ flaggedCount() }}</button>
                </div>
              </div>
              @for (row of reviewRows(); track row.question.id) {
                <article class="review-item" [class.correct]="row.answer?.is_correct" [class.incorrect]="row.answer && !row.answer.is_correct">
                  <div class="review-item-head">
                    <span class="review-number">{{ row.index + 1 }}</span>
                    <div class="grow"><div class="row wrap"><span class="chip plain">{{ row.question.section }}</span><span class="chip plain">{{ row.question.question_type.replace('_', ' ') }}</span>@if (row.answer?.flagged) { <span class="chip gold"><app-icon name="flag" [size]="9" /> flagged</span> }</div><p class="hanzi">{{ row.question.prompt }}</p></div>
                    <div class="review-points"><strong>{{ row.answer?.points_awarded ?? 0 }}</strong><span>/ {{ row.question.points }}</span></div>
                  </div>
                  <div class="review-answer-grid">
                    <div><span class="label">Your answer</span><p [class.hanzi]="hasChinese(formatResponse(row.question, row.answer?.response))">{{ formatResponse(row.question, row.answer?.response) }}</p></div>
                    <div><span class="label">Correct answer</span><p class="hanzi">{{ formatCorrect(row.answer?.correct_answer, row.question) }}</p></div>
                  </div>
                  @if (row.answer?.explanation) { <p class="review-explanation"><app-icon name="sparkles" [size]="11" /> {{ row.answer.explanation }}</p> }
                  @if (row.question.question_type === 'listening' && row.question.payload?.audio_text) {
                    <button class="replay-link" type="button" (click)="speak(row.question.payload.audio_text)"><app-icon name="volume" [size]="11" /> Replay audio</button>
                  }
                </article>
              }
            </section>
          </main>
        </div>
      } @else {
        <div class="exam-shell">
          <header class="exam-topbar">
            <div class="exam-brand">
              <button class="palette-toggle" type="button" (click)="mobilePalette.set(!mobilePalette())" aria-label="Toggle question palette"><app-icon name="menu" [size]="18" /></button>
              <a routerLink="/exams" class="brand-link"><app-logo [compact]="true" /></a>
              <div class="exam-title"><strong>{{ e.title }}</strong><span>{{ e.framework }} · {{ e.questions.length }} questions</span></div>
            </div>
            <div class="timer" [class.urgent]="timeLeft() < 300">
              <app-icon name="clock" [size]="16" />
              <strong>{{ timeLeft() | clock }}</strong>
              <span>{{ timeLeft() < 300 ? 'hurry' : 'remaining' }}</span>
            </div>
            <div class="exam-actions">
              <app-language-selector />
              @if (auth.isAuthenticated()) {
                <span class="save-state" [class.error]="saveState() === 'error'"><span class="save-dot"></span>{{ saveState() === 'saving' ? 'Saving…' : saveState() === 'error' ? 'Save failed' : 'All changes saved' }}</span>
              } @else {
                <span class="save-state guest-save"><span class="save-dot"></span>Guest attempt · not saved</span>
              }
              <button class="icon-btn" type="button" (click)="toggleFullscreen()" title="Fullscreen"><app-icon name="eye" [size]="15" /></button>
              <button class="btn btn-ghost btn-sm exit-btn" type="button" (click)="exitOpen.set(true)">Exit</button>
            </div>
          </header>

          <div class="exam-body">
            <aside class="palette" [class.open]="mobilePalette()">
              <div class="palette-head">
                <span class="eyebrow">Question palette</span>
                <button class="icon-btn palette-close" type="button" (click)="mobilePalette.set(false)"><app-icon name="x" [size]="14" /></button>
              </div>
              <div class="palette-progress"><div class="bar"><span [style.width.%]="answeredCount() / e.questions.length * 100"></span></div><span>{{ answeredCount() }} / {{ e.questions.length }} answered</span></div>
              @for (section of paletteSections(); track section.name) {
                <div class="palette-section">
                  <div class="palette-section-head"><strong>{{ section.name }}</strong><span>{{ section.answered }}/{{ section.items.length }}</span></div>
                  <div class="question-grid">
                    @for (item of section.items; track item.question.id) {
                      <button
                        type="button"
                        class="q-btn"
                        [class.current]="currentIndex() === item.index"
                        [class.answered]="isAnswered(item.question)"
                        [class.flagged]="isFlagged(item.question)"
                        (click)="go(item.index)"
                      >
                        {{ item.index + 1 }}
                        @if (isFlagged(item.question)) { <span class="flag-dot"></span> }
                      </button>
                    }
                  </div>
                </div>
              }
              <div class="palette-legend">
                <span><i class="answered"></i> Answered</span>
                <span><i class="current"></i> Current</span>
                <span><i class="flagged"></i> Flagged</span>
              </div>
              <button class="btn btn-primary w-full" type="button" (click)="openSubmit()">Review & submit</button>
            </aside>
            @if (mobilePalette()) { <div class="palette-backdrop" (click)="mobilePalette.set(false)"></div> }

            <main class="question-area">
              @if (currentQuestion(); as q) {
                <div class="question-wrap">
                  <div class="question-head">
                    <div class="row"><span class="question-section">{{ q.section }}</span><span class="text-xs muted">Question {{ currentIndex() + 1 }} of {{ e.questions.length }}</span></div>
                    <div class="row"><span class="points">{{ q.points }} pts</span><button class="flag-btn" type="button" [class.active]="isFlagged(q)" (click)="toggleFlag(q)"><app-icon name="flag" [size]="12" /> {{ isFlagged(q) ? 'Flagged' : 'Flag for review' }}</button></div>
                  </div>
                  <div class="question-body">
                    @if (q.payload?.audio_text) {
                      <div class="exam-audio">
                        <button type="button" class="audio-play" (click)="speak(q.payload.audio_text)"><app-icon name="play" [size]="20" /></button>
                        <div class="audio-wave">@for (bar of [35,65,85,45,75,55,90,40,70,50,80,60,35]; track $index) { <span [style.height.%]="bar"></span> }</div>
                        <div class="audio-copy"><strong>Listening prompt</strong><span>Replay permitted in demo mode</span></div>
                        <button class="btn btn-ghost btn-sm" type="button" (click)="speak(q.payload.audio_text)">Replay</button>
                      </div>
                    }
                    @if (q.payload?.passage) { <div class="exam-passage hanzi">{{ q.payload.passage }}</div> }
                    @if (q.payload?.sentence) { <div class="exam-sentence hanzi">{{ q.payload.sentence }}</div> }
                    <p class="exam-prompt" [class.hanzi]="hasChinese(q.prompt)">{{ q.prompt }}</p>

                    @switch (q.question_type) {
                      @case ('multiple_choice') {
                        <ng-container *ngTemplateOutlet="choiceTpl; context: { $implicit: q }" />
                      }
                      @case ('true_false') {
                        <ng-container *ngTemplateOutlet="choiceTpl; context: { $implicit: q }" />
                      }
                      @case ('reading_comprehension') {
                        <ng-container *ngTemplateOutlet="choiceTpl; context: { $implicit: q }" />
                      }
                      @case ('fill_blank') {
                        <div class="blank-area">
                          @for (i of blankIndexes(q); track i) {
                            <label class="field"><span class="label">Blank {{ i + 1 }}</span><input class="input hanzi" [ngModel]="blankValue(q, i)" (ngModelChange)="setBlank(q, i, $event)" placeholder="输入答案" /></label>
                          }
                        </div>
                      }
                      @case ('cloze') {
                        <div class="blank-area">
                          @for (i of blankIndexes(q); track i) {
                            <label class="field"><span class="label">Blank {{ i + 1 }}</span><input class="input hanzi" [ngModel]="blankValue(q, i)" (ngModelChange)="setBlank(q, i, $event)" placeholder="输入答案" /></label>
                          }
                        </div>
                      }
                      @case ('ordering') {
                        <div class="order-selected" [class.empty]="!orderFor(q).length">
                          @for (token of orderFor(q); track $index; let i = $index) { <button type="button" class="order-chip" (click)="removeToken(q, i)">{{ token }}</button> }
                          @if (!orderFor(q).length) { <span class="muted text-sm">Tap the words in the correct order.</span> }
                        </div>
                        <div class="order-bank">
                          @for (token of remainingTokens(q); track $index) { <button type="button" class="order-chip bank" (click)="addToken(q, token)">{{ token }}</button> }
                        </div>
                        <button class="reset-order" type="button" (click)="resetOrder(q)"><app-icon name="rotate" [size]="11" /> Reset</button>
                      }
                      @case ('short_answer') {
                        <div class="spoken-answer">
                          <div class="row-between"><span class="label">Your response</span><button class="btn btn-ghost btn-sm" type="button" (click)="recognize(q)" [disabled]="recognizing()"><app-icon name="mic" [size]="12" /> {{ recognizing() ? 'Listening…' : 'Speak answer' }}</button></div>
                          <textarea class="textarea hanzi" [ngModel]="textFor(q)" (ngModelChange)="setText(q, $event)" rows="5" placeholder="输入或说出你的回答…"></textarea>
                          <p class="text-xs muted">Speaking tasks are provisionally scored from the recognised transcript. A production HSKK assessment requires recorded audio and human or acoustic-model review.</p>
                        </div>
                      }
                      @case ('speaking') {
                        <div class="spoken-answer">
                          <div class="row-between"><span class="label">Your response</span><button class="btn btn-ghost btn-sm" type="button" (click)="recognize(q)" [disabled]="recognizing()"><app-icon name="mic" [size]="12" /> {{ recognizing() ? 'Listening…' : 'Speak answer' }}</button></div>
                          <textarea class="textarea hanzi" [ngModel]="textFor(q)" (ngModelChange)="setText(q, $event)" rows="5" placeholder="输入或说出你的回答…"></textarea>
                        </div>
                      }
                      @default {
                        <textarea class="textarea hanzi" [ngModel]="textFor(q)" (ngModelChange)="setText(q, $event)" rows="4" placeholder="Your answer…"></textarea>
                      }
                    }
                  </div>
                  <footer class="question-foot">
                    <button class="btn btn-ghost btn-sm" type="button" (click)="previous()" [disabled]="currentIndex() === 0"><app-icon name="arrow-left" [size]="13" /> Previous</button>
                    <span class="autosave-note"><app-icon name="check" [size]="11" /> Autosaved whenever you answer</span>
                    @if (currentIndex() < e.questions.length - 1) {
                      <button class="btn btn-primary" type="button" (click)="next()">Next question <app-icon name="arrow-right" [size]="13" /></button>
                    } @else {
                      <button class="btn btn-primary" type="button" (click)="openSubmit()">Review & submit <app-icon name="check" [size]="13" /></button>
                    }
                  </footer>
                </div>
              }
            </main>
          </div>
        </div>

        @if (submitOpen()) {
          <div class="modal-overlay">
            <div class="submit-modal">
              <span class="submit-icon"><app-icon name="clipboard" [size]="23" /></span>
              <p class="eyebrow">Submit examination</p>
              <h2>Ready to close the paper?</h2>
              <p>Once submitted, answers are graded and cannot be changed. Unanswered questions receive zero.</p>
              @if (!auth.isAuthenticated()) { <div class="guest-modal-note">This guest attempt will be graded but not saved. Sign in to keep the result.</div> }
              <div class="submit-stats">
                <div><strong>{{ answeredCount() }}</strong><span>answered</span></div>
                <div><strong>{{ e.questions.length - answeredCount() }}</strong><span>unanswered</span></div>
                <div><strong>{{ flaggedCount() }}</strong><span>flagged</span></div>
              </div>
              @if (timeLeft() < 300) { <div class="time-warning"><app-icon name="alert" [size]="13" /> Less than five minutes remain.</div> }
              <div class="submit-actions">
                <button class="btn btn-ghost" type="button" (click)="submitOpen.set(false)" [disabled]="submitting()">Keep working</button>
                <button class="btn btn-primary" type="button" (click)="submitAll(false)" [disabled]="submitting()">
                  @if (submitting()) { <span class="spinner"></span> Grading… } @else { Submit examination <app-icon name="check" [size]="13" /> }
                </button>
              </div>
            </div>
          </div>
        }

        @if (exitOpen()) {
          <div class="modal-overlay">
            <div class="submit-modal">
              <span class="submit-icon"><app-icon name="alert" [size]="22" /></span>
              <p class="eyebrow">Leave the exam room?</p>
              <h2>Your timer keeps running.</h2>
              <p>{{ auth.isAuthenticated() ? 'Answers are saved, but leaving does not pause the examination. You can return from the Exam Lab while the attempt is still in progress.' : 'This guest attempt will be lost if you leave. Sign in to save future attempts.' }}</p>
              <div class="submit-actions">
                <button class="btn btn-ghost" type="button" (click)="exitOpen.set(false)">Stay here</button>
                <button class="btn btn-primary" type="button" (click)="leave()">Leave & keep attempt</button>
              </div>
            </div>
          </div>
        }
      }
    }

    <ng-template #choiceTpl let-q>
      <div class="exam-options">
        @for (option of q.payload?.options ?? []; track option.key) {
          <button type="button" class="exam-option" [class.selected]="selectedOption(q) === option.key" (click)="selectOption(q, option.key)">
            <span class="option-key">{{ option.key }}</span>
            <span [class.hanzi]="hasChinese(option.text)">{{ option.text }}</span>
            @if (selectedOption(q) === option.key) { <span class="option-check"><app-icon name="check" [size]="12" /></span> }
          </button>
        }
        @if (!q.payload?.options?.length) {
          <p class="muted text-sm">No options available for this question.</p>
        }
      </div>
    </ng-template>
  `,
  styles: [
    `
      :host { display: block; }
      .exam-loading { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 13px; font-size: 11px; color: var(--ink-muted); }
      .exam-error { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 30px; text-align: center; color: var(--red); }
      .exam-error h1 { color: var(--ink); font-size: 30px; margin: 0; }
      .exam-error p { color: var(--ink-muted); font-size: 11px; max-width: 420px; }
      .exam-shell { min-height: 100vh; background: var(--paper); display: flex; flex-direction: column; }
      .exam-topbar { height: 70px; flex: 0 0 auto; display: flex; align-items: center; gap: 20px; padding: 0 22px; border-bottom: 1px solid var(--line); background: color-mix(in srgb, var(--surface) 92%, transparent); backdrop-filter: blur(14px); position: sticky; top: 0; z-index: 20; }
      .exam-brand { display: flex; align-items: center; gap: 12px; min-width: 0; }
      .brand-link { text-decoration: none; }
      .palette-toggle { display: none; border: 1px solid var(--line); background: var(--surface); border-radius: 7px; width: 32px; height: 32px; place-items: center; cursor: pointer; color: var(--ink-soft); }
      .exam-title { min-width: 0; border-left: 1px solid var(--line); padding-left: 13px; }
      .exam-title strong { display: block; font-size: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 290px; }
      .exam-title span { display: block; font-size: 7px; color: var(--ink-muted); margin-top: 1px; }
      .timer { margin: 0 auto; display: flex; align-items: center; gap: 6px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 8px; padding: 7px 12px; }
      .timer app-icon { color: var(--ink-muted); }
      .timer strong { font-family: monospace; font-size: 16px; letter-spacing: .04em; }
      .timer span { font-size: 7px; text-transform: uppercase; letter-spacing: .08em; color: var(--ink-muted); }
      .timer.urgent { background: var(--red-soft); border-color: color-mix(in srgb, var(--red) 35%, transparent); color: var(--red); animation: timerPulse 1.5s infinite; }
      .timer.urgent app-icon, .timer.urgent span { color: var(--red); }
      @keyframes timerPulse { 50% { box-shadow: 0 0 0 4px transparent; } }
      .exam-actions { display: flex; align-items: center; gap: 8px; }
      .save-state { display: flex; align-items: center; gap: 4px; font-size: 7px; color: var(--ink-muted); white-space: nowrap; }
      .save-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--green); }
      .save-state.error { color: var(--red); }
      .save-state.error .save-dot { background: var(--red); }
      .save-state.guest-save .save-dot { background: var(--gold); }
      .guest-modal-note { font-size: 8px; color: var(--gold); background: var(--gold-soft); border-radius: 5px; padding: 6px 8px; margin-bottom: 10px; line-height: 1.5; }
      .exit-btn { font-size: 9px; }
      .exam-body { flex: 1; display: flex; align-items: stretch; min-height: 0; }
      .palette { width: 240px; flex: 0 0 auto; border-right: 1px solid var(--line); background: var(--surface-2); padding: 18px 14px; position: sticky; top: 70px; height: calc(100vh - 70px); overflow-y: auto; display: flex; flex-direction: column; }
      .palette-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
      .palette-close { display: none; }
      .palette-progress { margin-bottom: 13px; }
      .palette-progress .bar { height: 4px; margin-bottom: 4px; }
      .palette-progress > span { font-size: 7px; color: var(--ink-muted); }
      .palette-section { margin-bottom: 12px; }
      .palette-section-head { display: flex; justify-content: space-between; font-size: 7.5px; margin-bottom: 6px; color: var(--ink-muted); }
      .palette-section-head strong { color: var(--ink-soft); font-size: 8px; text-transform: uppercase; letter-spacing: .06em; }
      .question-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; }
      .q-btn { position: relative; width: 100%; aspect-ratio: 1; border: 1px solid var(--line); border-radius: 5px; background: var(--surface); color: var(--ink-muted); font-size: 8px; font-weight: 700; cursor: pointer; }
      .q-btn:hover { border-color: var(--red); }
      .q-btn.answered { background: var(--green-soft); color: var(--green); border-color: transparent; }
      .q-btn.flagged { border-color: var(--gold); }
      .q-btn.current { background: var(--red); color: #fff; border-color: var(--red); }
      .flag-dot { position: absolute; right: 2px; top: 2px; width: 3px; height: 3px; background: var(--gold); border-radius: 50%; }
      .palette-legend { display: flex; gap: 7px; flex-wrap: wrap; margin: auto 0 12px; padding-top: 10px; border-top: 1px solid var(--line); font-size: 6.5px; color: var(--ink-muted); }
      .palette-legend span { display: flex; align-items: center; gap: 3px; }
      .palette-legend i { width: 7px; height: 7px; border-radius: 2px; border: 1px solid var(--line-strong); }
      .palette-legend i.answered { background: var(--green-soft); border-color: transparent; }
      .palette-legend i.current { background: var(--red); border-color: transparent; }
      .palette-legend i.flagged { border-color: var(--gold); }
      .question-area { flex: 1; min-width: 0; padding: 28px; display: flex; justify-content: center; }
      .question-wrap { width: min(840px, 100%); background: var(--surface); border: 1px solid var(--line); border-radius: 14px; box-shadow: var(--shadow-sm); display: flex; flex-direction: column; align-self: flex-start; }
      .question-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 22px; border-bottom: 1px solid var(--line); background: var(--surface-2); border-radius: 14px 14px 0 0; flex-wrap: wrap; }
      .question-section { font-size: 8px; font-weight: 800; text-transform: uppercase; letter-spacing: .1em; color: var(--red); }
      .points { font-size: 8px; color: var(--ink-muted); }
      .flag-btn { display: flex; align-items: center; gap: 3px; border: 1px solid var(--line); background: var(--surface); color: var(--ink-muted); border-radius: 5px; padding: 4px 7px; font-size: 7px; cursor: pointer; }
      .flag-btn.active { border-color: var(--gold); color: var(--gold); background: var(--gold-soft); }
      .question-body { padding: 27px 30px; }
      .exam-audio { display: flex; align-items: center; gap: 11px; padding: 12px; background: var(--surface-2); border-radius: 9px; margin-bottom: 20px; }
      .audio-play { width: 40px; height: 40px; border-radius: 50%; border: 0; background: var(--red); color: #fff; display: grid; place-items: center; cursor: pointer; flex: 0 0 auto; }
      .audio-wave { display: flex; gap: 2px; align-items: center; height: 30px; flex: 1; }
      .audio-wave span { width: 2px; border-radius: 99px; background: var(--red); opacity: .4; }
      .audio-copy strong { display: block; font-size: 8.5px; }
      .audio-copy span { display: block; font-size: 7px; color: var(--ink-muted); }
      .exam-passage { background: var(--surface-2); border-left: 3px solid var(--red); padding: 16px; border-radius: 3px 9px 9px 3px; font-size: 14px; line-height: 1.9; margin-bottom: 18px; }
      .exam-sentence { background: var(--surface-2); border-radius: 9px; padding: 15px; font-size: 16px; line-height: 1.7; margin-bottom: 17px; }
      .exam-prompt { font-family: var(--font-display); font-size: clamp(19px, 2.4vw, 26px); line-height: 1.5; font-weight: 500; margin: 0 0 23px; letter-spacing: -.015em; }
      .exam-options { display: flex; flex-direction: column; gap: 8px; }
      .exam-option { display: flex; align-items: center; gap: 11px; padding: 12px 14px; border: 1px solid var(--line-strong); border-radius: 8px; background: var(--surface); text-align: left; font-size: 11px; color: var(--ink-soft); cursor: pointer; }
      .exam-option:hover { border-color: var(--red); background: var(--red-soft); }
      .exam-option.selected { border-color: var(--red); background: var(--red-soft); color: var(--ink); }
      .option-key { width: 25px; height: 25px; display: grid; place-items: center; border: 1px solid var(--line-strong); border-radius: 5px; background: var(--surface); font-size: 8px; color: var(--ink-muted); flex: 0 0 auto; }
      .exam-option.selected .option-key { background: var(--red); color: #fff; border-color: var(--red); }
      .option-check { margin-left: auto; color: var(--red); }
      .blank-area { display: flex; flex-direction: column; gap: 12px; max-width: 420px; }
      .order-selected { min-height: 62px; border: 1px dashed var(--line-strong); border-radius: 8px; background: var(--surface-2); padding: 11px; display: flex; gap: 6px; flex-wrap: wrap; align-items: center; margin-bottom: 14px; }
      .order-selected.empty { justify-content: center; }
      .order-chip { border: 1px solid var(--red); background: var(--red-soft); color: var(--red); border-radius: 5px; padding: 7px 11px; font-family: var(--font-hanzi); font-size: 15px; cursor: pointer; }
      .order-chip.bank { border-color: var(--line-strong); background: var(--surface); color: var(--ink); }
      .order-bank { display: flex; gap: 6px; flex-wrap: wrap; }
      .reset-order { border: 0; background: none; color: var(--ink-muted); font-size: 8px; display: flex; gap: 3px; align-items: center; cursor: pointer; margin-top: 12px; }
      .spoken-answer { display: flex; flex-direction: column; gap: 8px; }
      .spoken-answer .textarea { min-height: 120px; }
      .question-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 13px 22px; border-top: 1px solid var(--line); flex-wrap: wrap; }
      .autosave-note { display: flex; align-items: center; gap: 3px; font-size: 7px; color: var(--ink-muted); }
      .palette-backdrop { display: none; }
      .modal-overlay { position: fixed; inset: 0; background: rgba(12,10,8,.55); backdrop-filter: blur(5px); z-index: 100; display: grid; place-items: center; padding: 20px; }
      .submit-modal { width: min(450px, 100%); background: var(--surface); border: 1px solid var(--line); border-radius: 15px; padding: 27px; text-align: center; box-shadow: var(--shadow-lg); animation: rise .2s ease; }
      @keyframes rise { from { opacity: 0; transform: translateY(9px); } }
      .submit-icon { width: 46px; height: 46px; border-radius: 50%; background: var(--red-soft); color: var(--red); display: grid; place-items: center; margin: 0 auto 12px; }
      .submit-modal h2 { font-size: 25px; font-weight: 500; margin: 4px 0 7px; }
      .submit-modal > p:not(.eyebrow) { font-size: 9.5px; color: var(--ink-muted); line-height: 1.6; max-width: 340px; margin: 0 auto 15px; }
      .submit-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; background: var(--surface-2); border-radius: 8px; padding: 10px; margin-bottom: 13px; }
      .submit-stats div { text-align: center; }
      .submit-stats strong { display: block; font-family: var(--font-display); font-size: 21px; font-weight: 500; }
      .submit-stats span { display: block; font-size: 7px; color: var(--ink-muted); text-transform: uppercase; letter-spacing: .06em; }
      .time-warning { display: flex; justify-content: center; align-items: center; gap: 4px; font-size: 8px; color: var(--red); margin-bottom: 10px; }
      .submit-actions { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }
      .result-shell { min-height: 100vh; background: var(--paper); }
      .result-top { display: flex; align-items: center; gap: 18px; padding: 14px 25px; border-bottom: 1px solid var(--line); background: var(--surface); }
      .result-brand { text-decoration: none; }
      .result-top-title { font-size: 10px; color: var(--ink-muted); flex: 1; }
      .result-main { max-width: 1080px; margin: 0 auto; padding: 32px 24px 70px; }
      .result-hero { display: flex; align-items: center; gap: 33px; background: #24201b; color: #f3e8d8; border-radius: 17px; padding: 28px 32px; margin-bottom: 16px; }
      .result-score { display: flex; flex-direction: column; align-items: center; gap: 7px; flex: 0 0 auto; }
      .result-outcome { font-size: 8px; text-transform: uppercase; letter-spacing: .1em; color: var(--red); font-weight: 800; }
      .result-outcome.pass { color: #8fc4a8; }
      .result-copy h1 { color: #fff6e9; font-size: clamp(27px, 3.6vw, 38px); font-weight: 500; letter-spacing: -.035em; margin: 4px 0 7px; }
      .result-copy > p:last-of-type { font-size: 9.5px; line-height: 1.65; color: #a99b89; max-width: 600px; margin: 0; }
      .result-meta { display: flex; gap: 27px; margin-top: 17px; }
      .result-meta strong { display: block; font-family: var(--font-display); font-size: 22px; font-weight: 500; color: #e4cfb6; }
      .result-meta span { display: block; font-size: 6.5px; text-transform: uppercase; letter-spacing: .08em; color: #8f8271; }
      .result-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 15px; }
      .result-card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 20px; }
      .result-card h2 { font-size: 22px; font-weight: 500; margin: 4px 0 13px; }
      .section-result { margin-bottom: 11px; }
      .section-result .row-between { font-size: 9px; margin-bottom: 4px; }
      .section-result .row-between span { color: var(--ink-muted); }
      .section-result .bar { height: 5px; margin-bottom: 3px; }
      .section-result small { font-size: 7px; color: var(--ink-muted); }
      .next-steps { display: flex; flex-direction: column; margin-bottom: 13px; }
      .next-steps a { display: flex; align-items: center; gap: 8px; padding: 7px 0; border-bottom: 1px solid var(--line); text-decoration: none; color: var(--ink); }
      .next-steps a > app-icon:first-child { color: var(--red); }
      .next-steps a > app-icon:last-child { color: var(--ink-muted); }
      .next-steps div { flex: 1; }
      .next-steps strong { display: block; font-size: 8.5px; }
      .next-steps span { display: block; font-size: 7px; color: var(--ink-muted); }
      .review-section { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 20px; }
      .review-head { display: flex; justify-content: space-between; gap: 15px; align-items: flex-end; margin-bottom: 13px; flex-wrap: wrap; }
      .review-head h2 { font-size: 24px; font-weight: 500; margin: 3px 0 0; }
      .review-filter { display: flex; gap: 3px; }
      .review-filter button { border: 1px solid var(--line); background: var(--surface); border-radius: 99px; padding: 4px 9px; font-size: 7px; color: var(--ink-muted); cursor: pointer; }
      .review-filter button.active { border-color: var(--red); color: var(--red); background: var(--red-soft); }
      .review-item { border: 1px solid var(--line); border-radius: 9px; padding: 13px; margin-bottom: 7px; }
      .review-item.correct { border-left: 3px solid var(--green); }
      .review-item.incorrect { border-left: 3px solid var(--red); }
      .review-item-head { display: flex; gap: 9px; align-items: flex-start; }
      .review-number { width: 22px; height: 22px; border-radius: 50%; background: var(--surface-2); display: grid; place-items: center; font-size: 8px; color: var(--ink-muted); flex: 0 0 auto; }
      .review-item-head p { margin: 7px 0 0; font-size: 10px; line-height: 1.5; }
      .review-item-head .chip { font-size: 6px; padding: 2px 4px; }
      .review-points { flex: 0 0 auto; text-align: right; }
      .review-points strong { font-family: var(--font-display); font-size: 18px; font-weight: 500; }
      .review-points span { font-size: 7px; color: var(--ink-muted); }
      .review-answer-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 9px 0 0 31px; }
      .review-answer-grid p { margin: 3px 0 0; font-size: 9px; line-height: 1.5; color: var(--ink-soft); }
      .review-explanation { display: flex; gap: 4px; margin: 8px 0 0 31px; padding-top: 7px; border-top: 1px solid var(--line); font-size: 8px; line-height: 1.5; color: var(--ink-muted); }
      .review-explanation app-icon { color: var(--gold); flex: 0 0 auto; margin-top: 1px; }
      .replay-link { margin: 6px 0 0 31px; border: 0; background: none; color: var(--red); font-size: 7px; display: flex; gap: 3px; align-items: center; cursor: pointer; }
      @media (max-width: 950px) {
        .palette-toggle { display: grid; }
        .palette { position: fixed; top: 0; bottom: 0; left: 0; height: 100vh; z-index: 80; transform: translateX(-102%); transition: transform .24s ease; box-shadow: var(--shadow-lg); }
        .palette.open { transform: translateX(0); }
        .palette-close { display: inline-grid; }
        .palette-backdrop { display: block; position: fixed; inset: 0; background: rgba(0,0,0,.4); z-index: 70; }
        .question-area { padding: 16px; }
        .exam-title { display: none; }
        .save-state { display: none; }
        .result-hero { flex-direction: column; text-align: center; align-items: center; }
        .result-grid { grid-template-columns: 1fr; }
      }
      @media (max-width: 650px) {
        .exam-topbar { height: 60px; padding: 0 12px; gap: 8px; }
        .exam-brand { gap: 7px; }
        .timer { padding: 5px 8px; }
        .timer strong { font-size: 13px; }
        .timer span { display: none; }
        .exit-btn { display: none; }
        .question-body { padding: 19px; }
        .question-wrap { border-radius: 10px; }
        .question-head { padding: 10px 14px; }
        .question-foot { padding: 10px 14px; }
        .autosave-note { display: none; }
        .exam-audio { flex-wrap: wrap; }
        .exam-audio .audio-wave { order: 3; flex-basis: 100%; }
        .review-answer-grid { grid-template-columns: 1fr; }
        .result-main { padding: 18px 14px 50px; }
        .result-hero { padding: 22px 18px; }
        .result-meta { gap: 17px; flex-wrap: wrap; justify-content: center; }
        .result-top { padding: 12px 15px; }
      }
    `,
  ],
})
export class ExamSessionPage implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly speech = inject(SpeechService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly exam = signal<Exam | null>(null);
  readonly attempt = signal<Attempt | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly currentIndex = signal(0);
  readonly answers = signal<Record<number, LocalAnswer>>({});
  readonly submitted = signal(false);
  readonly result = signal<Attempt | null>(null);
  readonly submitting = signal(false);
  readonly submitOpen = signal(false);
  readonly exitOpen = signal(false);
  readonly mobilePalette = signal(false);
  readonly timeLeft = signal(0);
  readonly saveState = signal<'saved' | 'saving' | 'error'>('saved');
  readonly reviewFilter = signal<'all' | 'wrong' | 'flagged'>('all');
  readonly recognizing = signal(false);
  readonly Math = Math;

  private attemptId = 0;
  private timer?: ReturnType<typeof setInterval>;
  private deadline = 0;
  private warnedFive = false;
  private warnedOne = false;
  private saveTimers = new Map<number, ReturnType<typeof setTimeout>>();

  readonly currentQuestion = computed(() => this.exam()?.questions[this.currentIndex()] ?? null);

  readonly answeredCount = computed(() => {
    const questions = this.exam()?.questions ?? [];
    return questions.filter((question) => this.isAnswered(question)).length;
  });

  readonly flaggedCount = computed(() =>
    (this.exam()?.questions ?? []).filter((question) => this.isFlagged(question)).length
  );

  readonly paletteSections = computed(() => {
    const groups = new Map<string, { name: string; items: { question: Question; index: number }[]; answered: number }>();
    (this.exam()?.questions ?? []).forEach((question, index) => {
      if (!groups.has(question.section)) groups.set(question.section, { name: question.section, items: [], answered: 0 });
      const group = groups.get(question.section)!;
      group.items.push({ question, index });
      if (this.isAnswered(question)) group.answered++;
    });
    return [...groups.values()];
  });

  readonly correctCount = computed(() => this.result()?.answers.filter((answer) => answer.is_correct).length ?? 0);

  readonly reviewRows = computed(() => {
    const questions = this.exam()?.questions ?? [];
    const result = this.result();
    const answers = new Map((result?.answers ?? []).map((answer) => [answer.question_id, answer]));
    let rows = questions.map((question, index) => ({ question, index, answer: answers.get(question.id) }));
    if (this.reviewFilter() === 'wrong') rows = rows.filter((row) => row.answer && !row.answer.is_correct);
    if (this.reviewFilter() === 'flagged') rows = rows.filter((row) => row.answer?.flagged);
    return rows;
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const slug = params.get('slug');
      const attemptId = Number(params.get('attemptId'));
      if (slug && Number.isFinite(attemptId)) {
        this.attemptId = attemptId;
        void this.load(slug, attemptId);
      }
    });
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
    this.saveTimers.forEach((timeout) => clearTimeout(timeout));
    this.speech.stopSpeaking();
  }

  async load(slug: string, attemptId: number): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      if (attemptId === 0) {
        const exam = await firstValueFrom(this.api.get<Exam>(`/exams/${slug}`));
        this.exam.set(exam);
        const now = new Date().toISOString();
        this.attempt.set({
          id: 0,
          exam_id: exam.id,
          exam_title: exam.title,
          exam_slug: exam.slug,
          status: 'in_progress',
          started_at: now,
          submitted_at: null,
          score: null,
          section_scores: {},
          time_spent_seconds: 0,
          total_points: exam.total_points,
          pass_score: exam.pass_score,
          remaining_seconds: exam.duration_minutes * 60,
          answers: [],
        });
        this.answers.set({});
        this.startTimer(exam.duration_minutes * 60);
        this.loading.set(false);
        return;
      }
      const [exam, attempt] = await Promise.all([
        firstValueFrom(this.api.get<Exam>(`/exams/${slug}`)),
        firstValueFrom(this.api.get<Attempt>(`/attempts/${attemptId}`)),
      ]);
      this.exam.set(exam);
      this.attempt.set(attempt);
      const map: Record<number, LocalAnswer> = {};
      for (const answer of attempt.answers) {
        map[answer.question_id] = {
          response: answer.response || {},
          flagged: answer.flagged,
          timeSpent: answer.time_spent_seconds || 0,
        };
      }
      this.answers.set(map);
      if (attempt.status === 'submitted') {
        this.result.set(attempt);
        this.submitted.set(true);
        this.reviewFilter.set('all');
      } else {
        const remaining = attempt.remaining_seconds ?? exam.duration_minutes * 60;
        this.startTimer(remaining);
      }
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  private startTimer(seconds: number): void {
    clearInterval(this.timer);
    this.deadline = Date.now() + Math.max(0, seconds) * 1000;
    this.timeLeft.set(Math.max(0, seconds));
    this.timer = setInterval(() => {
      const left = Math.max(0, Math.round((this.deadline - Date.now()) / 1000));
      this.timeLeft.set(left);
      if (left <= 300 && !this.warnedFive) {
        this.warnedFive = true;
        this.toast.show('Five minutes remaining.', 'info');
      }
      if (left <= 60 && !this.warnedOne) {
        this.warnedOne = true;
        this.toast.show('One minute remaining.', 'error');
      }
      if (left <= 0) {
        clearInterval(this.timer);
        if (!this.submitting() && !this.submitted()) {
          this.toast.show('Time is up. Submitting your examination.', 'info');
          void this.submitAll(true);
        }
      }
    }, 1000);
  }

  local(q: Question): LocalAnswer {
    return this.answers()[q.id] ?? { response: {}, flagged: false, timeSpent: 0 };
  }

  isAnswered(q: Question): boolean {
    const response = this.local(q).response;
    if (!response) return false;
    if (response.value !== undefined && String(response.value).trim() !== '') return true;
    if (Array.isArray(response.values)) return response.values.some((value: string) => String(value).trim() !== '');
    if (Array.isArray(response.order)) return response.order.length > 0;
    if (typeof response.text === 'string') return response.text.trim() !== '';
    if (response.pairs && Object.keys(response.pairs).length) return true;
    return false;
  }

  isFlagged(q: Question): boolean {
    return this.local(q).flagged;
  }

  selectedOption(q: Question): string {
    return this.local(q).response?.value ?? '';
  }

  selectOption(q: Question, key: string): void {
    this.update(q, { ...this.local(q).response, value: key });
  }

  blankIndexes(q: Question): number[] {
    const sentence = q.payload?.sentence || '';
    const count = Math.max(1, (sentence.match(/_{2,}|＿+/g) || []).length);
    return Array.from({ length: count }, (_, index) => index);
  }

  blankValue(q: Question, index: number): string {
    return this.local(q).response?.values?.[index] ?? '';
  }

  setBlank(q: Question, index: number, value: string): void {
    const values = [...(this.local(q).response?.values ?? [])];
    values[index] = value;
    this.update(q, { ...this.local(q).response, values });
  }

  orderFor(q: Question): string[] {
    return this.local(q).response?.order ?? [];
  }

  remainingTokens(q: Question): string[] {
    const tokens: string[] = [...(q.payload?.tokens ?? [])];
    for (const selected of this.orderFor(q)) {
      const index = tokens.indexOf(selected);
      if (index >= 0) tokens.splice(index, 1);
    }
    return tokens;
  }

  addToken(q: Question, token: string): void {
    this.update(q, { ...this.local(q).response, order: [...this.orderFor(q), token] });
  }

  removeToken(q: Question, index: number): void {
    const order = [...this.orderFor(q)];
    order.splice(index, 1);
    this.update(q, { ...this.local(q).response, order });
  }

  resetOrder(q: Question): void {
    this.update(q, { ...this.local(q).response, order: [] });
  }

  textFor(q: Question): string {
    return this.local(q).response?.text ?? '';
  }

  setText(q: Question, value: string): void {
    this.update(q, { ...this.local(q).response, text: value });
  }

  private update(q: Question, response: any): void {
    const current = this.local(q);
    this.answers.update((map) => ({ ...map, [q.id]: { ...current, response } }));
    this.scheduleSave(q.id);
  }

  toggleFlag(q: Question): void {
    const current = this.local(q);
    this.answers.update((map) => ({ ...map, [q.id]: { ...current, flagged: !current.flagged } }));
    this.scheduleSave(q.id);
  }

  private scheduleSave(questionId: number): void {
    if (!this.auth.isAuthenticated() || this.attemptId === 0) {
      this.saveState.set('saved');
      return;
    }
    const existing = this.saveTimers.get(questionId);
    if (existing) clearTimeout(existing);
    this.saveState.set('saving');
    const timeout = setTimeout(() => {
      this.saveTimers.delete(questionId);
      const answer = this.answers()[questionId];
      if (!answer) return;
      this.api.patch(`/attempts/${this.attemptId}/answers`, {
        question_id: questionId,
        response: answer.response,
        flagged: answer.flagged,
        time_spent_seconds: answer.timeSpent,
      }).subscribe({
        next: () => {
          if (!this.saveTimers.size) this.saveState.set('saved');
        },
        error: () => this.saveState.set('error'),
      });
    }, 350);
    this.saveTimers.set(questionId, timeout);
  }

  go(index: number): void {
    const total = this.exam()?.questions.length ?? 0;
    this.currentIndex.set(Math.max(0, Math.min(total - 1, index)));
    this.mobilePalette.set(false);
    document.querySelector('.question-area')?.scrollTo({ top: 0, behavior: 'smooth' });
  }

  next(): void {
    this.go(this.currentIndex() + 1);
  }

  previous(): void {
    this.go(this.currentIndex() - 1);
  }

  openSubmit(): void {
    this.submitOpen.set(true);
  }

  async submitAll(auto: boolean): Promise<void> {
    if (this.submitting() || this.submitted()) return;
    this.submitting.set(true);
    this.submitOpen.set(false);
    clearInterval(this.timer);
    const answers = (this.exam()?.questions ?? []).map((q) => ({
      question_id: q.id,
      response: this.local(q).response,
      flagged: this.local(q).flagged,
      time_spent_seconds: this.local(q).timeSpent,
    }));
    try {
      const exam = this.exam();
      const result = await firstValueFrom(
        this.attemptId === 0
          ? this.api.post<Attempt>(`/exams/${exam?.id}/grade`, { answers })
          : this.api.post<Attempt>(`/attempts/${this.attemptId}/submit`, { answers })
      );
      this.result.set(result);
      this.submitted.set(true);
      this.saveState.set('saved');
      if (!auto) this.toast.success(this.attemptId === 0 ? 'Guest examination graded. Sign in to save future results.' : 'Examination submitted. Your result is ready.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      this.toast.error(errorMessage(error));
      if (auto) this.startTimer(10);
    } finally {
      this.submitting.set(false);
    }
  }

  hasChinese(value: string): boolean {
    return /[一-鿿]/.test(value || '');
  }

  formatResponse(question: Question, response: any): string {
    if (!response || !Object.keys(response).length) return 'No answer';
    if (response.value) {
      const option = (question.payload?.options ?? []).find((item: any) => item.key === response.value);
      return option ? `${response.value}. ${option.text}` : String(response.value);
    }
    if (response.values) return (response.values as string[]).filter(Boolean).join(' / ') || 'No answer';
    if (response.order) return (response.order as string[]).join('');
    if (response.text) return response.text;
    if (response.pairs) return Object.entries(response.pairs).map(([key, value]) => `${key} → ${value}`).join(' · ');
    return 'No answer';
  }

  formatCorrect(answer: any, question?: Question): string {
    if (!answer) return '—';
    if (answer.values) return (answer.values as string[]).join(' / ');
    if (answer.order) return (answer.order as string[]).join('');
    if (answer.pairs) return Object.entries(answer.pairs).map(([key, value]) => `${key} → ${value}`).join(' · ');
    if (answer.accepted) return (answer.accepted as string[]).join(' / ');
    if (answer.value !== undefined && question?.payload?.options?.length) {
      const option = question.payload.options.find((item: any) => item.key === String(answer.value));
      if (option) return `${option.key}. ${option.text}`;
    }
    return answer.text ?? answer.value ?? answer.character ?? '—';
  }

  speak(text: string): void {
    this.speech.speak(text).catch((error) => this.toast.error(error.message));
  }

  recognize(q: Question): void {
    this.recognizing.set(true);
    this.speech.recognizeOnce().subscribe({
      next: (transcript) => this.setText(q, transcript),
      error: (error) => {
        this.recognizing.set(false);
        this.toast.error(error.message);
      },
      complete: () => this.recognizing.set(false),
    });
  }

  toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => this.toast.error('Fullscreen was blocked by the browser.'));
    } else {
      document.exitFullscreen?.().catch(() => undefined);
    }
  }

  leave(): void {
    if (!this.auth.isAuthenticated() || this.attemptId === 0) {
      this.saveTimers.clear();
      void this.router.navigate(['/exams']);
      return;
    }
    this.saveTimers.forEach((timeout) => {
      clearTimeout(timeout);
      const questionId = [...this.saveTimers.entries()].find(([, value]) => value === timeout)?.[0];
      if (questionId) {
        const answer = this.answers()[questionId];
        if (answer) {
          this.api.patch(`/attempts/${this.attemptId}/answers`, {
            question_id: questionId,
            response: answer.response,
            flagged: answer.flagged,
            time_spent_seconds: answer.timeSpent,
          }).subscribe({ error: () => undefined });
        }
      }
    });
    this.saveTimers.clear();
    void this.router.navigate(['/exams']);
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (!this.submitted() && this.attempt()) {
      event.preventDefault();
      event.returnValue = 'Your examination is still in progress.';
    }
  }
}
