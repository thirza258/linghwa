import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { ReadingPassage, Vocabulary } from '../../core/models';
import { SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import { EmptyStateComponent } from '../../shared/empty-state.component';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

interface Token { text: string; isWord: boolean; }

@Component({
  selector: 'app-reading',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent, PageHeaderComponent, EmptyStateComponent],
  template: `
    <app-page-header
      eyebrow="Reading academy · 阅读"
      title="Read at the edge of your level"
      subtitle="Graded passages, pinyin and translation toggles, clickable words, and comprehension checks."
    >
      <a class="btn btn-ghost" routerLink="/dictionary"><app-icon name="search" [size]="14" /> Dictionary</a>
    </app-page-header>

    <section class="read-hero">
      <div>
        <p class="eyebrow" style="color:#dfb48d">Progressive difficulty</p>
        <h2>Meaning first.<br />Dictionary second.</h2>
        <p>Read the passage once without aids. Then turn on Pinyin or translation only where meaning breaks. Tap a word for a definition without losing your place.</p>
      </div>
      <div class="hero-stats">
        <div><strong>{{ passages().length }}</strong><span>graded texts</span></div>
        <div><strong>{{ levels().length }}</strong><span>levels covered</span></div>
        <div><strong>{{ categories().length }}</strong><span>genres</span></div>
      </div>
    </section>

    @if (loading()) {
      <div class="read-layout"><div class="skeleton" style="height: 500px"></div><div class="skeleton" style="height: 500px"></div></div>
    } @else if (!passages().length) {
      <app-empty-state icon="book" title="No passages yet" body="Reading content will appear once the curriculum is seeded." />
    } @else {
      <div class="read-filters">
        <div class="level-filter">
          <button type="button" [class.active]="level() === null" (click)="setLevel(null)">All levels</button>
          @for (n of levels(); track n) { <button type="button" [class.active]="level() === n" (click)="setLevel(n)">{{ n === 0 ? 'Intro' : 'HSK ' + n }}</button> }
        </div>
        <select class="select compact" [ngModel]="category()" (ngModelChange)="setCategory($event)" aria-label="Reading category">
          <option value="all">All genres</option>
          @for (cat of categories(); track cat) { <option [value]="cat">{{ cat }}</option> }
        </select>
      </div>

      <div class="read-layout">
        <aside class="passage-list">
          <div class="list-head"><span class="eyebrow">Reading room</span><span class="text-xs muted">{{ filtered().length }} passages</span></div>
          @for (passage of filtered(); track passage.id) {
            <button class="passage-item" type="button" [class.active]="selected()?.id === passage.id" (click)="select(passage)">
              <div class="row-between"><span class="chip plain">HSK {{ passage.level }}</span><span class="text-xs muted">{{ passage.category }}</span></div>
              <strong>{{ passage.title }}</strong>
              <span class="hanzi">{{ passage.title_zh }}</span>
              <div class="passage-meta"><app-icon name="clock" [size]="10" /> {{ estimatedMinutes(passage) }} min · {{ passage.content_zh.length }} characters</div>
            </button>
          }
        </aside>

        @if (selected(); as p) {
          <article class="reader">
            <header class="reader-head">
              <div>
                <div class="row wrap"><span class="chip red">HSK {{ p.level }}</span><span class="chip plain">{{ p.category }}</span><span class="chip plain">{{ estimatedMinutes(p) }} min</span></div>
                <h1>{{ p.title }}</h1>
                <p class="reader-zh hanzi">{{ p.title_zh }}</p>
              </div>
              <div class="reader-controls">
                <button class="toggle-btn" type="button" [class.active]="showPinyin()" (click)="showPinyin.set(!showPinyin())">Pinyin</button>
                <button class="toggle-btn" type="button" [class.active]="showTranslation()" (click)="showTranslation.set(!showTranslation())">English</button>
                <button class="btn btn-primary btn-sm" type="button" (click)="play(p, 0.8)"><app-icon name="play" [size]="13" /> Read aloud</button>
                <button class="btn btn-ghost btn-sm" type="button" (click)="play(p, 0.58)">Slow</button>
              </div>
            </header>

            <div class="reader-body">
              <div class="passage-text hanzi">
                @for (token of tokens(p.content_zh); track $index) {
                  @if (token.isWord) {
                    <button type="button" class="word-token" [class.looked-up]="lookup()?.query === token.text" (click)="lookupWord(token.text)">{{ token.text }}</button>
                  } @else {
                    <span>{{ token.text }}</span>
                  }
                }
              </div>
              @if (showPinyin()) {
                <div class="pinyin-block">{{ p.content_pinyin }}</div>
              }
              @if (showTranslation()) {
                <div class="translation-block"><span class="label">Translation</span><p>{{ p.translation }}</p></div>
              }
              @if (!lookup()) {
                <p class="tap-hint"><app-icon name="search" [size]="11" /> Tap any Chinese word for a dictionary definition.</p>
              } @else {
                <div class="lookup-panel">
                  <div class="lookup-head">
                    <div><span class="lookup-hanzi hanzi">{{ lookup().vocabulary[0]?.simplified || lookup().query }}</span><span class="lookup-pinyin">{{ lookup().vocabulary[0]?.pinyin || '' }}</span></div>
                    <button class="icon-btn" type="button" (click)="lookup.set(null)" aria-label="Close definition"><app-icon name="x" [size]="14" /></button>
                  </div>
                  @if (lookup().vocabulary.length) {
                    <p class="lookup-meaning">{{ lookup().vocabulary[0]?.meanings?.en || 'Entry available' }}@if (lookup().vocabulary[0]?.meanings?.id) { <span> · {{ lookup().vocabulary[0].meanings.id }}</span>}</p>
                    @if (lookup().vocabulary[0].examples[0]; as ex) {
                      <p class="lookup-example hanzi">{{ ex.zh }}</p>
                      <p class="lookup-example-en">{{ ex.en }}</p>
                    }
                    <a class="lookup-link" routerLink="/vocabulary">Open full entry <app-icon name="arrow-right" [size]="10" /></a>
                  } @else {
                    <p class="lookup-meaning">No dictionary entry in the seeded corpus. Try a single character or another word.</p>
                    <a class="lookup-link" [routerLink]="['/dictionary']" [queryParams]="{ q: lookup().query }">Search dictionary <app-icon name="arrow-right" [size]="10" /></a>
                  }
                </div>
              }
            </div>

            <section class="comprehension">
              <div class="section-head"><div><p class="eyebrow">Comprehension</p><h2>Check the meaning</h2></div><span class="text-xs muted">{{ answeredCount(p) }} / {{ p.questions.length }} answered</span></div>
              @for (question of p.questions; track question.prompt; let qi = $index) {
                <div class="question">
                  <p class="question-text"><span>{{ qi + 1 }}</span>{{ question.prompt }}</p>
                  <div class="question-options">
                    @for (option of question.options; track option; let oi = $index) {
                      @let chosen = answers()[p.id + '-' + qi];
                      <button
                        type="button"
                        [class.selected]="chosen === letter(oi)"
                        [class.correct]="chosen && letter(oi) === question.answer"
                        [class.wrong]="chosen === letter(oi) && letter(oi) !== question.answer"
                        (click)="answer(p.id, qi, letter(oi))"
                        [disabled]="!!chosen"
                      >
                        <span>{{ letter(oi) }}</span>{{ option }}
                      </button>
                    }
                  </div>
                  @if (answers()[p.id + '-' + qi]) {
                    <p class="question-feedback" [class.correct]="answers()[p.id + '-' + qi] === question.answer">
                      <app-icon [name]="answers()[p.id + '-' + qi] === question.answer ? 'check' : 'alert'" [size]="12" />
                      {{ answers()[p.id + '-' + qi] === question.answer ? 'Correct.' : 'The correct answer is ' + question.answer + '.' }} {{ question.explanation }}
                    </p>
                  }
                </div>
              }
            </section>

            <footer class="reader-foot">
              <button class="btn btn-ghost btn-sm" type="button" (click)="resetAnswers(p)"><app-icon name="rotate" [size]="12" /> Try questions again</button>
              <a class="btn btn-primary btn-sm" routerLink="/writing">Write about this passage <app-icon name="pen" [size]="12" /></a>
            </footer>
          </article>
        }
      </div>
    }
  `,
  styles: [
    `
      .read-hero { display: flex; justify-content: space-between; gap: 30px; align-items: center; background: #26221d; color: #f3e8d8; border-radius: 16px; padding: 26px 28px; margin-bottom: 22px; }
      .read-hero h2 { color: #fff6e9; font-size: clamp(28px, 3.4vw, 40px); font-weight: 500; letter-spacing: -.04em; margin: 6px 0 8px; }
      .read-hero > div > p:last-child { font-size: 10.5px; line-height: 1.7; color: #a99b89; max-width: 600px; margin: 0; }
      .hero-stats { display: flex; gap: 24px; flex: 0 0 auto; }
      .hero-stats div { text-align: center; }
      .hero-stats strong { display: block; font-family: var(--font-display); font-size: 26px; font-weight: 500; color: #e8d2b5; }
      .hero-stats span { display: block; font-size: 7px; color: #8f8271; text-transform: uppercase; letter-spacing: .08em; }
      .read-filters { display: flex; align-items: center; justify-content: space-between; gap: 15px; margin-bottom: 15px; flex-wrap: wrap; }
      .level-filter { display: flex; gap: 3px; flex-wrap: wrap; }
      .level-filter button { border: 1px solid var(--line); background: var(--surface); color: var(--ink-muted); border-radius: 99px; padding: 5px 10px; font-size: 8px; cursor: pointer; }
      .level-filter button.active { border-color: var(--red); color: var(--red); background: var(--red-soft); }
      .select.compact { min-height: 33px; padding: 6px 30px 6px 9px; font-size: 9px; width: 130px; background-position: calc(100% - 14px) 13px, calc(100% - 9px) 13px; }
      .read-layout { display: grid; grid-template-columns: 275px minmax(0, 1fr); gap: 15px; align-items: start; }
      .passage-list { display: flex; flex-direction: column; gap: 6px; position: sticky; top: calc(var(--header) + 16px); }
      .list-head { display: flex; justify-content: space-between; align-items: center; padding: 4px 3px 8px; }
      .list-head .eyebrow { margin: 0; }
      .passage-item { border: 1px solid var(--line); border-radius: 9px; background: var(--surface); padding: 11px 12px; text-align: left; cursor: pointer; color: var(--ink); }
      .passage-item:hover { border-color: var(--line-strong); }
      .passage-item.active { border-color: var(--red); box-shadow: inset 2px 0 0 var(--red); }
      .passage-item .chip { font-size: 6.5px; padding: 2px 5px; }
      .passage-item > strong { display: block; font-family: var(--font-display); font-size: 14px; font-weight: 500; margin: 7px 0 1px; }
      .passage-item > span.hanzi { display: block; font-size: 9px; color: var(--red); }
      .passage-meta { display: flex; align-items: center; gap: 4px; font-size: 7px; color: var(--ink-muted); margin-top: 6px; }
      .reader { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
      .reader-head { display: flex; justify-content: space-between; gap: 20px; padding: 22px 25px; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
      .reader-head h1 { font-size: clamp(25px, 3.4vw, 36px); font-weight: 500; letter-spacing: -.03em; margin: 9px 0 1px; }
      .reader-zh { margin: 0; color: var(--red); font-size: 13px; }
      .reader-controls { display: flex; gap: 5px; align-items: center; flex-wrap: wrap; align-self: flex-start; }
      .toggle-btn { border: 1px solid var(--line-strong); background: var(--surface); border-radius: 5px; padding: 5px 8px; font-size: 7.5px; text-transform: uppercase; letter-spacing: .06em; font-weight: 800; color: var(--ink-muted); cursor: pointer; }
      .toggle-btn.active { background: var(--red-soft); color: var(--red); border-color: transparent; }
      .reader-body { padding: 25px; }
      .passage-text { font-size: 17px; line-height: 2; color: var(--ink); letter-spacing: .01em; }
      .word-token { border: 0; background: none; padding: 0; font-family: var(--font-hanzi); font-size: inherit; color: inherit; line-height: inherit; cursor: pointer; border-bottom: 1px solid transparent; }
      .word-token:hover { color: var(--red); border-bottom-color: var(--red); background: var(--red-soft); }
      .word-token.looked-up { color: var(--red); border-bottom-color: var(--red); background: var(--red-soft); }
      .pinyin-block { margin-top: 17px; padding: 12px 14px; background: var(--surface-2); border-radius: 7px; font-size: 11px; line-height: 1.9; color: var(--red); letter-spacing: .015em; }
      .translation-block { margin-top: 13px; border-left: 2px solid var(--line-strong); padding-left: 13px; }
      .translation-block p { margin: 4px 0 0; font-size: 11px; line-height: 1.8; color: var(--ink-muted); }
      .tap-hint { display: flex; align-items: center; gap: 4px; font-size: 8px; color: var(--ink-muted); margin: 16px 0 0; }
      .lookup-panel { margin-top: 16px; border: 1px solid color-mix(in srgb, var(--red) 25%, var(--line)); border-radius: 9px; padding: 13px; background: var(--surface-2); }
      .lookup-head { display: flex; justify-content: space-between; align-items: flex-start; }
      .lookup-hanzi { font-size: 27px; line-height: 1; }
      .lookup-pinyin { display: block; font-size: 9px; color: var(--red); margin-top: 3px; }
      .lookup-head .icon-btn { width: 26px; height: 26px; }
      .lookup-meaning { font-size: 11px; font-weight: 600; margin: 9px 0 0; }
      .lookup-example { font-size: 10px; margin: 6px 0 0; }
      .lookup-example-en { font-size: 8px; color: var(--ink-muted); margin: 1px 0 0; }
      .lookup-link { display: inline-flex; align-items: center; gap: 3px; color: var(--red); font-size: 8px; font-weight: 700; text-decoration: none; margin-top: 8px; }
      .comprehension { padding: 23px 25px; border-top: 1px solid var(--line); background: var(--surface-2); }
      .comprehension h2 { margin: 3px 0 0; font-size: 24px; font-weight: 500; }
      .question { background: var(--surface); border: 1px solid var(--line); border-radius: 8px; padding: 13px; margin-bottom: 7px; }
      .question-text { font-size: 10.5px; font-weight: 600; margin: 0 0 9px; }
      .question-text span { display: inline-grid; place-items: center; width: 17px; height: 17px; background: var(--red-soft); color: var(--red); border-radius: 50%; font-size: 7px; margin-right: 6px; }
      .question-options { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; }
      .question-options button { display: flex; gap: 6px; align-items: center; border: 1px solid var(--line); background: var(--surface-2); border-radius: 5px; padding: 6px 8px; font-size: 9px; color: var(--ink-soft); text-align: left; cursor: pointer; }
      .question-options button:hover:not(:disabled) { border-color: var(--red); }
      .question-options button > span { font-size: 7px; font-weight: 800; color: var(--ink-muted); }
      .question-options button.selected { border-color: var(--red); }
      .question-options button.correct { border-color: var(--green); background: var(--green-soft); color: var(--green); }
      .question-options button.wrong { border-color: var(--red); background: var(--red-soft); color: var(--red); }
      .question-feedback { display: flex; gap: 5px; align-items: flex-start; font-size: 8.5px; line-height: 1.5; color: var(--red); margin: 7px 0 0; }
      .question-feedback.correct { color: var(--green); }
      .reader-foot { display: flex; justify-content: space-between; gap: 9px; padding: 14px 25px; border-top: 1px solid var(--line); flex-wrap: wrap; }
      @media (max-width: 1050px) { .read-layout { grid-template-columns: 1fr; } .passage-list { position: static; display: grid; grid-template-columns: repeat(3, 1fr); } .list-head { grid-column: span 3; } }
      @media (max-width: 800px) { .read-hero { flex-direction: column; align-items: flex-start; } .hero-stats { width: 100%; justify-content: space-around; } .passage-list { grid-template-columns: 1fr 1fr; } .list-head { grid-column: span 2; } }
      @media (max-width: 550px) { .passage-list { grid-template-columns: 1fr; } .list-head { grid-column: span 1; } .question-options { grid-template-columns: 1fr; } .passage-text { font-size: 15px; } .reader-head, .reader-body, .comprehension { padding: 18px; } }
    `,
  ],
})
export class ReadingPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly speech = inject(SpeechService);
  private readonly toast = inject(ToastService);

  readonly passages = signal<ReadingPassage[]>([]);
  readonly loading = signal(true);
  readonly selected = signal<ReadingPassage | null>(null);
  readonly level = signal<number | null>(null);
  readonly category = signal('all');
  readonly showPinyin = signal(false);
  readonly showTranslation = signal(false);
  readonly lookup = signal<any | null>(null);
  readonly answers = signal<Record<string, string>>({});

  private vocabularyWords: string[] = [];

  readonly filtered = computed(() =>
    this.passages().filter((passage) =>
      (this.level() === null || passage.level === this.level()) &&
      (this.category() === 'all' || passage.category === this.category())
    )
  );

  readonly levels = computed(() => [...new Set(this.passages().map((passage) => passage.level))].sort((a, b) => a - b));
  readonly categories = computed(() => [...new Set(this.passages().map((passage) => passage.category))]);

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const [passages, vocabulary] = await Promise.all([
        firstValueFrom(this.api.get<ReadingPassage[]>('/reading')),
        firstValueFrom(this.api.get<{ items: Vocabulary[] }>('/vocabulary', { page_size: 100 })),
      ]);
      this.passages.set(passages);
      this.vocabularyWords = vocabulary.items
        .map((word) => word.simplified)
        .filter(Boolean)
        .sort((a, b) => b.length - a.length);
      if (passages.length) this.selected.set(passages[0]);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  setLevel(level: number | null): void {
    this.level.set(level);
    this.ensureSelection();
  }

  setCategory(category: string): void {
    this.category.set(category);
    this.ensureSelection();
  }

  ensureSelection(): void {
    const visible = this.filtered();
    if (visible.length && !visible.some((passage) => passage.id === this.selected()?.id)) {
      this.selected.set(visible[0]);
      this.lookup.set(null);
    }
  }

  select(passage: ReadingPassage): void {
    this.selected.set(passage);
    this.lookup.set(null);
    this.showPinyin.set(false);
    this.showTranslation.set(false);
  }

  tokens(text: string): Token[] {
    const chars = Array.from(text);
    const tokens: Token[] = [];
    let i = 0;
    while (i < chars.length) {
      const char = chars[i];
      if (!/[一-鿿]/.test(char)) {
        tokens.push({ text: char, isWord: false });
        i++;
        continue;
      }
      const match = this.vocabularyWords.find((word) => {
        const wordChars = Array.from(word);
        return chars.slice(i, i + wordChars.length).join('') === word;
      });
      if (match) {
        tokens.push({ text: match, isWord: true });
        i += Array.from(match).length;
      } else {
        tokens.push({ text: char, isWord: true });
        i++;
      }
    }
    return tokens;
  }

  async lookupWord(word: string): Promise<void> {
    try {
      this.lookup.set(await firstValueFrom(this.api.get<any>('/dictionary', { q: word })));
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  play(passage: ReadingPassage, rate: number): void {
    this.speech.speak(passage.content_zh, rate).catch((error) => this.toast.error(error.message));
  }

  estimatedMinutes(passage: ReadingPassage): number {
    return Math.max(1, Math.round(Array.from(passage.content_zh).length / 80));
  }

  letter(index: number): string {
    return String.fromCharCode(65 + index);
  }

  answer(passageId: number, questionIndex: number, value: string): void {
    const key = `${passageId}-${questionIndex}`;
    if (this.answers()[key]) return;
    this.answers.update((answers) => ({ ...answers, [key]: value }));
  }

  answeredCount(passage: ReadingPassage): number {
    return passage.questions.filter((_, index) => this.answers()[`${passage.id}-${index}`]).length;
  }

  resetAnswers(passage: ReadingPassage): void {
    const next = { ...this.answers() };
    passage.questions.forEach((_, index) => delete next[`${passage.id}-${index}`]);
    this.answers.set(next);
  }
}
