import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { GrammarPoint } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EmptyStateComponent } from '../../shared/empty-state.component';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

@Component({
  selector: 'app-grammar',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent, PageHeaderComponent, EmptyStateComponent],
  template: `
    <app-page-header
      eyebrow="Grammar academy"
      title="The architecture of Chinese"
      subtitle="Structures, usage boundaries, contrasts, and the mistakes learners actually make."
    >
      <a class="btn btn-ghost" routerLink="/tutor"><app-icon name="sparkles" [size]="14" /> Ask a grammar question</a>
    </app-page-header>

    <div class="grammar-hero">
      <div class="hero-copy">
        <p class="eyebrow" style="color:#e1b38b">Learn the pattern, not the translation</p>
        <h2>Chinese grammar is<br />a system of positions.</h2>
        <p>Word order, aspect, and particles do the work that inflection does in other languages. Every reference here gives you the formula, the boundaries, and a contrast.</p>
      </div>
      <div class="hero-formula">
        <span class="formula-label">Example</span>
        <p class="hanzi">我 <em>把</em> 书 放在 桌子上了。</p>
        <span class="formula-trans">Subject + 把 + object + verb + result</span>
        <div class="formula-pills"><span>disposal</span><span>result complement</span><span>sentence-final 了</span></div>
      </div>
    </div>

    <div class="grammar-toolbar">
      <div class="tabs">
        <button class="tab" [class.active]="level() === null" (click)="setLevel(null)">All levels</button>
        <button class="tab" [class.active]="level() === 0" (click)="setLevel(0)">Foundations</button>
        @for (n of [1,2,3,4,5,6]; track n) {
          <button class="tab" [class.active]="level() === n" (click)="setLevel(n)">HSK {{ n }}</button>
        }
      </div>
      <label class="search-box">
        <app-icon name="search" [size]="14" />
        <input [ngModel]="searchTerm()" (ngModelChange)="searchTerm.set($event)" placeholder="Search a structure or particle…" />
      </label>
    </div>

    @if (loading()) {
      <div class="grammar-grid">
        @for (i of [1,2,3,4,5,6]; track i) { <div class="skeleton" style="height: 220px"></div> }
      </div>
    } @else if (!filtered().length) {
      <app-empty-state icon="type" title="No grammar points match" body="Try another level or search for a particle such as 了, 把, or 被." />
    } @else {
      @for (group of grouped(); track group.level) {
        <section class="level-group">
          <div class="level-head">
            <span class="level-tag">{{ group.level === 0 ? 'Foundation' : 'HSK ' + group.level }}</span>
            <span class="level-line"></span>
            <span class="text-xs muted">{{ group.items.length }} point{{ group.items.length === 1 ? '' : 's' }}</span>
          </div>
          <div class="grammar-grid">
            @for (point of group.items; track point.id) {
              <a class="grammar-card hover-lift" [routerLink]="['/grammar', point.id]">
                <div class="row-between">
                  <span class="hanzi grammar-zh">{{ point.title_zh }}</span>
                  <app-icon name="arrow-right" [size]="14" />
                </div>
                <h3>{{ point.title }}</h3>
                <div class="structure">{{ point.structure }}</div>
                <p>{{ point.explanation }}</p>
                <div class="grammar-example">
                  <p class="hanzi">{{ point.examples[0]?.zh }}</p>
                  <span>{{ point.examples[0]?.en }}</span>
                </div>
                <span class="view-link">Open reference <app-icon name="arrow-right" [size]="11" /></span>
              </a>
            }
          </div>
        </section>
      }
    }
  `,
  styles: [
    `
      .grammar-hero { display: grid; grid-template-columns: 1.1fr .9fr; gap: 30px; background: #26221d; border-radius: 16px; color: #f4eadb; padding: 28px; margin-bottom: 24px; align-items: center; }
      .hero-copy h2 { color: #fff6e9; font-size: clamp(28px, 3.4vw, 40px); font-weight: 500; letter-spacing: -.04em; margin: 8px 0 10px; }
      .hero-copy > p:last-child { font-size: 10.5px; line-height: 1.7; color: #a99b89; max-width: 480px; margin: 0; }
      .hero-formula { border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.035); border-radius: 11px; padding: 20px; }
      .formula-label { font-size: 7px; letter-spacing: .14em; text-transform: uppercase; color: #b6895b; font-weight: 800; }
      .hero-formula p { font-size: 20px; margin: 9px 0 7px; color: #f4e6d2; }
      .hero-formula p em { color: #d57666; font-style: normal; }
      .formula-trans { font-family: monospace; font-size: 8px; color: #9e907f; letter-spacing: .02em; }
      .formula-pills { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 13px; }
      .formula-pills span { border: 1px solid rgba(255,255,255,.1); border-radius: 99px; padding: 3px 7px; font-size: 7px; color: #ad9e8c; }
      .grammar-toolbar { display: flex; justify-content: space-between; gap: 15px; align-items: center; margin-bottom: 24px; flex-wrap: wrap; }
      .grammar-toolbar .tabs { border-bottom: 0; }
      .grammar-toolbar .tab { padding: 7px 10px; font-size: 10px; border-radius: 6px; }
      .grammar-toolbar .tab.active { background: var(--red-soft); border-bottom-color: transparent; }
      .search-box { display: flex; align-items: center; gap: 6px; height: 35px; border: 1px solid var(--line-strong); border-radius: 8px; padding: 0 10px; background: var(--surface); color: var(--ink-muted); }
      .search-box input { border: 0; outline: 0; background: none; font-size: 10px; width: 220px; color: var(--ink); }
      .level-group { margin-bottom: 30px; }
      .level-head { display: flex; align-items: center; gap: 10px; margin-bottom: 11px; }
      .level-tag { font-size: 8px; font-weight: 800; color: var(--red); text-transform: uppercase; letter-spacing: .1em; }
      .level-line { flex: 1; height: 1px; background: var(--line); }
      .grammar-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
      .grammar-card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 18px; text-decoration: none; display: flex; flex-direction: column; min-height: 250px; }
      .grammar-zh { font-size: 20px; color: var(--red); }
      .grammar-card > .row-between > app-icon { color: var(--ink-muted); }
      .grammar-card h3 { font-size: 19px; font-weight: 500; margin: 10px 0 8px; letter-spacing: -.015em; }
      .structure { font-family: monospace; font-size: 9px; padding: 7px 9px; background: var(--red-soft); color: var(--red); border-radius: 5px; margin-bottom: 10px; }
      .grammar-card > p { font-size: 9.5px; line-height: 1.6; color: var(--ink-muted); margin: 0 0 12px; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
      .grammar-example { border-left: 2px solid var(--line-strong); padding-left: 8px; margin-top: auto; }
      .grammar-example p { margin: 0; font-size: 10px; }
      .grammar-example span { display: block; font-size: 8px; color: var(--ink-muted); margin-top: 2px; }
      .view-link { display: flex; align-items: center; gap: 3px; font-size: 8px; color: var(--red); font-weight: 800; margin-top: 11px; }
      @media (max-width: 1050px) { .grammar-grid { grid-template-columns: repeat(2, 1fr); } .grammar-hero { grid-template-columns: 1fr; } }
      @media (max-width: 680px) {
        .grammar-grid { grid-template-columns: 1fr; }
        .search-box { width: 100%; }
        .search-box input { width: 100%; }
        .grammar-toolbar .tabs { overflow-x: auto; width: 100%; }
      }
    `,
  ],
})
export class GrammarPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly points = signal<GrammarPoint[]>([]);
  readonly loading = signal(true);
  readonly level = signal<number | null>(null);
  readonly searchTerm = signal('');

  readonly filtered = computed(() => {
    const needle = this.searchTerm().trim().toLowerCase();
    return this.points().filter((point) => {
      if (this.level() !== null && point.level !== this.level()) return false;
      if (!needle) return true;
      return [point.title, point.title_zh, point.structure, point.explanation]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  });

  readonly grouped = computed(() => {
    const groups = new Map<number, GrammarPoint[]>();
    for (const point of this.filtered()) {
      if (!groups.has(point.level)) groups.set(point.level, []);
      groups.get(point.level)!.push(point);
    }
    return [...groups.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([level, items]) => ({ level, items }));
  });

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.points.set(await firstValueFrom(this.api.get<GrammarPoint[]>('/grammar')));
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  setLevel(level: number | null): void {
    this.level.set(level);
  }
}