import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { Character } from '../../core/models';
import { SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import { EmptyStateComponent } from '../../shared/empty-state.component';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

@Component({
  selector: 'app-characters',
  standalone: true,
  imports: [RouterLink, FormsModule, IconComponent, PageHeaderComponent, EmptyStateComponent],
  template: `
    <app-page-header
      eyebrow="Character academy · 汉字"
      title="Read the logic inside Hanzi"
      subtitle="Radicals, components, stroke order, and simplified–traditional relationships. Each character has a dedicated study page."
    >
      <a class="btn btn-ghost" routerLink="/dictionary"><app-icon name="search" [size]="14" /> Dictionary</a>
    </app-page-header>

    <section class="character-hero">
      <div class="hero-copy">
        <p class="eyebrow" style="color:#e2b58e">Not 3,000 random pictures</p>
        <h2>Characters are built<br />from reusable parts.</h2>
        <p>Learn a radical, meet it in ten characters, and the writing system becomes a network rather than a memory test.</p>
        <div class="hero-stats">
          <div><strong>{{ characters().length }}</strong><span>characters seeded</span></div>
          <div><strong>{{ radicalCount() }}</strong><span>radicals in the set</span></div>
          <div><strong>{{ avgStrokes() }}</strong><span>average strokes</span></div>
        </div>
      </div>
      <div class="component-demo" aria-hidden="true">
        <div class="watermark">木</div>
        <div class="component-flow">
          <span class="component hanzi">木</span><span class="plus">+</span><span class="component hanzi">木</span><span class="plus">+</span><span class="component hanzi">木</span>
          <span class="arrow">→</span>
          <span class="result hanzi">森</span>
        </div>
        <p>木 mù (wood) · 森 sēn (forest)</p>
        <span class="demo-note">Components carry meaning and sound.</span>
      </div>
    </section>

    <div class="char-toolbar">
      <div class="tabs">
        <button class="tab" [class.active]="level() === null" (click)="level.set(null)">All characters</button>
        @for (n of [0,1,2,3,4,5,6]; track n) {
          <button class="tab" [class.active]="level() === n" (click)="level.set(n)">{{ n === 0 ? 'Intro' : 'HSK ' + n }}</button>
        }
      </div>
      <label class="search-box">
        <app-icon name="search" [size]="14" />
        <input [ngModel]="search()" (ngModelChange)="search.set($event)" placeholder="Search Hanzi, Pinyin, or radical…" />
      </label>
    </div>

    @if (loading()) {
      <div class="char-grid">
        @for (i of [1,2,3,4,5,6,7,8]; track i) { <div class="skeleton" style="height: 160px"></div> }
      </div>
    } @else if (!filtered().length) {
      <app-empty-state icon="languages" title="No characters found" body="Try a different level, Hanzi, Pinyin, or radical." />
    } @else {
      <div class="char-grid">
        @for (char of filtered(); track char.id) {
          <a class="char-card" [routerLink]="['/characters', char.character]">
            <div class="char-top">
              <span class="char-glyph hanzi">{{ char.character }}</span>
              <button class="speak-btn" type="button" (click)="speak(char.character, $event)" aria-label="Play pronunciation"><app-icon name="volume" [size]="14" /></button>
            </div>
            <div class="char-info">
              <strong>{{ char.pinyin }}</strong>
              <span>{{ char.meaning_en }}</span>
              <div class="char-facts">
                <span><em>RS</em>{{ char.radical }}</span>
                <span><em>ST</em>{{ char.stroke_count }}</span>
                @if (char.traditional !== char.character) { <span class="hanzi"><em>繁</em>{{ char.traditional }}</span> }
              </div>
            </div>
            <div class="char-open"><app-icon name="arrow-right" [size]="12" /></div>
          </a>
        }
      </div>
    }

    <section class="radical-section">
      <div class="section-head"><div><p class="eyebrow">Radical reference</p><h2>Learn once, recognise often.</h2></div><span class="text-xs muted">{{ radicals().length }} radicals</span></div>
      <div class="radical-strip">
        @for (radical of radicals(); track radical.id) {
          <div class="radical-item">
            <span class="hanzi">{{ radical.radical }}</span>
            <div><strong>{{ radical.pinyin }}</strong><span>{{ radical.meaning }}</span></div>
            @if (radical.variants?.length) { <em class="hanzi">{{ radical.variants.join(' ') }}</em> }
          </div>
        }
      </div>
    </section>
  `,
  styles: [
    `
      .character-hero { display: grid; grid-template-columns: 1.1fr .9fr; gap: 30px; background: #26221d; color: #f3e8d8; border-radius: 16px; padding: 30px; margin-bottom: 23px; align-items: center; position: relative; overflow: hidden; }
      .character-hero h2 { color: #fff6e9; font-size: clamp(29px, 3.5vw, 41px); font-weight: 500; letter-spacing: -.04em; margin: 7px 0 10px; }
      .hero-copy > p:last-child { margin: 0; font-size: 10.5px; line-height: 1.7; color: #a99b89; max-width: 460px; }
      .hero-stats { display: flex; gap: 27px; margin-top: 23px; }
      .hero-stats strong { display: block; font-family: var(--font-display); font-size: 25px; font-weight: 500; }
      .hero-stats span { display: block; font-size: 7.5px; color: #8f8271; letter-spacing: .07em; text-transform: uppercase; }
      .component-demo { border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.035); border-radius: 12px; padding: 20px; position: relative; overflow: hidden; }
      .watermark { position: absolute; right: -12px; bottom: -45px; font-family: var(--font-hanzi); font-size: 155px; color: #fff; opacity: .035; }
      .component-flow { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; position: relative; z-index: 1; }
      .component { width: 44px; height: 44px; display: grid; place-items: center; border: 1px solid rgba(255,255,255,.16); border-radius: 7px; font-size: 25px; color: #e9d7c2; }
      .plus, .arrow { font-size: 13px; color: #8f8271; }
      .arrow { margin: 0 4px; color: #c27b5e; }
      .result { width: 55px; height: 55px; display: grid; place-items: center; border: 1px solid rgba(202,119,93,.5); background: rgba(202,119,93,.1); border-radius: 8px; font-size: 33px; color: #e2b38d; }
      .component-demo p { margin: 14px 0 3px; font-size: 9px; color: #cbbba7; letter-spacing: .02em; position: relative; z-index: 1; }
      .demo-note { font-size: 7.5px; color: #8c8072; position: relative; z-index: 1; }
      .char-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 14px; margin-bottom: 18px; flex-wrap: wrap; }
      .char-toolbar .tabs { border-bottom: 0; }
      .char-toolbar .tab { font-size: 10px; padding: 7px 10px; border-radius: 6px; }
      .char-toolbar .tab.active { background: var(--red-soft); border-bottom-color: transparent; }
      .search-box { display: flex; gap: 6px; align-items: center; padding: 0 10px; height: 36px; border: 1px solid var(--line-strong); border-radius: 8px; background: var(--surface); color: var(--ink-muted); }
      .search-box input { border: 0; outline: 0; background: none; width: 210px; font-size: 10px; color: var(--ink); }
      .char-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 11px; }
      .char-card { background: var(--surface); border: 1px solid var(--line); border-radius: 11px; padding: 14px; text-decoration: none; display: flex; flex-direction: column; position: relative; transition: border-color .16s, transform .16s; }
      .char-card:hover { border-color: var(--red); transform: translateY(-2px); }
      .char-top { display: flex; justify-content: space-between; align-items: flex-start; }
      .char-glyph { font-size: 50px; line-height: 1; }
      .speak-btn { border: 0; background: var(--surface-2); width: 27px; height: 27px; border-radius: 50%; display: grid; place-items: center; color: var(--red); cursor: pointer; opacity: .7; }
      .speak-btn:hover { opacity: 1; }
      .char-info { margin-top: 10px; }
      .char-info > strong { display: block; font-size: 9px; color: var(--red); }
      .char-info > span { display: block; font-size: 9px; color: var(--ink-muted); margin-top: 2px; line-height: 1.4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .char-facts { display: flex; gap: 7px; margin-top: 8px; padding-top: 7px; border-top: 1px solid var(--line); font-size: 8px; color: var(--ink-muted); flex-wrap: wrap; }
      .char-facts span { display: flex; align-items: center; gap: 3px; }
      .char-facts em { font-style: normal; font-size: 6px; background: var(--surface-2); padding: 1px 3px; border-radius: 2px; color: var(--ink-muted); }
      .char-open { position: absolute; right: 11px; bottom: 10px; color: var(--red); opacity: 0; transition: opacity .15s; }
      .char-card:hover .char-open { opacity: .7; }
      .radical-section { margin-top: 38px; }
      .radical-section h2 { margin: 4px 0 0; font-size: 25px; font-weight: 500; }
      .radical-strip { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
      .radical-item { display: flex; align-items: center; gap: 8px; padding: 10px; background: var(--surface); border: 1px solid var(--line); border-radius: 8px; }
      .radical-item > span { font-size: 23px; width: 29px; text-align: center; }
      .radical-item strong { display: block; font-size: 8px; color: var(--red); }
      .radical-item div span { display: block; font-size: 8px; color: var(--ink-muted); }
      .radical-item em { margin-left: auto; font-style: normal; color: var(--ink-muted); font-size: 9px; }
      @media (max-width: 1150px) { .char-grid { grid-template-columns: repeat(4, 1fr); } .radical-strip { grid-template-columns: repeat(4, 1fr); } }
      @media (max-width: 900px) { .character-hero { grid-template-columns: 1fr; } .char-grid { grid-template-columns: repeat(3, 1fr); } }
      @media (max-width: 650px) {
        .char-grid { grid-template-columns: repeat(2, 1fr); }
        .radical-strip { grid-template-columns: repeat(2, 1fr); }
        .search-box { width: 100%; }
        .search-box input { width: 100%; }
        .char-glyph { font-size: 43px; }
        .component-demo { display: none; }
      }
    `,
  ],
})
export class CharactersPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly speech = inject(SpeechService);
  private readonly toast = inject(ToastService);

  readonly characters = signal<Character[]>([]);
  readonly radicals = signal<any[]>([]);
  readonly loading = signal(true);
  readonly level = signal<number | null>(null);
  readonly search = signal('');

  readonly filtered = computed(() => {
    const needle = this.search().trim().toLowerCase();
    return this.characters().filter((char) => {
      if (this.level() !== null && char.hsk_level !== this.level()) return false;
      if (!needle) return true;
      return [char.character, char.pinyin, char.meaning_en, char.radical, char.traditional]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  });

  radicalCount(): number {
    return new Set(this.characters().map((char) => char.radical)).size;
  }

  avgStrokes(): number {
    if (!this.characters().length) return 0;
    return Math.round(this.characters().reduce((sum, char) => sum + char.stroke_count, 0) / this.characters().length);
  }

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const [characters, radicals] = await Promise.all([
        firstValueFrom(this.api.get<Character[]>('/characters', { limit: 300 })),
        firstValueFrom(this.api.get<any[]>('/radicals')),
      ]);
      this.characters.set(characters);
      this.radicals.set(radicals);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  speak(text: string, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.speech.speak(text).catch((error) => this.toast.error(error.message));
  }
}