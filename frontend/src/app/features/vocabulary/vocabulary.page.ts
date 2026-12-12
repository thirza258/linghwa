import { Component, HostListener, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ReviewItem, Vocabulary } from '../../core/models';
import { SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import { EmptyStateComponent } from '../../shared/empty-state.component';
import { IconComponent } from '../../shared/icon.component';
import { ModalComponent } from '../../shared/modal.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

@Component({
  selector: 'app-vocabulary',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent, PageHeaderComponent, EmptyStateComponent, ModalComponent],
  template: `
    <app-page-header
      eyebrow="Vocabulary system · FSRS-inspired"
      title="Vocabulary"
      subtitle="HSK-tagged words with examples, audio, traditional forms, and an adaptive review queue."
    >
      <a class="btn btn-ghost" routerLink="/dictionary"><app-icon name="search" [size]="14" /> Dictionary</a>
      <button class="btn btn-primary" type="button" (click)="openReview()">
        <app-icon name="repeat" [size]="14" /> {{ auth.isAuthenticated() ? 'Review due cards' : 'Start a guest review' }}
      </button>
    </app-page-header>

    <section class="review-banner">
      <div class="banner-glow"></div>
      <div class="banner-main">
        <span class="banner-icon"><app-icon name="repeat" [size]="23" /></span>
        <div>
          <p class="eyebrow" style="color:#e1b28b">Spaced repetition</p>
          @if (auth.isAuthenticated()) {
            <h2>{{ stats()?.due ?? 0 }} card{{ (stats()?.due ?? 0) === 1 ? '' : 's' }} ready for retrieval.</h2>
            <p>Reviewing at the edge of forgetting is what makes vocabulary stick. Ratings adjust stability and the next due date.</p>
          } @else {
            <h2>Try a guest review session.</h2>
            <p>Rate words without an account to practise retrieval. Sign in when you want the schedule saved and adapted between sessions.</p>
          }
        </div>
      </div>
      @if (auth.isAuthenticated()) {
        <div class="banner-stats">
          <div><strong>{{ stats()?.tracked ?? 0 }}</strong><span>tracked</span></div>
          <div><strong>{{ stats()?.mastered ?? 0 }}</strong><span>mastered</span></div>
          <div><strong>{{ stats()?.reviewed_today ?? 0 }}</strong><span>today</span></div>
        </div>
      }
      <button class="btn btn-cream" type="button" (click)="openReview()">Start session <app-icon name="arrow-right" [size]="14" /></button>
    </section>

    <div class="library-head">
      <div><h2>Word library</h2><p>{{ total() }} entries across the HSK ladder.</p></div>
      <div class="library-filters">
        <select class="select compact" [(ngModel)]="level" (ngModelChange)="loadLibrary()" aria-label="Vocabulary level">
          <option [ngValue]="null">All levels</option>
          <option [ngValue]="0">Foundations</option>
          @for (n of [1,2,3,4,5,6,7,8,9]; track n) { <option [ngValue]="n">HSK {{ n }}</option> }
        </select>
        <select class="select compact category" [(ngModel)]="category" (ngModelChange)="loadLibrary()" aria-label="Vocabulary category">
          <option value="all">All topics</option>
          @for (item of categories(); track item.name) { <option [value]="item.name">{{ item.name }}</option> }
        </select>
        <label class="search-box">
          <app-icon name="search" [size]="14" />
          <input [(ngModel)]="search" (ngModelChange)="debouncedLoad()" placeholder="Search a word or meaning…" />
        </label>
      </div>
    </div>

    @if (loading()) {
      <div class="word-grid">
        @for (i of [1,2,3,4,5,6]; track i) { <div class="skeleton" style="height: 175px"></div> }
      </div>
    } @else if (!words().length) {
      <app-empty-state title="No words found" body="Try another level, topic, or search term." icon="layers">
        <button class="btn btn-ghost btn-sm mt-3" type="button" (click)="clearFilters()">Clear filters</button>
      </app-empty-state>
    } @else {
      <div class="word-grid">
        @for (word of words(); track word.id) {
          <article class="word-card">
            <div class="word-top">
              <div>
                <div class="row">
                  <span class="word-hanzi hanzi">{{ word.simplified }}</span>
                  <button class="speak" type="button" (click)="speak(word.simplified)" aria-label="Play pronunciation"><app-icon name="volume" [size]="14" /></button>
                </div>
                <span class="word-pinyin">{{ word.pinyin }}</span>
                @if (word.traditional && word.traditional !== word.simplified) { <span class="traditional hanzi">{{ word.traditional }}</span> }
              </div>
              <div class="word-tags">
                <span class="chip plain">HSK {{ word.hsk_level }}</span>
                @if (word.review_state) { <span class="chip green">{{ word.review_state }}</span> }
              </div>
            </div>
            <p class="word-meaning">{{ meaning(word) }}</p>
            @if (meaningId(word); as idMeaning) { <p class="word-id"><span>ID</span> {{ idMeaning }}</p> }
            @if (word.examples[0]; as example) {
              <div class="word-example">
                <p class="hanzi">{{ example.zh }}</p>
                <span>{{ example.en }}</span>
              </div>
            }
            <div class="word-foot">
              <span class="tag">{{ word.part_of_speech }}</span>
              <span class="tag">{{ word.category }}</span>
              @if (word.measure_word) { <span class="tag">measure: {{ word.measure_word }}</span> }
              <button class="add-review" type="button" (click)="openReview()"><app-icon name="repeat" [size]="11" /> Review</button>
            </div>
          </article>
        }
      </div>
      <div class="pagination">
        <button class="btn btn-ghost btn-sm" type="button" (click)="changePage(-1)" [disabled]="page() <= 1"><app-icon name="arrow-left" [size]="12" /> Previous</button>
        <span>Page {{ page() }} of {{ pages() }}</span>
        <button class="btn btn-ghost btn-sm" type="button" (click)="changePage(1)" [disabled]="page() >= pages()">Next <app-icon name="arrow-right" [size]="12" /></button>
      </div>
    }

    <app-modal [open]="reviewOpen()" title="Review session" subtitle="Rate honestly. The scheduler adapts to difficulty, not to optimism." [wide]="true" (close)="closeReview()">
      @if (!auth.isAuthenticated()) {
        <div class="guest-review-banner">
          <app-icon name="compass" [size]="15" />
          <div><strong>Guest review session</strong><span>Your ratings work for this session but are not saved. <a routerLink="/login">Sign in to keep the schedule.</a></span></div>
        </div>
      }
      @if (reviewLoading()) {
        <div class="review-loading"><span class="spinner"></span><p>Preparing your queue…</p></div>
      } @else if (sessionComplete()) {
        <div class="session-done">
          <div class="done-seal hanzi">记</div>
          <h2>Session complete</h2>
          <p>{{ rated().length }} card{{ rated().length === 1 ? '' : 's' }} reviewed. New intervals are scheduled.</p>
          <div class="done-stats">
            <div><strong>{{ confidentCount() }}</strong><span>confident</span></div>
            <div><strong>{{ reworkCount() }}</strong><span>need rework</span></div>
            @if (auth.isAuthenticated()) {
              <div><strong>+{{ sessionXp() }}</strong><span>XP</span></div>
            } @else {
              <div><strong>Guest</strong><span>not saved</span></div>
            }
          </div>
          <div class="row" style="justify-content:center; gap:8px">
            <button class="btn btn-ghost btn-sm" type="button" (click)="startNewSession()">New session</button>
            <button class="btn btn-primary btn-sm" type="button" (click)="closeReview()">Done</button>
          </div>
        </div>
      } @else if (currentCard(); as item) {
        <div class="review-session">
          <div class="session-top">
            <div class="session-progress">
              <span [style.width.%]="((reviewIndex() + (revealed() ? 1 : 0)) / Math.max(1, reviewItems().length)) * 100"></span>
            </div>
            <span class="text-xs muted">{{ reviewIndex() + 1 }} / {{ reviewItems().length }}</span>
          </div>
          <div class="flashcard" [class.revealed]="revealed()" (click)="reveal()">
            <div class="flash-meta">
              <span class="chip plain">HSK {{ item.vocabulary.hsk_level }}</span>
              <span class="chip plain">{{ item.is_new ? 'New word' : item.state }}</span>
              <button class="speak" type="button" (click)="speak(item.vocabulary.simplified); $event.stopPropagation()"><app-icon name="volume" [size]="16" /></button>
            </div>
            <div class="flash-hanzi hanzi">{{ item.vocabulary.simplified }}</div>
            <div class="flash-pinyin">{{ item.vocabulary.pinyin }}</div>
            @if (item.vocabulary.traditional && item.vocabulary.traditional !== item.vocabulary.simplified) {
              <div class="flash-traditional hanzi">Also written {{ item.vocabulary.traditional }}</div>
            }
            @if (!revealed()) {
              <div class="reveal-hint"><span class="kbd">Space</span> to reveal meaning</div>
            } @else {
              <div class="flash-answer">
                <p class="flash-meaning">{{ meaning(item.vocabulary) }}</p>
                @if (item.vocabulary.examples[0]; as ex) {
                  <div class="flash-example"><p class="hanzi">{{ ex.zh }}</p><span>{{ ex.en }}</span></div>
                }
              </div>
            }
          </div>
          @if (revealed()) {
            <div class="rating-row">
              <button class="rating again" type="button" (click)="rate(1)"><strong>Again</strong><span>1</span><small>forgot</small></button>
              <button class="rating hard" type="button" (click)="rate(2)"><strong>Hard</strong><span>2</span><small>struggled</small></button>
              <button class="rating good" type="button" (click)="rate(3)"><strong>Good</strong><span>3</span><small>recalled</small></button>
              <button class="rating easy" type="button" (click)="rate(4)"><strong>Easy</strong><span>4</span><small>automatic</small></button>
            </div>
            <p class="rating-note">Your rating updates stability and difficulty in the scheduler — it does not simply multiply an interval.</p>
          }
        </div>
      } @else {
        <app-empty-state icon="check" title="Nothing due right now" body="Your queue is clear. New words will enter the session based on your level, or explore the library and come back tomorrow." />
      }
    </app-modal>
  `,
  styles: [
    `
      .review-banner { display: flex; align-items: center; gap: 25px; padding: 23px 25px; border-radius: 14px; background: #25211c; color: #f2e7d6; margin-bottom: 26px; position: relative; overflow: hidden; }
      .banner-glow { position: absolute; width: 280px; height: 280px; right: 12%; top: -170px; background: radial-gradient(circle, rgba(184,120,72,.3), transparent 70%); }
      .banner-main { display: flex; align-items: flex-start; gap: 14px; flex: 1; position: relative; z-index: 1; }
      .banner-icon { width: 44px; height: 44px; border-radius: 11px; display: grid; place-items: center; background: rgba(255,255,255,.08); color: #e4b58a; flex: 0 0 auto; }
      .banner-main h2 { font-size: 23px; font-weight: 500; color: #fff4e5; margin: 3px 0 4px; }
      .banner-main > div > p:last-child { margin: 0; font-size: 9.5px; line-height: 1.6; color: #a99a88; max-width: 500px; }
      .banner-stats { display: flex; gap: 25px; position: relative; z-index: 1; }
      .banner-stats div { text-align: center; }
      .banner-stats strong { display: block; font-family: var(--font-display); font-size: 25px; font-weight: 500; }
      .banner-stats span { font-size: 7.5px; text-transform: uppercase; letter-spacing: .1em; color: #8f8271; }
      .btn-cream { background: #f3e8d8; color: #712622; position: relative; z-index: 1; }
      .library-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 18px; margin-bottom: 14px; flex-wrap: wrap; }
      .library-head h2 { margin: 0; font-size: 25px; font-weight: 500; letter-spacing: -.025em; }
      .library-head p { margin: 3px 0 0; font-size: 10px; color: var(--ink-muted); }
      .library-filters { display: flex; gap: 7px; align-items: center; flex-wrap: wrap; }
      .select.compact { min-height: 36px; padding: 7px 30px 7px 10px; font-size: 10px; width: 115px; background-position: calc(100% - 14px) 15px, calc(100% - 9px) 15px; }
      .select.compact.category { width: 130px; }
      .search-box { display: flex; align-items: center; gap: 6px; height: 36px; border: 1px solid var(--line-strong); border-radius: 8px; padding: 0 10px; background: var(--surface); color: var(--ink-muted); }
      .search-box input { width: 160px; border: 0; outline: 0; background: none; font-size: 10px; color: var(--ink); }
      .word-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 13px; }
      .word-card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 17px; display: flex; flex-direction: column; transition: border-color .18s, transform .18s; }
      .word-card:hover { border-color: var(--line-strong); transform: translateY(-2px); }
      .word-top { display: flex; justify-content: space-between; gap: 10px; }
      .word-hanzi { font-size: 32px; line-height: 1; letter-spacing: .01em; }
      .speak { border: 0; background: none; color: var(--red); opacity: .65; cursor: pointer; display: inline-flex; padding: 1px; }
      .speak:hover { opacity: 1; }
      .word-pinyin { display: block; font-size: 10px; color: var(--red); margin-top: 4px; letter-spacing: .02em; }
      .traditional { display: block; font-size: 9px; color: var(--ink-muted); margin-top: 2px; }
      .word-tags { display: flex; gap: 3px; flex-direction: column; align-items: flex-end; }
      .word-tags .chip { font-size: 7px; padding: 2px 6px; }
      .word-meaning { font-size: 11px; font-weight: 600; color: var(--ink-soft); margin: 12px 0 3px; }
      .word-id { font-size: 8.5px; color: var(--ink-muted); margin: 0 0 8px; }
      .word-id span { color: var(--red); font-weight: 800; margin-right: 3px; }
      .word-example { border-left: 2px solid var(--red-soft); padding-left: 9px; margin: 7px 0 12px; }
      .word-example p { margin: 0; font-size: 10.5px; line-height: 1.5; }
      .word-example span { display: block; font-size: 8px; color: var(--ink-muted); margin-top: 2px; line-height: 1.45; }
      .word-foot { margin-top: auto; display: flex; align-items: center; gap: 4px; flex-wrap: wrap; border-top: 1px solid var(--line); padding-top: 9px; }
      .word-foot .tag { font-size: 7px; padding: 2px 5px; }
      .add-review { margin-left: auto; border: 0; background: none; color: var(--ink-muted); font-size: 8px; cursor: pointer; display: flex; align-items: center; gap: 3px; }
      .add-review:hover { color: var(--red); }
      .pagination { display: flex; align-items: center; justify-content: center; gap: 18px; margin-top: 22px; font-size: 9px; color: var(--ink-muted); }
      .review-loading { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 60px; font-size: 11px; color: var(--ink-muted); }
      .guest-review-banner { display: flex; gap: 8px; align-items: flex-start; padding: 10px 12px; border-radius: 8px; background: var(--gold-soft); color: var(--gold); margin-bottom: 14px; }
      .guest-review-banner strong { display: block; font-size: 9px; color: var(--ink); }
      .guest-review-banner span { display: block; font-size: 8px; color: var(--ink-muted); margin-top: 2px; line-height: 1.45; }
      .guest-review-banner a { color: var(--red); font-weight: 700; }
      .session-top { display: flex; align-items: center; gap: 12px; margin-bottom: 17px; }
      .session-progress { flex: 1; height: 4px; border-radius: 99px; background: var(--surface-3); overflow: hidden; }
      .session-progress span { display: block; height: 100%; background: var(--red); border-radius: inherit; transition: width .3s; }
      .flashcard { border: 1px solid var(--line); border-radius: 14px; min-height: 300px; padding: 25px; display: flex; flex-direction: column; align-items: center; text-align: center; background: linear-gradient(150deg, var(--surface), var(--surface-2)); cursor: pointer; }
      .flash-meta { display: flex; align-items: center; gap: 5px; align-self: stretch; margin-bottom: 20px; }
      .flash-meta .speak { margin-left: auto; }
      .flash-hanzi { font-size: clamp(86px, 12vw, 150px); line-height: 1; margin-top: 11px; }
      .flash-pinyin { color: var(--red); font-size: 15px; margin-top: 13px; letter-spacing: .03em; }
      .flash-traditional { color: var(--ink-muted); font-size: 10px; margin-top: 5px; }
      .reveal-hint { margin-top: auto; padding-top: 25px; font-size: 9px; color: var(--ink-muted); }
      .flash-answer { margin-top: 19px; padding-top: 17px; border-top: 1px solid var(--line); width: min(490px, 100%); }
      .flash-meaning { font-size: 18px; font-weight: 600; margin: 0 0 10px; }
      .flash-example { background: var(--surface); border-radius: 8px; padding: 11px; }
      .flash-example p { margin: 0; font-size: 12px; }
      .flash-example span { display: block; font-size: 9px; color: var(--ink-muted); margin-top: 3px; }
      .rating-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 14px; }
      .rating { border: 1px solid var(--line-strong); border-radius: 9px; background: var(--surface); padding: 10px 7px; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 2px; transition: border-color .15s, background .15s; }
      .rating:hover { border-color: var(--red); }
      .rating strong { font-size: 10px; }
      .rating span { font-size: 8px; color: var(--ink-muted); }
      .rating small { font-size: 7px; color: var(--ink-muted); text-transform: uppercase; letter-spacing: .06em; }
      .rating.again strong { color: var(--red); }
      .rating.hard strong { color: var(--gold); }
      .rating.good strong { color: var(--green); }
      .rating.easy strong { color: var(--blue); }
      .rating-note { text-align: center; font-size: 8px; color: var(--ink-muted); margin: 9px 0 0; }
      .session-done { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 20px; }
      .done-seal { width: 55px; height: 55px; display: grid; place-items: center; border: 1px solid var(--red); color: var(--red); border-radius: 9px; font-size: 29px; transform: rotate(-2deg); }
      .session-done h2 { font-size: 27px; font-weight: 500; margin: 9px 0 0; }
      .session-done > p { font-size: 11px; color: var(--ink-muted); margin: 0; }
      .done-stats { display: flex; gap: 26px; padding: 14px 25px; background: var(--surface-2); border-radius: 9px; margin: 9px 0; }
      .done-stats div { text-align: center; }
      .done-stats strong { display: block; font-family: var(--font-display); font-size: 22px; font-weight: 500; }
      .done-stats span { font-size: 8px; color: var(--ink-muted); text-transform: uppercase; letter-spacing: .07em; }
      @media (max-width: 1050px) { .word-grid { grid-template-columns: repeat(2, 1fr); } .review-banner { flex-wrap: wrap; } }
      @media (max-width: 640px) {
        .word-grid { grid-template-columns: 1fr; }
        .review-banner { padding: 18px; gap: 15px; }
        .banner-stats { order: 3; width: 100%; justify-content: space-around; }
        .banner-actions { width: 100%; }
        .library-filters { width: 100%; }
        .search-box { flex: 1; }
        .search-box input { width: 100%; }
        .flash-hanzi { font-size: 96px; }
      }
    `,
  ],
})
export class VocabularyPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly speech = inject(SpeechService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);
  private searchTimer?: ReturnType<typeof setTimeout>;

  readonly words = signal<Vocabulary[]>([]);
  readonly categories = signal<{ name: string; count: number }[]>([]);
  readonly stats = signal<any | null>(null);
  readonly loading = signal(true);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pages = signal(1);
  level: number | null = null;
  category = 'all';
  search = '';

  readonly reviewOpen = signal(false);
  readonly reviewLoading = signal(false);
  readonly reviewItems = signal<ReviewItem[]>([]);
  readonly reviewIndex = signal(0);
  readonly revealed = signal(false);
  readonly sessionComplete = signal(false);
  readonly rated = signal<number[]>([]);
  readonly Math = Math;

  ngOnInit(): void {
    void this.loadLibrary();
    void this.loadStats();
    void firstValueFrom(this.api.get<{ name: string; count: number }[]>('/vocabulary/categories'))
      .then((items) => this.categories.set(items))
      .catch(() => undefined);
  }

  async loadLibrary(): Promise<void> {
    this.loading.set(true);
    try {
      const response = await firstValueFrom(
        this.api.get<{ items: Vocabulary[]; total: number; page: number; pages: number }>('/vocabulary', {
          level: this.level,
          category: this.category,
          search: this.search,
          page: this.page(),
          page_size: 24,
        })
      );
      this.words.set(response.items);
      this.total.set(response.total);
      this.pages.set(response.pages);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async loadStats(): Promise<void> {
    try {
      this.stats.set(await firstValueFrom(this.api.get<any>('/reviews/stats')));
    } catch {
      this.stats.set(null);
    }
  }

  debouncedLoad(): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.page.set(1);
      void this.loadLibrary();
    }, 280);
  }

  changePage(delta: number): void {
    this.page.set(Math.max(1, Math.min(this.pages(), this.page() + delta)));
    void this.loadLibrary();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  clearFilters(): void {
    this.level = null;
    this.category = 'all';
    this.search = '';
    this.page.set(1);
    void this.loadLibrary();
  }

  meaning(word: any): string {
    return word.meanings?.['en'] ?? Object.values(word.meanings ?? {})[0] ?? '—';
  }

  meaningId(word: Vocabulary): string | undefined {
    return word.meanings?.['id'];
  }

  speak(text: string): void {
    this.speech.speak(text).catch((error) => this.toast.error(error.message));
  }

  async openReview(): Promise<void> {
    this.reviewOpen.set(true);
    this.reviewLoading.set(true);
    this.sessionComplete.set(false);
    this.rated.set([]);
    this.reviewIndex.set(0);
    this.revealed.set(false);
    try {
      const response = await firstValueFrom(this.api.get<{ items: ReviewItem[] }>('/reviews/queue', { limit: 20 }));
      this.reviewItems.set(response.items);
      if (!response.items.length) this.sessionComplete.set(true);
    } catch (error) {
      this.toast.error(errorMessage(error));
      this.reviewOpen.set(false);
    } finally {
      this.reviewLoading.set(false);
    }
  }

  startNewSession(): void {
    void this.openReview();
  }

  closeReview(): void {
    this.reviewOpen.set(false);
    void this.loadStats();
    void this.loadLibrary();
  }

  currentCard(): ReviewItem | null {
    return this.reviewItems()[this.reviewIndex()] ?? null;
  }

  reveal(): void {
    if (!this.revealed()) this.revealed.set(true);
  }

  async rate(rating: number): Promise<void> {
    const card = this.currentCard();
    if (!card) return;
    try {
      await firstValueFrom(
        this.api.post('/reviews', { vocabulary_id: card.vocabulary.id, rating, response_ms: 2500 })
      );
      this.rated.update((items) => [...items, rating]);
      if (this.reviewIndex() + 1 >= this.reviewItems().length) {
        this.sessionComplete.set(true);
        void this.loadStats();
      } else {
        this.reviewIndex.update((index) => index + 1);
        this.revealed.set(false);
      }
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  confidentCount(): number {
    return this.rated().filter((rating) => rating >= 3).length;
  }

  reworkCount(): number {
    return this.rated().filter((rating) => rating < 3).length;
  }

  sessionXp(): number {
    return this.rated().reduce((sum, rating) => sum + ({ 1: 2, 2: 4, 3: 6, 4: 8 }[rating] ?? 0), 0);
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (!this.reviewOpen() || this.reviewLoading() || this.sessionComplete()) return;
    if (event.code === 'Space') {
      event.preventDefault();
      if (this.revealed()) return;
      this.reveal();
    }
    if (this.revealed() && ['1', '2', '3', '4'].includes(event.key)) {
      event.preventDefault();
      void this.rate(Number(event.key));
    }
  }
}