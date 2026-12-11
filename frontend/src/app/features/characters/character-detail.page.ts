import { Component, effect, ElementRef, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import HanziWriter from 'hanzi-writer';
import { ApiService, errorMessage } from '../../core/api.service';
import { Character } from '../../core/models';
import { SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-character-detail',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    @if (loading()) {
      <div class="stack"><div class="skeleton" style="height: 300px"></div><div class="skeleton" style="height: 400px"></div></div>
    } @else if (error()) {
      <div class="card card-pad"><h2>Character unavailable</h2><p class="muted">{{ error() }}</p><a class="btn btn-ghost" routerLink="/characters">Back to characters</a></div>
    } @else if (character(); as c) {
      <nav class="crumbs"><a routerLink="/characters">Character academy</a><app-icon name="chevron-right" [size]="12" /><span class="hanzi">{{ c.character }}</span></nav>

      <header class="character-head">
        <div class="head-copy">
          <div class="row wrap"><span class="chip red">HSK {{ c.hsk_level }}</span><span class="chip plain">{{ c.stroke_count }} strokes</span><span class="chip plain">Radical {{ c.radical }}</span></div>
          <div class="title-row">
            <span class="big-char hanzi">{{ c.character }}</span>
            @if (c.traditional !== c.character) { <span class="traditional-char hanzi">{{ c.traditional }}</span> }
          </div>
          <div class="pinyin-row">
            <strong>{{ c.pinyin }}</strong>
            <button class="sound-btn" type="button" (click)="speak(c.character)"><app-icon name="volume" [size]="18" /></button>
          </div>
          <p class="meaning">{{ c.meaning_en }}@if (c.meaning_id) { <span> · {{ c.meaning_id }}</span> }</p>
        </div>
        <div class="head-meta">
          <div class="meta-cell"><span>Decomposition</span><strong class="hanzi">{{ c.decomposition }}</strong></div>
          <div class="meta-cell"><span>Radical</span><strong class="hanzi">{{ c.radical }}</strong></div>
          <div class="meta-cell"><span>Strokes</span><strong>{{ c.stroke_count }}</strong></div>
          <div class="meta-cell"><span>Script</span><strong class="hanzi">{{ c.character }} / {{ c.traditional }}</strong></div>
        </div>
      </header>

      <div class="char-layout">
        <main class="char-main">
          <div class="writing-grid">
            <section class="writer-card">
              <div class="row-between">
                <div><p class="eyebrow">Stroke order</p><h2>Watch the movement</h2></div>
                <span class="chip gold">Standard order</span>
              </div>
              <div class="writer-stage">
                <div #writer class="writer-canvas" aria-label="Stroke order animation for {{ c.character }}"></div>
                @if (writerError()) { <div class="writer-fallback hanzi">{{ c.character }}</div> }
              </div>
              <div class="writer-controls">
                <button class="btn btn-primary btn-sm" type="button" (click)="animate()"><app-icon name="play" [size]="13" /> Animate</button>
                <button class="btn btn-ghost btn-sm" type="button" (click)="showOutline()"><app-icon name="eye" [size]="13" /> Outline</button>
                <button class="btn btn-ghost btn-sm" type="button" (click)="loop()"><app-icon name="repeat" [size]="13" /> Loop</button>
              </div>
            </section>

            <section class="writer-card quiz-card">
              <div class="row-between">
                <div><p class="eyebrow">Handwriting practice</p><h2>Write it yourself</h2></div>
                <span class="chip" [class.green]="quizComplete()">{{ quizComplete() ? 'Complete' : 'Quiz mode' }}</span>
              </div>
              <div class="writer-stage" [class.quiz-active]="quizActive()">
                <div #quizWriter class="writer-canvas" aria-label="Handwriting quiz for {{ c.character }}"></div>
                @if (!quizActive()) {
                  <button class="quiz-start" type="button" (click)="startQuiz()">
                    <span class="hanzi">{{ c.character }}</span>
                    <strong>Start writing quiz</strong>
                    <small>Draw each stroke in order</small>
                  </button>
                }
              </div>
              <div class="writer-controls">
                <button class="btn btn-ghost btn-sm" type="button" (click)="startQuiz()" [disabled]="!quizActive() && false"><app-icon name="rotate" [size]="13" /> Restart</button>
                <button class="btn btn-ghost btn-sm" type="button" (click)="skipStroke()" [disabled]="!quizActive()">Skip stroke</button>
                <span class="text-xs muted">Mouse, trackpad, or touch</span>
              </div>
            </section>
          </div>

          <section class="content-card">
            <div class="row-between">
              <div><p class="eyebrow">Etymology</p><h2>Where the character comes from</h2></div>
              <span class="hanzi history-glyph">{{ c.character }}</span>
            </div>
            <p class="prose">{{ c.etymology }}</p>
            <div class="decomposition-row">
              <span class="label">Components</span>
              <div class="component-pills">
                @for (part of componentList(c); track part) { <span class="component-pill hanzi">{{ part }}</span> }
              </div>
            </div>
          </section>

          <section class="content-card">
            <div class="row-between"><div><p class="eyebrow">In use</p><h2>Words that contain {{ c.character }}</h2></div><span class="text-xs muted">Tap to listen</span></div>
            <div class="example-grid">
              @for (example of c.examples; track example.zh) {
                <button class="example-item" type="button" (click)="speak(example.zh)">
                  <span class="hanzi">{{ example.zh }}</span>
                  @if (example.pinyin) { <em>{{ example.pinyin }}</em> }
                  <small>{{ example.en }}</small>
                  <app-icon name="volume" [size]="12" />
                </button>
              }
            </div>
          </section>

          @if (c.similar.length) {
            <section class="content-card">
              <p class="eyebrow">Similar characters</p>
              <h2>Compare before you confuse them</h2>
              <div class="similar-row">
                @for (similar of c.similar; track similar) {
                  <div class="similar-item"><span class="hanzi">{{ similar }}</span><small>compare with {{ c.character }}</small></div>
                }
              </div>
            </section>
          }
        </main>

        <aside class="char-side">
          <div class="side-card">
            <p class="eyebrow">At a glance</p>
            <div class="fact"><span>Simplified</span><strong class="hanzi big">{{ c.character }}</strong></div>
            <div class="fact"><span>Traditional</span><strong class="hanzi big">{{ c.traditional }}</strong></div>
            <div class="fact"><span>Pinyin</span><strong>{{ c.pinyin }}</strong></div>
            <div class="fact"><span>Radical</span><strong class="hanzi">{{ c.radical }}</strong></div>
            <div class="fact"><span>Strokes</span><strong>{{ c.stroke_count }}</strong></div>
            <div class="fact"><span>HSK level</span><strong>HSK {{ c.hsk_level }}</strong></div>
          </div>
          <div class="side-card">
            <p class="eyebrow">Continue learning</p>
            <a class="side-link" routerLink="/dictionary"><span><app-icon name="search" [size]="14" /></span><div><strong>Dictionary</strong><small>Search words with this character</small></div><app-icon name="chevron-right" [size]="11" /></a>
            <a class="side-link" routerLink="/writing"><span><app-icon name="pen" [size]="14" /></span><div><strong>Writing academy</strong><small>Use it in a sentence</small></div><app-icon name="chevron-right" [size]="11" /></a>
            <a class="side-link" routerLink="/pronunciation"><span><app-icon name="volume" [size]="14" /></span><div><strong>Pronunciation</strong><small>Practise the syllable</small></div><app-icon name="chevron-right" [size]="11" /></a>
          </div>
          <div class="side-card warm">
            <p class="eyebrow">Handwriting note</p>
            <p class="text-xs">Stroke order is a convention, not a decoration. Writing in the standard order makes characters faster to recall and easier to read.</p>
          </div>
        </aside>
      </div>
    }
  `,
  styles: [
    `
      .crumbs { display: flex; gap: 6px; align-items: center; margin-bottom: 18px; font-size: 9.5px; color: var(--ink-muted); }
      .crumbs a { text-decoration: none; color: var(--ink-muted); }
      .crumbs a:hover { color: var(--red); }
      .character-head { display: flex; justify-content: space-between; gap: 30px; border-bottom: 1px solid var(--line); padding-bottom: 25px; margin-bottom: 24px; align-items: flex-end; }
      .title-row { display: flex; align-items: baseline; gap: 15px; margin: 10px 0 2px; }
      .big-char { font-size: clamp(84px, 11vw, 134px); line-height: 1; letter-spacing: -.02em; }
      .traditional-char { font-size: 31px; color: var(--ink-muted); }
      .pinyin-row { display: flex; align-items: center; gap: 9px; }
      .pinyin-row strong { color: var(--red); font-size: 16px; letter-spacing: .04em; font-weight: 500; }
      .sound-btn { width: 30px; height: 30px; border-radius: 50%; border: 1px solid var(--line); background: var(--surface); color: var(--red); display: grid; place-items: center; cursor: pointer; }
      .meaning { font-family: var(--font-display); font-size: 20px; margin: 5px 0 0; }
      .meaning span { font-family: var(--font-body); font-size: 11px; color: var(--ink-muted); }
      .head-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; background: var(--line); border: 1px solid var(--line); border-radius: 9px; overflow: hidden; min-width: 280px; }
      .meta-cell { background: var(--surface); padding: 10px 13px; }
      .meta-cell span { display: block; font-size: 7px; color: var(--ink-muted); text-transform: uppercase; letter-spacing: .09em; font-weight: 800; }
      .meta-cell strong { display: block; font-size: 11px; margin-top: 2px; font-weight: 600; }
      .char-layout { display: grid; grid-template-columns: minmax(0, 1fr) 275px; gap: 20px; align-items: start; }
      .char-main { display: flex; flex-direction: column; gap: 13px; min-width: 0; }
      .writing-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 13px; }
      .writer-card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 18px; }
      .writer-card h2 { margin: 3px 0 0; font-size: 20px; font-weight: 500; }
      .writer-stage { min-height: 280px; display: grid; place-items: center; margin: 12px 0; border: 1px solid var(--line); border-radius: 9px; background: repeating-linear-gradient(0deg, transparent 0 34px, var(--line) 34px 35px), repeating-linear-gradient(90deg, transparent 0 34px, var(--line) 34px 35px); position: relative; overflow: hidden; }
      .writer-canvas { width: 260px; height: 260px; touch-action: none; }
      .writer-fallback { font-size: 140px; color: var(--ink); }
      .writer-controls { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
      .quiz-start { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; border: 0; background: color-mix(in srgb, var(--surface) 90%, transparent); cursor: pointer; }
      .quiz-start .hanzi { font-size: 98px; color: var(--ink); opacity: .12; margin-bottom: 2px; }
      .quiz-start strong { font-size: 11px; color: var(--red); }
      .quiz-start small { font-size: 8px; color: var(--ink-muted); }
      .history-glyph { font-size: 44px; color: var(--ink); opacity: .1; }
      .content-card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 22px; }
      .content-card h2 { margin: 4px 0 10px; font-size: 24px; font-weight: 500; letter-spacing: -.02em; }
      .prose { font-size: 11.5px; line-height: 1.85; color: var(--ink-soft); margin: 0; max-width: 750px; }
      .decomposition-row { display: flex; align-items: center; gap: 13px; margin-top: 17px; padding-top: 14px; border-top: 1px solid var(--line); }
      .component-pills { display: flex; gap: 5px; }
      .component-pill { padding: 4px 9px; background: var(--red-soft); color: var(--red); border-radius: 5px; font-size: 15px; }
      .example-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 5px; }
      .example-item { position: relative; border: 1px solid var(--line); background: var(--surface-2); border-radius: 8px; padding: 12px; text-align: left; cursor: pointer; }
      .example-item:hover { border-color: var(--red); }
      .example-item .hanzi { display: block; font-size: 19px; }
      .example-item em { display: block; font-style: normal; font-size: 8px; color: var(--red); margin-top: 2px; }
      .example-item small { display: block; font-size: 8px; color: var(--ink-muted); margin-top: 3px; }
      .example-item > app-icon { position: absolute; right: 9px; top: 9px; color: var(--red); opacity: .4; }
      .similar-row { display: flex; gap: 8px; flex-wrap: wrap; }
      .similar-item { display: flex; align-items: center; gap: 8px; padding: 9px 12px; border: 1px solid var(--line); border-radius: 7px; }
      .similar-item span { font-size: 25px; }
      .similar-item small { font-size: 8px; color: var(--ink-muted); }
      .char-side { display: flex; flex-direction: column; gap: 12px; position: sticky; top: calc(var(--header) + 16px); }
      .side-card { background: var(--surface); border: 1px solid var(--line); border-radius: 11px; padding: 17px; }
      .fact { display: flex; align-items: center; justify-content: space-between; padding: 7px 0; border-bottom: 1px solid var(--line); }
      .fact:last-child { border-bottom: 0; }
      .fact span { font-size: 8px; color: var(--ink-muted); text-transform: uppercase; letter-spacing: .07em; }
      .fact strong { font-size: 10px; font-weight: 600; }
      .fact .big { font-size: 18px; }
      .side-link { display: flex; align-items: center; gap: 8px; padding: 8px 0; border-bottom: 1px solid var(--line); text-decoration: none; color: var(--ink); }
      .side-link:last-child { border-bottom: 0; padding-bottom: 0; }
      .side-link > span { width: 27px; height: 27px; display: grid; place-items: center; border-radius: 6px; background: var(--surface-2); color: var(--red); }
      .side-link div { flex: 1; }
      .side-link strong { display: block; font-size: 9px; }
      .side-link small { display: block; font-size: 7.5px; color: var(--ink-muted); margin-top: 1px; }
      .side-link > app-icon { color: var(--ink-muted); }
      .side-card.warm { background: linear-gradient(150deg, var(--red-soft), var(--surface)); }
      @media (max-width: 1080px) { .char-layout { grid-template-columns: 1fr; } .char-side { position: static; display: grid; grid-template-columns: repeat(3, 1fr); } }
      @media (max-width: 800px) {
        .character-head { flex-direction: column; align-items: flex-start; }
        .head-meta { width: 100%; }
        .writing-grid { grid-template-columns: 1fr; }
        .char-side { grid-template-columns: 1fr; }
      }
      @media (max-width: 560px) { .example-grid { grid-template-columns: 1fr; } .writer-canvas { width: 220px; height: 220px; } .writer-stage { min-height: 240px; } }
    `,
  ],
})
export class CharacterDetailPage implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly speech = inject(SpeechService);
  private readonly toast = inject(ToastService);

  readonly character = signal<Character | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly writerError = signal(false);
  readonly quizActive = signal(false);
  readonly quizComplete = signal(false);

  readonly writerContainer = viewChild<ElementRef<HTMLDivElement>>('writer');
  readonly quizContainer = viewChild<ElementRef<HTMLDivElement>>('quizWriter');

  private writer?: HanziWriter;
  private quizWriter?: HanziWriter;
  private mountedChar = '';

  constructor() {
    effect(() => {
      const data = this.character();
      const host = this.writerContainer()?.nativeElement;
      if (data && host && data.character !== this.mountedChar) {
        this.mountedChar = data.character;
        this.mountWriter(host, data.character);
      }
    });
  }

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const char = params.get('character');
      if (char) void this.load(char);
    });
  }

  ngOnDestroy(): void {
    this.destroyWriters();
  }

  async load(char: string): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    this.quizActive.set(false);
    this.quizComplete.set(false);
    try {
      this.character.set(await firstValueFrom(this.api.get<Character>(`/characters/${encodeURIComponent(char)}`)));
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  private destroyWriters(): void {
    try { this.writer?.cancelQuiz(); this.quizWriter?.cancelQuiz(); } catch { /* noop */ }
    this.writer = undefined;
    this.quizWriter = undefined;
    this.mountedChar = '';
  }

  private dataLoader = (char: string, onLoad: (data: any) => void, onError: (error?: any) => void) => {
    fetch(`/hanzi/${encodeURIComponent(char)}.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`Stroke data unavailable (${response.status})`);
        return response.json();
      })
      .then(onLoad)
      .catch((error) => {
        this.writerError.set(true);
        onError(error);
      });
  };

  private mountWriter(host: HTMLElement, char: string): void {
    this.destroyWriters();
    this.mountedChar = char;
    host.innerHTML = '';
    this.writerError.set(false);
    this.writer = HanziWriter.create(host, char, {
      width: 260,
      height: 260,
      padding: 8,
      showOutline: true,
      showCharacter: false,
      strokeColor: '#a33a34',
      radicalColor: '#b98345',
      outlineColor: 'rgba(163,58,52,0.22)',
      highlightColor: '#d3875e',
      charDataLoader: this.dataLoader,
    });
    setTimeout(() => this.writer?.animateCharacter(), 150);
  }

  animate(): void {
    this.writer?.animateCharacter();
  }

  showOutline(): void {
    this.writer?.showOutline();
  }

  loop(): void {
    this.writer?.loopCharacterAnimation();
  }

  startQuiz(): void {
    const data = this.character();
    const host = this.quizContainer()?.nativeElement;
    if (!data || !host) return;
    this.destroyQuiz();
    this.quizComplete.set(false);
    host.innerHTML = '';
    this.quizWriter = HanziWriter.create(host, data.character, {
      width: 260,
      height: 260,
      padding: 8,
      showOutline: true,
      showCharacter: false,
      strokeColor: '#a33a34',
      highlightColor: '#d3875e',
      outlineColor: 'rgba(163,58,52,0.25)',
      drawingColor: '#a33a34',
      drawingWidth: 24,
      charDataLoader: this.dataLoader,
    });
    this.quizActive.set(true);
    void this.quizWriter.quiz({
      onComplete: () => {
        this.quizComplete.set(true);
        this.toast.success(`Stroke order complete for ${data.character}.`);
      },
      onMistake: () => undefined,
    });
  }

  private destroyQuiz(): void {
    try { this.quizWriter?.cancelQuiz(); } catch { /* noop */ }
    this.quizWriter = undefined;
  }

  skipStroke(): void {
    this.quizWriter?.skipQuizStroke();
  }

  speak(text: string): void {
    this.speech.speak(text).catch((error) => this.toast.error(error.message));
  }

  componentList(char: Character): string[] {
    return char.decomposition
      .split(/[+＋]/)
      .map((part) => part.trim())
      .filter(Boolean);
  }
}