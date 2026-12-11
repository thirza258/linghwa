import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { GrammarPoint } from '../../core/models';
import { SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-grammar-detail',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    @if (loading()) {
      <div class="stack">
        <div class="skeleton" style="height: 230px"></div>
        <div class="skeleton" style="height: 480px"></div>
      </div>
    } @else if (error()) {
      <div class="card card-pad"><h2>Grammar point unavailable</h2><p class="muted">{{ error() }}</p><a class="btn btn-ghost" routerLink="/grammar">Back to grammar</a></div>
    } @else if (point(); as p) {
      <nav class="crumbs"><a routerLink="/grammar">Grammar academy</a><app-icon name="chevron-right" [size]="12" /><span>HSK {{ p.level }}</span></nav>

      <header class="grammar-header">
        <div class="header-main">
          <div class="row wrap"><span class="chip red">HSK {{ p.level }}</span><span class="chip plain">Reference</span></div>
          <p class="title-zh hanzi">{{ p.title_zh }}</p>
          <h1>{{ p.title }}</h1>
          <div class="structure-block">
            <span class="label">Structure</span>
            <code>{{ p.structure }}</code>
          </div>
        </div>
        <div class="header-index"><span>语</span><small>GRAMMAR</small></div>
      </header>

      <div class="grammar-layout">
        <main class="grammar-content">
          <section class="ref-card">
            <p class="eyebrow">The core idea</p>
            <h2>What it does</h2>
            <p class="prose">{{ p.explanation }}</p>
          </section>

          <div class="usage-grid">
            <section class="ref-card use">
              <div class="usage-head"><span><app-icon name="check" [size]="15" /></span><h3>When to use it</h3></div>
              <p>{{ p.when_to_use }}</p>
            </section>
            <section class="ref-card avoid">
              <div class="usage-head"><span><app-icon name="x" [size]="15" /></span><h3>When to avoid it</h3></div>
              <p>{{ p.when_not_to_use }}</p>
            </section>
          </div>

          <section class="ref-card">
            <div class="row-between"><div><p class="eyebrow">In context</p><h2>Reviewed examples</h2></div><span class="text-xs muted">Tap audio to listen</span></div>
            <div class="example-list">
              @for (example of p.examples; track example.zh; let i = $index) {
                <div class="example-item">
                  <span class="example-index">{{ String(i + 1).padStart(2, '0') }}</span>
                  <div class="grow">
                    <p class="hanzi">{{ example.zh }}</p>
                    <span>{{ example.en }}</span>
                  </div>
                  <button class="speak-btn" type="button" (click)="speak(example.zh)" aria-label="Play example"><app-icon name="volume" [size]="15" /></button>
                </div>
              }
            </div>
          </section>

          @if (p.common_mistakes.length) {
            <section class="ref-card">
              <p class="eyebrow">Common mistakes</p>
              <h2>What to watch for</h2>
              <div class="mistake-list">
                @for (mistake of p.common_mistakes; track mistake.wrong) {
                  <div class="mistake">
                    <div class="mistake-row wrong"><span class="mark">✕</span><p class="hanzi">{{ mistake.wrong }}</p></div>
                    <div class="mistake-row right"><span class="mark">✓</span><p class="hanzi">{{ mistake.right }}</p></div>
                    <p class="mistake-why">{{ mistake.why }}</p>
                  </div>
                }
              </div>
            </section>
          }

          @if (p.comparison) {
            <section class="ref-card comparison">
              <p class="eyebrow">Contrast</p>
              <h2>Compared with similar grammar</h2>
              <p class="prose">{{ p.comparison }}</p>
            </section>
          }

          <section class="practice-cta">
            <div><p class="eyebrow">Turn understanding into production</p><h2>Practise this pattern with a tutor.</h2><p>Ask for a scenario, produce three sentences, and get specific feedback on form and register.</p></div>
            <div class="row wrap"><a class="btn btn-primary" routerLink="/tutor">Ask the AI tutor <app-icon name="sparkles" [size]="14" /></a><a class="btn btn-ghost" routerLink="/writing">Write an example</a></div>
          </section>
        </main>

        <aside class="grammar-side">
          <div class="side-card">
            <p class="eyebrow">Reference card</p>
            <div class="fact"><span>Level</span><strong>HSK {{ p.level }}</strong></div>
            <div class="fact"><span>Pattern</span><strong class="mono">{{ p.title_zh }}</strong></div>
            <div class="fact"><span>Examples</span><strong>{{ p.examples.length }} reviewed</strong></div>
            <div class="fact"><span>Mistakes</span><strong>{{ p.common_mistakes.length }} common traps</strong></div>
          </div>
          <div class="side-card">
            <p class="eyebrow">Connected practice</p>
            <a class="side-link" routerLink="/courses"><span><app-icon name="book-open" [size]="14" /></span><div><strong>Level courses</strong><small>See this pattern in lessons</small></div><app-icon name="chevron-right" [size]="11" /></a>
            <a class="side-link" routerLink="/characters"><span><app-icon name="languages" [size]="14" /></span><div><strong>Characters</strong><small>Break down the Hanzi</small></div><app-icon name="chevron-right" [size]="11" /></a>
            <a class="side-link" routerLink="/listening"><span><app-icon name="headphones" [size]="14" /></span><div><strong>Listening</strong><small>Hear the pattern in context</small></div><app-icon name="chevron-right" [size]="11" /></a>
          </div>
          <div class="side-card quote-card">
            <span class="quote-mark">“</span>
            <p class="hanzi">语法是习惯的总结，不是规则的牢笼。</p>
            <span class="translation">Grammar summarises habit; it is not a prison of rules.</span>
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
      .grammar-header { display: flex; justify-content: space-between; gap: 30px; background: linear-gradient(135deg, var(--surface), var(--surface-2)); border: 1px solid var(--line); border-radius: 16px; padding: 28px; margin-bottom: 23px; position: relative; overflow: hidden; }
      .title-zh { color: var(--red); font-size: 17px; margin: 14px 0 1px; }
      .grammar-header h1 { font-size: clamp(31px, 4vw, 48px); font-weight: 500; letter-spacing: -.04em; margin: 3px 0 17px; }
      .structure-block { display: flex; align-items: center; gap: 9px; flex-wrap: wrap; }
      .structure-block code { font-family: monospace; font-size: 11px; padding: 8px 12px; background: var(--red-soft); color: var(--red); border-radius: 6px; }
      .header-index { display: flex; flex-direction: column; align-items: center; justify-content: center; border-left: 1px solid var(--line); padding-left: 35px; color: var(--red); opacity: .65; }
      .header-index span { font-family: var(--font-hanzi); font-size: 69px; line-height: 1; }
      .header-index small { font-size: 7px; letter-spacing: .16em; margin-top: 8px; font-weight: 800; }
      .grammar-layout { display: grid; grid-template-columns: minmax(0, 1fr) 285px; gap: 20px; align-items: start; }
      .grammar-content { display: flex; flex-direction: column; gap: 13px; min-width: 0; }
      .ref-card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 23px; }
      .ref-card h2 { margin: 4px 0 10px; font-size: 25px; font-weight: 500; letter-spacing: -.02em; }
      .prose { font-size: 12px; line-height: 1.85; color: var(--ink-soft); margin: 0; }
      .usage-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 13px; }
      .use { border-top: 2px solid var(--green); }
      .avoid { border-top: 2px solid var(--gold); }
      .usage-head { display: flex; align-items: center; gap: 8px; margin-bottom: 9px; }
      .usage-head > span { width: 25px; height: 25px; display: grid; place-items: center; border-radius: 50%; background: var(--green-soft); color: var(--green); }
      .avoid .usage-head > span { background: var(--gold-soft); color: var(--gold); }
      .usage-head h3 { margin: 0; font-family: var(--font-display); font-size: 17px; font-weight: 500; }
      .usage-grid p { margin: 0; font-size: 10.5px; line-height: 1.7; color: var(--ink-muted); }
      .example-list { display: flex; flex-direction: column; margin-top: 6px; }
      .example-item { display: flex; align-items: flex-start; gap: 12px; padding: 13px 0; border-bottom: 1px solid var(--line); }
      .example-item:last-child { border-bottom: 0; }
      .example-index { color: var(--red); font-family: var(--font-display); font-size: 13px; opacity: .55; margin-top: 1px; }
      .example-item p { margin: 0; font-size: 15px; line-height: 1.5; }
      .example-item span:not(.example-index) { display: block; font-size: 9px; color: var(--ink-muted); margin-top: 3px; line-height: 1.5; }
      .speak-btn { border: 0; background: var(--surface-2); width: 29px; height: 29px; border-radius: 50%; display: grid; place-items: center; color: var(--red); cursor: pointer; flex: 0 0 auto; }
      .mistake-list { display: flex; flex-direction: column; gap: 13px; margin-top: 5px; }
      .mistake { padding-bottom: 13px; border-bottom: 1px solid var(--line); }
      .mistake:last-child { border-bottom: 0; padding-bottom: 0; }
      .mistake-row { display: flex; gap: 8px; align-items: flex-start; padding: 6px 9px; border-radius: 5px; }
      .mistake-row.wrong { background: var(--red-soft); }
      .mistake-row.right { background: var(--green-soft); margin-top: 3px; }
      .mark { font-size: 9px; font-weight: 800; color: var(--red); margin-top: 3px; }
      .right .mark { color: var(--green); }
      .mistake-row p { margin: 0; font-size: 12px; line-height: 1.5; }
      .mistake-why { font-size: 9.5px; color: var(--ink-muted); line-height: 1.6; margin: 6px 0 0 17px; }
      .comparison { background: var(--blue-soft); border-color: color-mix(in srgb, var(--blue) 18%, transparent); }
      .practice-cta { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 24px; background: #26221d; color: #f3e8d7; border-radius: 12px; flex-wrap: wrap; }
      .practice-cta h2 { color: #fff5e8; font-size: 24px; font-weight: 500; margin: 4px 0 6px; }
      .practice-cta p:last-child { margin: 0; font-size: 9.5px; color: #a99b89; max-width: 450px; line-height: 1.6; }
      .grammar-side { display: flex; flex-direction: column; gap: 12px; position: sticky; top: calc(var(--header) + 16px); }
      .side-card { border: 1px solid var(--line); border-radius: 11px; background: var(--surface); padding: 17px; }
      .fact { padding: 7px 0; border-bottom: 1px solid var(--line); }
      .fact:last-child { border-bottom: 0; }
      .fact span { display: block; font-size: 8px; color: var(--ink-muted); text-transform: uppercase; letter-spacing: .07em; }
      .fact strong { display: block; font-size: 10px; margin-top: 2px; font-weight: 600; }
      .side-link { display: flex; align-items: center; gap: 8px; text-decoration: none; color: var(--ink); padding: 8px 0; border-bottom: 1px solid var(--line); }
      .side-link:last-child { border-bottom: 0; padding-bottom: 0; }
      .side-link > span { width: 27px; height: 27px; display: grid; place-items: center; background: var(--surface-2); border-radius: 6px; color: var(--red); flex: 0 0 auto; }
      .side-link div { flex: 1; }
      .side-link strong { display: block; font-size: 9px; }
      .side-link small { display: block; font-size: 7.5px; color: var(--ink-muted); margin-top: 1px; }
      .side-link > app-icon { color: var(--ink-muted); }
      .quote-card { background: var(--surface-2); }
      .quote-mark { font-family: var(--font-display); font-size: 38px; color: var(--red); line-height: .6; display: block; }
      .quote-card p { font-size: 13px; line-height: 1.7; margin: 5px 0 7px; }
      .quote-card .translation { font-family: var(--font-display); font-style: italic; font-size: 10px; color: var(--ink-muted); line-height: 1.5; }
      @media (max-width: 1000px) { .grammar-layout { grid-template-columns: 1fr; } .grammar-side { position: static; display: grid; grid-template-columns: repeat(3, 1fr); } }
      @media (max-width: 720px) {
        .grammar-side { grid-template-columns: 1fr; }
        .usage-grid { grid-template-columns: 1fr; }
        .header-index { display: none; }
        .ref-card { padding: 18px; }
      }
    `,
  ],
})
export class GrammarDetailPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly speech = inject(SpeechService);
  private readonly toast = inject(ToastService);

  readonly point = signal<GrammarPoint | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly String = String;

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) void this.load(Number(id));
    });
  }

  async load(id: number): Promise<void> {
    this.loading.set(true);
    try {
      this.point.set(await firstValueFrom(this.api.get<GrammarPoint>(`/grammar/${id}`)));
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  speak(text: string): void {
    this.speech.speak(text).catch((error) => this.toast.error(error.message));
  }
}