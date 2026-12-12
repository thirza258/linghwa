import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { WritingPrompt } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { ProgressRingComponent } from '../../shared/progress-ring.component';

@Component({
  selector: 'app-writing',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, IconComponent, PageHeaderComponent, ProgressRingComponent],
  template: `
    <app-page-header
      eyebrow="Writing academy · 写作"
      title="Write to make thinking visible"
      subtitle="Guided prompts, exam templates, character counts, and rubric-based feedback with explicit uncertainty where automated scoring is used."
    >
      <a class="btn btn-ghost" routerLink="/grammar"><app-icon name="type" [size]="14" /> Grammar reference</a>
    </app-page-header>

    <section class="write-hero">
      <div>
        <p class="eyebrow" style="color:#dfb28b">Composition, not transcription</p>
        <h2>A sentence you build<br />is a sentence you own.</h2>
        <p>Start with a clear structure: opinion, reason, example, conclusion. Then let feedback target the gap between what you meant and what the reader receives.</p>
      </div>
      <div class="hero-write">
        <span class="write-seal hanzi">写</span>
        <p class="hanzi">读书破万卷，下笔如有神。</p>
        <span>Read ten thousand scrolls, and the brush moves as if inspired.</span>
      </div>
    </section>

    <div class="write-layout">
      <aside class="prompt-rail">
        <div class="rail-head"><p class="eyebrow">Writing prompts</p><select class="select compact" [ngModel]="level()" (ngModelChange)="setLevel($event)" aria-label="Prompt level"><option [ngValue]="null">All levels</option>@for (n of [1,2,3,4,5,6]; track n) { <option [ngValue]="n">HSK {{ n }}</option> }</select></div>
        @for (prompt of filtered(); track prompt.id) {
          <button type="button" class="prompt-card" [class.active]="selected()?.id === prompt.id" (click)="selectPrompt(prompt)">
            <div class="row-between"><span class="chip plain">{{ prompt.exam_type }}</span><span class="chip red">HSK {{ prompt.level }}</span></div>
            <strong>{{ prompt.title }}</strong>
            <p>{{ prompt.prompt }}</p>
            <span class="min-words">Target: {{ prompt.min_words }}+ characters</span>
          </button>
        }
      </aside>

      <main class="editor-area">
        @if (selected(); as prompt) {
          <div class="editor-card">
            <header class="editor-head">
              <div>
                <div class="row wrap"><span class="chip red">HSK {{ prompt.level }}</span><span class="chip plain">{{ prompt.exam_type }}</span></div>
                <h1>{{ prompt.title }}</h1>
                <p>{{ prompt.prompt }}</p>
              </div>
              <div class="editor-stat"><strong>{{ charCount() }}</strong><span>/ {{ prompt.min_words }} characters</span><div class="bar"><span [style.width.%]="Math.min(100, charCount() / prompt.min_words * 100)"></span></div></div>
            </header>
            @if (draftRestored()) {
              <div class="draft-banner"><app-icon name="check" [size]="12" /> Draft restored from this browser. <button type="button" (click)="clearDraft()">Start fresh</button></div>
            }
            <div class="guidance"><span class="guidance-icon"><app-icon name="target" [size]="16" /></span><div><strong>Guidance</strong><p>{{ prompt.guidance }}</p></div></div>
            <textarea
              class="writing-editor hanzi"
              [(ngModel)]="content"
              (ngModelChange)="onContentChange($event)"
              placeholder="开始写作…&#10;&#10;Use one idea per sentence. Read it aloud before submitting."
              rows="13"
            ></textarea>
            <div class="editor-tools">
              <span class="text-xs muted">{{ lineCount() }} lines · {{ paragraphCount() }} paragraphs</span>
              <div class="row wrap">
                <button class="btn btn-ghost btn-sm" type="button" (click)="useTemplate()"><app-icon name="type" [size]="12" /> Insert structure</button>
                <button class="btn btn-primary btn-sm" type="button" (click)="submit()" [disabled]="submitting() || charCount() < 5">
                  @if (submitting()) { <span class="spinner"></span> Reviewing… } @else { <app-icon name="sparkles" [size]="13" /> Get feedback }
                </button>
              </div>
            </div>
          </div>

          <div class="templates-card">
            <div class="row-between"><div><p class="eyebrow">Exam writing templates</p><h2>Structures worth stealing</h2></div><span class="hanzi template-mark">章</span></div>
            <div class="template-grid">
              <button type="button" (click)="applyTemplate('hsk3')"><span class="template-level">HSK 3</span><strong>Opinion + reason</strong><p class="hanzi">我认为……。因为……，所以……。虽然……，但是……。</p></button>
              <button type="button" (click)="applyTemplate('hsk4')"><span class="template-level">HSK 4</span><strong>Experience + reflection</strong><p class="hanzi">上个周末，我……。一开始……，后来……。通过这件事，我明白了……。</p></button>
              <button type="button" (click)="applyTemplate('hsk5')"><span class="template-level">HSK 5</span><strong>Balanced argument</strong><p class="hanzi">有人认为……，然而……。首先，……。其次，……。因此，……。</p></button>
              <button type="button" (click)="applyTemplate('hsk6')"><span class="template-level">HSK 6</span><strong>Formal essay</strong><p class="hanzi">这一现象之所以值得关注，是因为……。固然……，但……。综上所述……。</p></button>
            </div>
          </div>

          @if (feedback(); as result) {
            <div class="feedback-card" id="writing-feedback">
              <div class="feedback-head">
                <div class="row">
                  <app-progress-ring [percent]="result.score || 0" [size]="86" [stroke]="6" />
                  <div><p class="eyebrow">Writing feedback</p><h2>{{ (result.score || 0) >= 80 ? 'Strong draft' : (result.score || 0) >= 60 ? 'Developing draft' : 'Needs a revision' }}</h2><p>{{ result.character_count }} characters · {{ providerLabel(result.provider) }}</p></div>
                </div>
                <span class="chip" [class.green]="(result.score || 0) >= 80" [class.gold]="(result.score || 0) >= 60 && (result.score || 0) < 80" [class.red]="(result.score || 0) < 60">{{ result.score }}/100</span>
              </div>
              <div class="feedback-grid">
                @for (entry of feedbackEntries(result.feedback); track entry.key) {
                  <div class="feedback-block"><span>{{ entry.label }}</span><p>{{ entry.value }}</p></div>
                }
              </div>
              @if (result.feedback?.corrections?.length) {
                <div class="corrections">
                  <p class="eyebrow">Corrections</p>
                  @for (correction of result.feedback.corrections; track correction.original) {
                    <div class="correction-row"><span class="hanzi wrong">{{ correction.original }}</span><app-icon name="arrow-right" [size]="12" /><span class="hanzi right">{{ correction.improved }}</span><small>{{ correction.reason }}</small></div>
                  }
                </div>
              }
              <div class="feedback-footer">
                @if (result.feedback?.local_mode) {
                  <p class="local-note"><app-icon name="alert" [size]="12" /> Deterministic rubric mode is active. Scores are indicative; configure an AI provider for deeper evaluation.</p>
                }
                @if (!auth.isAuthenticated()) {
                  <p class="local-note"><app-icon name="compass" [size]="12" /> Guest feedback is not saved. <a routerLink="/login">Sign in</a> to keep a writing journal.</p>
                }
                <button class="btn btn-ghost btn-sm" type="button" (click)="feedback.set(null)">Keep editing</button>
              </div>
            </div>
          }

          <section class="history-card">
            <div class="section-head"><div><p class="eyebrow">Writing journal</p><h2>Your submissions</h2></div><span class="text-xs muted">{{ auth.isAuthenticated() ? history().length + ' saved' : 'Guest' }}</span></div>
            @if (!auth.isAuthenticated()) {
              <p class="muted text-sm">Sign in to keep a writing journal and receive a teacher-reviewable record. Guest feedback still works above.</p>
            } @else if (!history().length) {
              <p class="muted text-sm">No writing submitted yet. Your first feedback will appear here.</p>
            } @else {
              @for (item of history(); track item.id) {
                <button class="history-row" type="button" (click)="openSubmission(item)">
                  <div><strong>{{ item.prompt.slice(0, 70) }}</strong><span>{{ item.created_at | date: 'mediumDate' }} · {{ item.word_count }} characters</span></div>
                  <span class="history-score" [class.green]="(item.score || 0) >= 80">{{ item.score ?? '—' }}</span>
                  <app-icon name="chevron-right" [size]="12" />
                </button>
              }
            }
          </section>
        }
      </main>
    </div>
  `,
  styles: [
    `
      .write-hero { display: grid; grid-template-columns: 1.1fr .9fr; gap: 28px; padding: 26px 28px; background: #26221d; color: #f3e8d7; border-radius: 16px; margin-bottom: 22px; align-items: center; }
      .write-hero h2 { color: #fff5e8; font-size: clamp(28px, 3.5vw, 41px); font-weight: 500; letter-spacing: -.04em; margin: 6px 0 9px; }
      .write-hero > div > p:last-child { margin: 0; font-size: 10.5px; line-height: 1.7; color: #a99b89; max-width: 540px; }
      .hero-write { text-align: center; border-left: 1px solid rgba(255,255,255,.12); padding-left: 25px; }
      .write-seal { display: block; font-size: 36px; color: #d9926e; margin-bottom: 10px; }
      .hero-write p { font-size: 14px; letter-spacing: .04em; color: #e6d6c0; margin: 0 0 7px; }
      .hero-write > span:last-child { font-family: var(--font-display); font-size: 10px; font-style: italic; color: #9c8e7c; line-height: 1.5; }
      .write-layout { display: grid; grid-template-columns: 290px 1fr; gap: 15px; align-items: start; }
      .prompt-rail { display: flex; flex-direction: column; gap: 6px; position: sticky; top: calc(var(--header) + 16px); }
      .rail-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 5px; }
      .rail-head .eyebrow { margin: 0; }
      .select.compact { min-height: 30px; padding: 5px 26px 5px 8px; font-size: 8px; width: 90px; background-position: calc(100% - 12px) 12px, calc(100% - 8px) 12px; }
      .prompt-card { border: 1px solid var(--line); border-radius: 8px; padding: 11px; text-align: left; background: var(--surface); cursor: pointer; color: var(--ink); }
      .prompt-card:hover { border-color: var(--line-strong); }
      .prompt-card.active { border-color: var(--red); background: color-mix(in srgb, var(--red-soft) 45%, var(--surface)); }
      .prompt-card .chip { font-size: 6px; padding: 2px 4px; }
      .prompt-card > strong { display: block; font-size: 10px; font-weight: 700; margin: 7px 0 3px; }
      .prompt-card > p { font-size: 8px; line-height: 1.5; color: var(--ink-muted); margin: 0; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
      .min-words { display: block; font-size: 7px; color: var(--ink-muted); margin-top: 5px; }
      .editor-area { display: flex; flex-direction: column; gap: 13px; min-width: 0; }
      .editor-card, .templates-card, .history-card, .feedback-card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 21px; }
      .editor-head { display: flex; justify-content: space-between; gap: 22px; align-items: flex-start; margin-bottom: 13px; }
      .editor-head h1 { margin: 8px 0 5px; font-size: 28px; font-weight: 500; letter-spacing: -.03em; }
      .editor-head p { margin: 0; font-size: 10px; line-height: 1.6; color: var(--ink-muted); max-width: 590px; }
      .editor-stat { flex: 0 0 120px; text-align: right; }
      .editor-stat strong { font-family: var(--font-display); font-size: 27px; font-weight: 500; }
      .editor-stat span { display: block; font-size: 7px; color: var(--ink-muted); margin-top: 1px; }
      .editor-stat .bar { height: 4px; margin-top: 7px; }
      .draft-banner { display: flex; gap: 5px; align-items: center; font-size: 8px; color: var(--green); background: var(--green-soft); border-radius: 5px; padding: 6px 8px; margin-bottom: 9px; }
      .draft-banner button { margin-left: auto; border: 0; background: none; font-size: 7.5px; color: var(--red); cursor: pointer; text-decoration: underline; }
      .guidance { display: flex; gap: 8px; padding: 10px; background: var(--gold-soft); border-radius: 7px; margin-bottom: 11px; }
      .guidance-icon { width: 25px; height: 25px; border-radius: 50%; display: grid; place-items: center; background: var(--surface); color: var(--gold); flex: 0 0 auto; }
      .guidance strong { display: block; font-size: 8px; color: var(--gold); text-transform: uppercase; letter-spacing: .07em; }
      .guidance p { margin: 2px 0 0; font-size: 8.5px; line-height: 1.5; color: var(--ink-soft); }
      .writing-editor { width: 100%; min-height: 290px; border: 1px solid var(--line-strong); border-radius: 8px; background: var(--surface-2); padding: 14px; outline: 0; font-size: 16px; line-height: 2; resize: vertical; }
      .writing-editor:focus { border-color: var(--red); box-shadow: 0 0 0 2px var(--red-soft); }
      .writing-editor::placeholder { color: var(--ink-muted); font-family: var(--font-body); font-size: 11px; }
      .editor-tools { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 11px; flex-wrap: wrap; }
      .templates-card h2 { margin: 3px 0 0; font-size: 20px; font-weight: 500; }
      .template-mark { font-size: 31px; opacity: .1; }
      .template-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-top: 12px; }
      .template-grid button { text-align: left; border: 1px solid var(--line); border-radius: 7px; background: var(--surface-2); padding: 10px; cursor: pointer; color: var(--ink); }
      .template-grid button:hover { border-color: var(--red); }
      .template-level { font-size: 6px; color: var(--red); font-weight: 800; letter-spacing: .1em; }
      .template-grid strong { display: block; font-size: 8.5px; margin: 3px 0 4px; }
      .template-grid p { margin: 0; font-size: 9px; line-height: 1.55; color: var(--ink-muted); }
      .feedback-card { border-top: 2px solid var(--green); }
      .feedback-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 15px; margin-bottom: 15px; }
      .feedback-head h2 { margin: 2px 0 2px; font-size: 23px; font-weight: 500; }
      .feedback-head > .chip { font-size: 8px; }
      .feedback-head .row > div > p:last-child { margin: 0; font-size: 8px; color: var(--ink-muted); }
      .feedback-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
      .feedback-block { background: var(--surface-2); border-radius: 7px; padding: 9px; }
      .feedback-block > span { display: block; font-size: 7px; text-transform: uppercase; letter-spacing: .08em; color: var(--red); font-weight: 800; margin-bottom: 4px; }
      .feedback-block p { margin: 0; font-size: 8.5px; line-height: 1.55; color: var(--ink-soft); }
      .corrections { margin-top: 13px; }
      .correction-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 7px 0; border-bottom: 1px solid var(--line); font-size: 9px; }
      .correction-row .wrong { color: var(--red); }
      .correction-row .right { color: var(--green); }
      .correction-row small { flex-basis: 100%; font-size: 7.5px; color: var(--ink-muted); }
      .feedback-footer { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 12px; flex-wrap: wrap; }
      .local-note { display: flex; align-items: flex-start; gap: 4px; font-size: 7.5px; color: var(--gold); margin: 0; line-height: 1.5; }
      .history-card { margin-top: 0; }
      .history-card h2 { margin: 3px 0 0; font-size: 21px; font-weight: 500; }
      .history-row { width: 100%; display: flex; align-items: center; gap: 10px; background: none; border: 0; border-bottom: 1px solid var(--line); padding: 9px 0; text-align: left; cursor: pointer; color: var(--ink); }
      .history-row:last-child { border-bottom: 0; }
      .history-row div { flex: 1; min-width: 0; }
      .history-row strong { display: block; font-size: 9px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .history-row div span { display: block; font-size: 7.5px; color: var(--ink-muted); margin-top: 1px; }
      .history-score { font-family: var(--font-display); font-size: 17px; color: var(--gold); }
      .history-score.green { color: var(--green); }
      .history-row > app-icon { color: var(--ink-muted); }
      @media (max-width: 1050px) { .write-layout { grid-template-columns: 1fr; } .prompt-rail { position: static; display: grid; grid-template-columns: repeat(3, 1fr); } .rail-head { grid-column: span 3; } }
      @media (max-width: 780px) {
        .write-hero { grid-template-columns: 1fr; }
        .hero-write { border-left: 0; border-top: 1px solid rgba(255,255,255,.12); padding: 13px 0 0; }
        .prompt-rail { grid-template-columns: 1fr 1fr; }
        .rail-head { grid-column: span 2; }
        .editor-head { flex-direction: column; }
        .editor-stat { text-align: left; }
        .template-grid, .feedback-grid { grid-template-columns: 1fr; }
      }
      @media (max-width: 500px) { .prompt-rail { grid-template-columns: 1fr; } .rail-head { grid-column: span 1; } .feedback-head { flex-direction: column; } }
    `,
  ],
})
export class WritingPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly prompts = signal<WritingPrompt[]>([]);
  readonly selected = signal<WritingPrompt | null>(null);
  readonly level = signal<number | null>(null);
  readonly feedback = signal<any | null>(null);
  readonly submitting = signal(false);
  readonly history = signal<any[]>([]);
  readonly draftRestored = signal(false);
  readonly Math = Math;
  content = '';

  readonly filtered = () => this.prompts().filter((prompt) => this.level() === null || prompt.level === this.level());

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    try {
      const prompts = await firstValueFrom(this.api.get<WritingPrompt[]>('/writing/prompts'));
      this.prompts.set(prompts);
      if (this.auth.isAuthenticated()) {
        this.history.set(await firstValueFrom(this.api.get<any[]>('/writing/submissions')));
      }
      if (prompts.length) this.selectPrompt(prompts[0]);
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  setLevel(level: number | null): void {
    this.level.set(level);
    const visible = this.filtered();
    if (visible.length && !visible.some((prompt) => prompt.id === this.selected()?.id)) this.selectPrompt(visible[0]);
  }

  selectPrompt(prompt: WritingPrompt): void {
    this.selected.set(prompt);
    this.feedback.set(null);
    this.draftRestored.set(false);
    try {
      const draft = localStorage.getItem(this.draftKey(prompt.id));
      this.content = draft ?? '';
      this.draftRestored.set(!!draft);
    } catch {
      this.content = '';
    }
  }

  private draftKey(id: number): string {
    return `mandarin_writing_draft_${id}`;
  }

  onContentChange(value: string): void {
    const prompt = this.selected();
    if (!prompt) return;
    try {
      if (value.trim()) localStorage.setItem(this.draftKey(prompt.id), value);
      else localStorage.removeItem(this.draftKey(prompt.id));
    } catch {
      // noop
    }
  }

  clearDraft(): void {
    const prompt = this.selected();
    if (!prompt) return;
    this.content = '';
    this.draftRestored.set(false);
    try {
      localStorage.removeItem(this.draftKey(prompt.id));
    } catch {
      // noop
    }
  }

  charCount(): number {
    return (this.content.match(/[一-鿿]/g) || []).length;
  }

  lineCount(): number {
    return this.content ? this.content.split('\n').length : 0;
  }

  paragraphCount(): number {
    return this.content.split(/\n\s*\n/).filter((part) => part.trim()).length;
  }

  useTemplate(): void {
    this.applyTemplate('hsk3');
  }

  applyTemplate(level: string): void {
    const templates: Record<string, string> = {
      hsk3: '我认为……。\n因为……，所以……。\n虽然……，但是……。\n总的来说，……。',
      hsk4: '上个周末，我……。\n一开始……，后来……。\n通过这件事，我明白了……。',
      hsk5: '有人认为……，然而……。\n首先，……。其次，……。\n因此，我们应当……。',
      hsk6: '这一现象之所以值得关注，是因为……。\n固然……，但……。\n综上所述，……。',
    };
    this.content = this.content ? `${this.content}\n\n${templates[level]}` : templates[level];
    this.onContentChange(this.content);
    this.toast.show('Template inserted. Replace each ellipsis with your own content.', 'info');
  }

  async submit(): Promise<void> {
    const prompt = this.selected();
    if (!prompt || this.charCount() < 5) {
      this.toast.error('Write at least five Chinese characters before requesting feedback.');
      return;
    }
    this.submitting.set(true);
    this.feedback.set(null);
    try {
      const result = await firstValueFrom(
        this.api.post<any>('/writing/submissions', {
          prompt: prompt.prompt,
          content: this.content,
          level: prompt.level,
        })
      );
      this.feedback.set(result);
      if (this.auth.isAuthenticated()) this.history.update((items) => [result, ...items]);
      try { localStorage.removeItem(this.draftKey(prompt.id)); } catch { /* noop */ }
      this.draftRestored.set(false);
      this.toast.success(this.auth.isAuthenticated() ? `Feedback ready — ${result.score}/100.` : `Guest feedback ready — ${result.score}/100.`);
      setTimeout(() => document.getElementById('writing-feedback')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }

  async openSubmission(item: any): Promise<void> {
    this.content = item.content || '';
    this.feedback.set({
      score: item.score,
      provider: 'saved submission',
      character_count: item.word_count,
      feedback: item.feedback,
    });
    setTimeout(() => document.getElementById('writing-feedback')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }

  feedbackEntries(feedback: any): { key: string; label: string; value: string }[] {
    if (!feedback) return [];
    const labels: Record<string, string> = {
      grammar: 'Grammar', vocabulary: 'Vocabulary', structure: 'Structure',
      naturalness: 'Naturalness', coherence: 'Coherence', formality: 'Formality',
      summary: 'Summary',
    };
    return Object.entries(labels)
      .filter(([key]) => typeof feedback[key] === 'string' && feedback[key])
      .map(([key, label]) => ({ key, label, value: feedback[key] }));
  }

  providerLabel(provider: string): string {
    if (!provider) return 'automated review';
    if (provider.startsWith('local')) return 'local rubric · AI provider not configured';
    return `reviewed by ${provider}`;
  }
}
