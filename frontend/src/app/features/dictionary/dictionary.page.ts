import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { Character, GrammarPoint, Vocabulary } from '../../core/models';
import { SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import { EmptyStateComponent } from '../../shared/empty-state.component';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-dictionary',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent, EmptyStateComponent],
  template: `
    <div class="dict-head">
      <p class="eyebrow">Integrated dictionary</p>
      <h1>Find the word,<br /><span class="serif red">understand the system.</span></h1>
      <p class="lead">Search by Hanzi, Pinyin, English, or Indonesian. Every result connects to pronunciation, characters, grammar, and HSK level.</p>
      <form class="hero-search" (submit)="searchNow($event)">
        <app-icon name="search" [size]="21" />
        <input [(ngModel)]="query" name="q" placeholder="Try 学习, xuexi, study, or belajar…" autocomplete="off" />
        @if (query) { <button type="button" class="clear" (click)="clear()" aria-label="Clear search"><app-icon name="x" [size]="15" /></button> }
        <button class="btn btn-primary" type="submit">Search <app-icon name="arrow-right" [size]="14" /></button>
      </form>
      <div class="suggestions">
        <span class="muted text-xs">Try:</span>
        @for (suggestion of suggestions; track suggestion) {
          <button type="button" class="suggestion" (click)="search(suggestion)">{{ suggestion }}</button>
        }
      </div>
    </div>

    @if (loading()) {
      <div class="stack">
        <div class="skeleton" style="height: 120px"></div>
        <div class="skeleton" style="height: 200px"></div>
      </div>
    } @else if (searched()) {
      <div class="result-summary">
        <span class="muted">Results for</span>
        <strong>“{{ result()?.query }}”</strong>
        <span class="text-xs muted">{{ count() }} match{{ count() === 1 ? '' : 'es' }}</span>
      </div>

      @if (!count()) {
        <app-empty-state icon="search" title="No entry found" body="The dictionary covers the seeded HSK corpus. Try a shorter Hanzi, a Pinyin syllable without tones, or an English keyword.">
          <button class="btn btn-ghost btn-sm mt-3" type="button" (click)="search('学')">Start with 学</button>
        </app-empty-state>
      } @else {
        @if (result()?.vocabulary?.length) {
          <section class="result-section">
            <div class="section-head"><div><p class="eyebrow">Vocabulary</p><h2>Words</h2></div><span class="text-xs muted">{{ result().vocabulary.length }} shown</span></div>
            <div class="dict-vocab-list">
              @for (word of result().vocabulary; track word.id) {
                <article class="dict-vocab">
                  <div class="dict-word-main">
                    <div class="row">
                      <span class="dict-hanzi hanzi">{{ word.simplified }}</span>
                      @if (word.traditional && word.traditional !== word.simplified) { <span class="dict-trad hanzi">{{ word.traditional }}</span> }
                      <button class="speak" type="button" (click)="speak(word.simplified)"><app-icon name="volume" [size]="15" /></button>
                    </div>
                    <span class="dict-pinyin">{{ word.pinyin }}</span>
                  </div>
                  <div class="dict-def">
                    <p><strong>EN</strong> {{ word.meanings.en }}</p>
                    @if (word.meanings.id) { <p><strong>ID</strong> {{ word.meanings.id }}</p> }
                    <div class="row wrap">
                      <span class="tag">HSK {{ word.hsk_level }}</span>
                      <span class="tag">{{ word.part_of_speech }}</span>
                      <span class="tag">{{ word.category }}</span>
                      @if (word.measure_word) { <span class="tag">量 {{ word.measure_word }}</span> }
                    </div>
                  </div>
                  @if (word.examples[0]; as ex) {
                    <div class="dict-example">
                      <p class="hanzi">{{ ex.zh }}</p>
                      <span>{{ ex.en }}</span>
                    </div>
                  }
                  <a class="dict-link" routerLink="/vocabulary">Open in vocabulary <app-icon name="arrow-right" [size]="11" /></a>
                </article>
              }
            </div>
          </section>
        }

        @if (result()?.characters?.length) {
          <section class="result-section">
            <div class="section-head"><div><p class="eyebrow">Character academy</p><h2>Characters</h2></div></div>
            <div class="char-results">
              @for (char of result().characters; track char.id) {
                <a class="char-result" [routerLink]="['/characters', char.character]">
                  <span class="char-box hanzi">{{ char.character }}</span>
                  <div><strong>{{ char.pinyin }}</strong><span>{{ char.meaning_en }}</span><small>{{ char.stroke_count }} strokes · radical {{ char.radical }}</small></div>
                  <app-icon name="arrow-right" [size]="13" />
                </a>
              }
            </div>
          </section>
        }

        @if (result()?.grammar?.length) {
          <section class="result-section">
            <div class="section-head"><div><p class="eyebrow">Grammar academy</p><h2>Grammar points</h2></div></div>
            <div class="grammar-results">
              @for (point of result().grammar; track point.id) {
                <a class="grammar-result" [routerLink]="['/grammar', point.id]">
                  <span class="grammar-level">HSK {{ point.level }}</span>
                  <div><strong>{{ point.title }}</strong><span class="hanzi">{{ point.title_zh }}</span><p>{{ point.structure }}</p></div>
                  <app-icon name="arrow-right" [size]="13" />
                </a>
              }
            </div>
          </section>
        }
      }
    } @else {
      <section class="discover">
        <div class="discover-main">
          <p class="eyebrow">Featured words</p>
          <h2>Start with the language<br />you meet every day.</h2>
          <div class="featured-grid">
            @for (word of featured(); track word.id) {
              <button class="featured-word" type="button" (click)="search(word.simplified)">
                <div class="row-between"><span class="hanzi">{{ word.simplified }}</span><app-icon name="volume" [size]="13" /></div>
                <strong>{{ word.pinyin }}</strong>
                <span>{{ word.meanings.en }}</span>
              </button>
            }
          </div>
        </div>
        <aside class="discover-side">
          <div class="mini-panel">
            <p class="eyebrow">Search syntax</p>
            <div class="syntax"><span class="hanzi">学习</span><p>Exact Hanzi entry</p></div>
            <div class="syntax"><span>xuéxí</span><p>Pinyin, with or without tones</p></div>
            <div class="syntax"><span>study</span><p>English definition</p></div>
            <div class="syntax"><span>belajar</span><p>Indonesian definition</p></div>
          </div>
          <div class="mini-panel warm">
            <p class="eyebrow">Click-to-translate</p>
            <h3>Reading room</h3>
            <p>Read graded passages and tap any word to bring the dictionary alongside the text.</p>
            <a class="btn btn-primary btn-sm" routerLink="/reading">Open reading academy <app-icon name="arrow-right" [size]="12" /></a>
          </div>
        </aside>
      </section>
    }
  `,
  styles: [
    `
      .dict-head { max-width: 850px; margin-bottom: 30px; }
      .dict-head h1 { font-size: clamp(39px, 5vw, 62px); font-weight: 500; letter-spacing: -.05em; margin: 11px 0 15px; line-height: 1.03; }
      .dict-head h1 .serif { font-style: italic; }
      .dict-head .lead { max-width: 680px; color: var(--ink-soft); font-size: 13px; line-height: 1.7; }
      .hero-search { display: flex; align-items: center; gap: 11px; margin-top: 22px; background: var(--surface); border: 1px solid var(--line-strong); border-radius: 12px; padding: 7px 7px 7px 15px; box-shadow: var(--shadow-sm); color: var(--ink-muted); max-width: 760px; }
      .hero-search:focus-within { border-color: var(--red); box-shadow: 0 0 0 3px var(--red-soft); }
      .hero-search input { flex: 1; border: 0; outline: 0; background: none; font-size: 14px; color: var(--ink); min-width: 0; }
      .hero-search input::placeholder { color: var(--ink-muted); }
      .clear { border: 0; background: none; color: var(--ink-muted); cursor: pointer; display: grid; place-items: center; }
      .hero-search .btn { min-height: 40px; }
      .suggestions { display: flex; gap: 6px; align-items: center; margin-top: 12px; flex-wrap: wrap; }
      .suggestion { border: 1px solid var(--line); background: var(--surface); border-radius: 99px; padding: 4px 10px; font-size: 9px; color: var(--ink-soft); cursor: pointer; }
      .suggestion:hover { border-color: var(--red); color: var(--red); }
      .result-summary { display: flex; align-items: baseline; gap: 7px; margin-bottom: 22px; font-size: 12px; }
      .result-summary strong { font-family: var(--font-display); font-size: 22px; font-weight: 500; }
      .result-section { margin-bottom: 32px; }
      .dict-vocab-list { display: flex; flex-direction: column; gap: 8px; }
      .dict-vocab { display: grid; grid-template-columns: 150px 1fr 1fr auto; gap: 20px; align-items: center; background: var(--surface); border: 1px solid var(--line); border-radius: 11px; padding: 16px 19px; }
      .dict-hanzi { font-size: 29px; line-height: 1; }
      .dict-trad { font-size: 12px; color: var(--ink-muted); }
      .dict-pinyin { display: block; color: var(--red); font-size: 10px; margin-top: 5px; }
      .speak { border: 0; background: none; color: var(--red); opacity: .6; cursor: pointer; display: grid; place-items: center; }
      .speak:hover { opacity: 1; }
      .dict-def p { margin: 0 0 3px; font-size: 10.5px; color: var(--ink-soft); }
      .dict-def p strong { font-size: 7px; color: var(--red); background: var(--red-soft); padding: 1px 4px; border-radius: 3px; margin-right: 3px; }
      .dict-def .row { margin-top: 6px; gap: 4px; }
      .dict-def .tag { font-size: 7.5px; padding: 2px 6px; }
      .dict-example { border-left: 2px solid var(--line); padding-left: 11px; }
      .dict-example p { margin: 0; font-size: 11px; }
      .dict-example span { display: block; font-size: 8.5px; color: var(--ink-muted); margin-top: 2px; line-height: 1.5; }
      .dict-link { font-size: 8px; color: var(--ink-muted); text-decoration: none; display: flex; align-items: center; gap: 3px; white-space: nowrap; }
      .dict-link:hover { color: var(--red); }
      .char-results { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; }
      .char-result { display: flex; align-items: center; gap: 11px; background: var(--surface); border: 1px solid var(--line); border-radius: 9px; padding: 10px; text-decoration: none; }
      .char-result:hover { border-color: var(--red); }
      .char-box { width: 47px; height: 47px; border: 1px solid var(--line); border-radius: 6px; display: grid; place-items: center; font-size: 27px; flex: 0 0 auto; }
      .char-result div { flex: 1; min-width: 0; }
      .char-result strong { display: block; font-size: 9px; color: var(--red); }
      .char-result span { display: block; font-size: 9.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .char-result small { display: block; font-size: 7.5px; color: var(--ink-muted); margin-top: 2px; }
      .char-result > app-icon { color: var(--ink-muted); }
      .grammar-results { display: grid; grid-template-columns: repeat(2, 1fr); gap: 9px; }
      .grammar-result { display: flex; gap: 11px; align-items: flex-start; border: 1px solid var(--line); background: var(--surface); border-radius: 9px; padding: 13px; text-decoration: none; }
      .grammar-result:hover { border-color: var(--red); }
      .grammar-level { font-size: 7px; color: var(--red); font-weight: 800; background: var(--red-soft); padding: 3px 5px; border-radius: 4px; white-space: nowrap; }
      .grammar-result div { flex: 1; }
      .grammar-result strong { display: block; font-size: 10px; }
      .grammar-result span { display: block; font-size: 9px; color: var(--red); margin-top: 1px; }
      .grammar-result p { margin: 4px 0 0; font-size: 8.5px; color: var(--ink-muted); line-height: 1.5; }
      .grammar-result > app-icon { color: var(--ink-muted); }
      .discover { display: grid; grid-template-columns: 1fr 300px; gap: 24px; align-items: start; }
      .discover-main { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 28px; }
      .discover-main h2 { font-size: 31px; font-weight: 500; letter-spacing: -.03em; margin: 5px 0 20px; }
      .featured-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; }
      .featured-word { border: 1px solid var(--line); background: var(--surface-2); border-radius: 9px; padding: 13px; text-align: left; cursor: pointer; }
      .featured-word:hover { border-color: var(--red); }
      .featured-word .hanzi { font-size: 25px; }
      .featured-word app-icon { color: var(--red); opacity: .5; }
      .featured-word strong { display: block; font-size: 9px; color: var(--red); margin-top: 4px; }
      .featured-word span { display: block; font-size: 8.5px; color: var(--ink-muted); margin-top: 2px; }
      .discover-side { display: flex; flex-direction: column; gap: 12px; }
      .mini-panel { border: 1px solid var(--line); border-radius: 12px; background: var(--surface); padding: 18px; }
      .syntax { display: flex; align-items: center; gap: 9px; padding: 7px 0; border-bottom: 1px solid var(--line); }
      .syntax:last-child { border-bottom: 0; }
      .syntax > span { width: 58px; flex: 0 0 auto; font-size: 11px; font-weight: 600; color: var(--red); }
      .syntax p { margin: 0; font-size: 8.5px; color: var(--ink-muted); }
      .mini-panel.warm { background: linear-gradient(150deg, var(--red-soft), var(--surface)); }
      .mini-panel.warm h3 { font-size: 18px; font-weight: 500; margin: 5px 0 6px; }
      .mini-panel.warm > p:not(.eyebrow) { font-size: 9px; color: var(--ink-muted); line-height: 1.55; }
      @media (max-width: 1050px) { .dict-vocab { grid-template-columns: 120px 1fr 1fr; } .dict-link { display: none; } .discover { grid-template-columns: 1fr; } .discover-side { display: grid; grid-template-columns: 1fr 1fr; } }
      @media (max-width: 760px) {
        .dict-vocab { grid-template-columns: 1fr; gap: 10px; }
        .dict-example { display: none; }
        .char-results, .grammar-results, .featured-grid { grid-template-columns: 1fr 1fr; }
        .discover-side { grid-template-columns: 1fr; }
        .hero-search { padding-left: 11px; }
        .hero-search .btn { padding: 8px 11px; font-size: 10px; }
      }
      @media (max-width: 480px) {
        .char-results, .grammar-results, .featured-grid { grid-template-columns: 1fr; }
      }
    `,
  ],
})
export class DictionaryPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly speech = inject(SpeechService);
  private readonly toast = inject(ToastService);
  private timer?: ReturnType<typeof setTimeout>;

  readonly result = signal<any | null>(null);
  readonly loading = signal(false);
  readonly searched = signal(false);
  readonly featured = signal<Vocabulary[]>([]);
  query = '';
  readonly suggestions = ['学', '你好', 'xuexi', 'study', '所以', 'belajar', '把'];

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const q = params.get('q');
      if (q) {
        this.query = q;
        void this.runSearch(q);
      } else {
        this.searched.set(false);
        this.result.set(null);
      }
    });
    void firstValueFrom(this.api.get<{ items: Vocabulary[] }>('/vocabulary', { level: 1, page_size: 6 }))
      .then((response) => this.featured.set(response.items))
      .catch(() => undefined);
  }

  searchNow(event: Event): void {
    event.preventDefault();
    if (!this.query.trim()) return;
    void this.search(this.query.trim());
  }

  search(value: string): void {
    this.query = value;
    void firstValueFrom(this.api.get<any>('/dictionary', { q: value }))
      .then((result) => {
        this.result.set(result);
        this.searched.set(true);
      })
      .catch((error) => this.toast.error(errorMessage(error)));
  }

  async runSearch(value: string): Promise<void> {
    this.loading.set(true);
    try {
      this.result.set(await firstValueFrom(this.api.get<any>('/dictionary', { q: value })));
      this.searched.set(true);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  count(): number {
    const result = this.result();
    return (result?.vocabulary?.length ?? 0) + (result?.characters?.length ?? 0) + (result?.grammar?.length ?? 0);
  }

  clear(): void {
    this.query = '';
    this.searched.set(false);
    this.result.set(null);
  }

  speak(text: string): void {
    this.speech.speak(text).catch((error) => this.toast.error(error.message));
  }
}