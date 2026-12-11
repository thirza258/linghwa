import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

@Component({
  selector: 'app-translation',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent, PageHeaderComponent],
  template: `
    <app-page-header
      eyebrow="Translation & comparison lab"
      title="Why translations differ"
      subtitle="Compare literal and natural meaning, formal and informal register, and Simplified versus Traditional forms. The goal is explanation, not just output."
    />

    <section class="translation-hero">
      <div>
        <p class="eyebrow" style="color:#e0b389">Meaning is only the first layer</p>
        <h2>The same sentence<br />can do different work.</h2>
        <p>Literal glosses can be grammatically defensible and communicatively wrong. Compare the structure, the register, and the cultural move each version makes.</p>
      </div>
      <form class="lookup" (submit)="compare($event)">
        <app-icon name="search" [size]="16" />
        <input [(ngModel)]="query" name="query" placeholder="Try 你吃了吗, “Have you eaten?”, or “Sudah makan?”" />
        <button class="btn btn-primary btn-sm" type="submit">Compare</button>
      </form>
    </section>

    @if (loading()) {
      <div class="skeleton" style="height: 460px"></div>
    } @else {
      <div class="translation-layout">
        <aside class="example-rail">
          <div class="rail-head"><span class="eyebrow">Comparison corpus</span><span class="text-xs muted">{{ examples().length }} examples</span></div>
          @for (item of examples(); track item.id) {
            <button type="button" class="example-item" [class.active]="selected()?.id === item.id" (click)="select(item)">
              <span class="hanzi">{{ item.zh }}</span>
              <small>{{ item.en_natural }}</small>
              <span class="chip plain">{{ item.register }}</span>
            </button>
          }
        </aside>

        @if (selected(); as item) {
          <main class="comparison-panel">
            <header class="comparison-head">
              <div>
                <div class="row wrap"><span class="chip red">ZH → EN / ID</span><span class="chip plain">{{ item.register }}</span></div>
                <h1 class="hanzi">{{ item.zh }}</h1>
                <p class="pinyin">{{ item.pinyin }}</p>
                <p class="traditional hanzi">Traditional: {{ item.traditional }}</p>
              </div>
              <button class="btn btn-ghost btn-sm" type="button" (click)="speak(item.zh)"><app-icon name="volume" [size]="13" /> Listen</button>
            </header>

            <div class="compare-grid">
              <section class="compare-card literal">
                <p class="eyebrow">Literal structure</p>
                <h2>What the words say</h2>
                <p>{{ item.en_literal }}</p>
                <div class="note"><app-icon name="alert" [size]="12" /> {{ item.literal_note }}</div>
              </section>
              <section class="compare-card natural">
                <p class="eyebrow">Natural English</p>
                <h2>What a speaker means</h2>
                <p>{{ item.en_natural }}</p>
                <div class="note"><app-icon name="check" [size]="12" /> {{ item.natural_note }}</div>
              </section>
            </div>

            <div class="language-row">
              <div><span class="label">Bahasa Indonesia</span><p>{{ item.id_translation }}</p></div>
              <div><span class="label">Traditional script</span><p class="hanzi">{{ item.traditional }}</p></div>
            </div>

            <div class="register-grid">
              <div class="register-card"><span class="chip formal">Formal</span><p class="hanzi">{{ item.formal }}</p></div>
              <div class="register-card"><span class="chip informal">Informal</span><p class="hanzi">{{ item.informal }}</p></div>
            </div>

            <section class="why-card">
              <p class="eyebrow">The explanation</p>
              <h2>Why the versions diverge</h2>
              <p>{{ item.comparison }}</p>
            </section>

            <div class="lab-actions">
              <a class="btn btn-primary btn-sm" routerLink="/tutor"><app-icon name="sparkles" [size]="13" /> Ask the tutor for a new sentence</a>
              <a class="btn btn-ghost btn-sm" routerLink="/writing">Write your own comparison <app-icon name="pen" [size]="13" /></a>
            </div>
          </main>
        }
      </div>
      <p class="disclaimer">The comparison lab runs on a curated demonstration corpus. Connect a reviewed translation provider for arbitrary input; AI output should not be published as official course content without review.</p>
    }
  `,
  styles: [
    `
      .translation-hero { display: grid; grid-template-columns: 1.1fr .9fr; gap: 25px; align-items: center; background: #26221d; color: #f3e8d8; border-radius: 16px; padding: 27px 29px; margin-bottom: 20px; }
      .translation-hero h2 { color: #fff6e9; font-size: clamp(28px, 3.5vw, 41px); font-weight: 500; letter-spacing: -.04em; margin: 6px 0 9px; }
      .translation-hero > div > p:last-child { font-size: 10.5px; line-height: 1.7; color: #a99b89; max-width: 540px; margin: 0; }
      .lookup { display: flex; align-items: center; gap: 8px; background: #f7f0e4; border-radius: 8px; padding: 7px 7px 7px 12px; color: #8a8173; }
      .lookup input { border: 0; outline: 0; background: none; color: #201d18; font-size: 10px; flex: 1; min-width: 0; }
      .translation-layout { display: grid; grid-template-columns: 255px 1fr; gap: 13px; align-items: start; }
      .example-rail { display: flex; flex-direction: column; gap: 5px; position: sticky; top: calc(var(--header) + 16px); }
      .rail-head { display: flex; justify-content: space-between; align-items: center; padding: 3px 2px 7px; }
      .rail-head .eyebrow { margin: 0; }
      .example-item { display: flex; flex-direction: column; gap: 4px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); padding: 11px; text-align: left; cursor: pointer; color: var(--ink); }
      .example-item:hover { border-color: var(--line-strong); }
      .example-item.active { border-color: var(--red); background: var(--red-soft); }
      .example-item > .hanzi { font-size: 17px; }
      .example-item small { font-size: 8px; color: var(--ink-muted); line-height: 1.4; }
      .example-item .chip { font-size: 6px; padding: 2px 4px; align-self: flex-start; }
      .comparison-panel { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 24px; }
      .comparison-head { display: flex; justify-content: space-between; gap: 20px; align-items: flex-start; border-bottom: 1px solid var(--line); padding-bottom: 18px; margin-bottom: 16px; }
      .comparison-head h1 { font-size: clamp(27px, 3.5vw, 39px); font-weight: 500; letter-spacing: -.03em; margin: 11px 0 4px; }
      .comparison-head .pinyin { font-size: 11px; color: var(--red); margin: 0; }
      .traditional { font-size: 10px; color: var(--ink-muted); margin: 4px 0 0; }
      .compare-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
      .compare-card { border-radius: 9px; padding: 16px; border: 1px solid var(--line); }
      .compare-card.literal { background: var(--surface-2); }
      .compare-card.natural { background: var(--green-soft); border-color: color-mix(in srgb, var(--green) 18%, transparent); }
      .compare-card h2 { font-size: 21px; font-weight: 500; margin: 3px 0 8px; }
      .compare-card > p:not(.eyebrow) { font-family: var(--font-display); font-size: 15px; line-height: 1.5; margin: 0 0 12px; color: var(--ink); }
      .note { display: flex; gap: 5px; font-size: 8.5px; line-height: 1.55; color: var(--ink-muted); border-top: 1px solid var(--line); padding-top: 8px; }
      .note app-icon { flex: 0 0 auto; margin-top: 1px; color: var(--gold); }
      .natural .note app-icon { color: var(--green); }
      .language-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
      .language-row > div { border: 1px solid var(--line); border-radius: 8px; padding: 12px; }
      .language-row p { margin: 5px 0 0; font-size: 13px; }
      .register-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
      .register-card { padding: 12px; border: 1px solid var(--line); border-radius: 8px; }
      .register-card p { margin: 8px 0 0; font-size: 13px; }
      .chip.formal { background: var(--blue-soft); color: var(--blue); }
      .chip.informal { background: var(--gold-soft); color: var(--gold); }
      .why-card { background: var(--surface-2); border-radius: 9px; padding: 17px; margin-top: 10px; }
      .why-card h2 { font-size: 21px; font-weight: 500; margin: 3px 0 7px; }
      .why-card > p:last-child { margin: 0; font-size: 10px; line-height: 1.7; color: var(--ink-soft); max-width: 760px; }
      .lab-actions { display: flex; gap: 7px; flex-wrap: wrap; margin-top: 14px; }
      .disclaimer { font-size: 8px; color: var(--ink-muted); margin-top: 12px; line-height: 1.55; max-width: 800px; }
      @media (max-width: 1000px) { .translation-layout { grid-template-columns: 1fr; } .example-rail { position: static; display: grid; grid-template-columns: repeat(3, 1fr); } .rail-head { grid-column: span 3; } }
      @media (max-width: 750px) { .translation-hero { grid-template-columns: 1fr; } .example-rail { grid-template-columns: 1fr 1fr; } .rail-head { grid-column: span 2; } .compare-grid, .language-row, .register-grid { grid-template-columns: 1fr; } .comparison-panel { padding: 17px; } }
      @media (max-width: 480px) { .example-rail { grid-template-columns: 1fr; } .rail-head { grid-column: span 1; } }
    `,
  ],
})
export class TranslationPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly speech = inject(SpeechService);
  private readonly toast = inject(ToastService);

  readonly examples = signal<any[]>([]);
  readonly selected = signal<any | null>(null);
  readonly loading = signal(true);
  query = '';

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const items = await firstValueFrom(this.api.get<any[]>('/translation/examples'));
      this.examples.set(items);
      if (items.length) this.selected.set(items[0]);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  select(item: any): void {
    this.selected.set(item);
  }

  async compare(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.query.trim()) return;
    try {
      const result = await firstValueFrom(this.api.post<any>('/translation/compare', { text: this.query }));
      this.selected.set(result);
      if (!this.examples().some((item) => item.id === result.id)) {
        this.examples.update((items) => [result, ...items]);
      }
      this.toast.success(`Matched ${result.zh}`);
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  speak(text: string): void {
    this.speech.speak(text).catch((error) => this.toast.error(error.message));
  }
}
