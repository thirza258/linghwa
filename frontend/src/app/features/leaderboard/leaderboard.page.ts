import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

@Component({
  selector: 'app-leaderboard',
  standalone: true,
  imports: [RouterLink, IconComponent, AvatarComponent, PageHeaderComponent],
  template: `
    <app-page-header
      eyebrow="Community · weekly consistency"
      title="Leaderboard"
      subtitle="XP rewards lessons, reviews, writing, speaking, and completed examinations. The point is not the rank; it is the rhythm it makes visible."
    >
      <a class="btn btn-ghost" routerLink="/progress"><app-icon name="chart" [size]="14" /> My analytics</a>
    </app-page-header>

    @if (loading()) {
      <div class="leader-layout"><div class="skeleton" style="height: 380px"></div><div class="skeleton" style="height: 380px"></div></div>
    } @else if (!leaders().length) {
      <div class="card card-pad center muted">Leaderboard data is unavailable.</div>
    } @else {
      <div class="leader-layout">
        <section class="leader-main">
          <div class="podium">
            @for (person of podium(); track person.id) {
              <div class="podium-card" [class.first]="person.rank === 1" [class.me]="person.is_me">
                <span class="rank-badge">{{ person.rank }}</span>
                @if (person.rank === 1) { <span class="crown"><app-icon name="trophy" [size]="19" /></span> }
                <app-avatar [name]="person.name" [color]="person.avatar_color" [size]="person.rank === 1 ? 66 : 52" />
                <strong>{{ person.name }}</strong>
                <span class="podium-level">{{ person.level }}</span>
                <div class="podium-xp"><app-icon name="zap" [size]="12" /> {{ person.xp }} XP</div>
                <div class="podium-streak"><app-icon name="flame" [size]="11" /> {{ person.streak }} days</div>
              </div>
            }
          </div>

          <div class="table-card card">
            <div class="table-head"><div><h2>All learners</h2><p>{{ leaders().length }} ranked · resets {{ reset() }}</p></div><span class="chip gold">Top {{ leaders().length }}</span></div>
            <div class="leader-rows">
              @for (person of leaders(); track person.id) {
                <div class="leader-row" [class.me]="person.is_me">
                  <span class="rank" [class.top]="person.rank <= 3">{{ person.rank }}</span>
                  <app-avatar [name]="person.name" [color]="person.avatar_color" [size]="34" />
                  <div class="leader-name"><strong>{{ person.name }} @if (person.is_me) { <em>You</em> }</strong><span>{{ person.level }}</span></div>
                  <span class="streak"><app-icon name="flame" [size]="12" /> {{ person.streak }}</span>
                  <span class="xp">{{ person.xp }} <small>XP</small></span>
                </div>
              }
            </div>
          </div>
        </section>

        <aside class="leader-side">
          <div class="side-card me-card">
            <p class="eyebrow">Your standing</p>
            @if (meCard(); as me) {
              <div class="me-head"><app-avatar [name]="me.name" [color]="me.avatar_color" [size]="48" /><div><strong>#{{ me.rank }}</strong><span>{{ me.level }}</span></div></div>
              <div class="me-stats">
                <div><strong>{{ me.xp }}</strong><span>XP</span></div>
                <div><strong>{{ me.streak }}</strong><span>day streak</span></div>
              </div>
              <p>Consistency compounds. One focused session today is worth more than a perfect plan for next week.</p>
              <a class="btn btn-primary btn-sm w-full" routerLink="/dashboard">Continue learning <app-icon name="arrow-right" [size]="12" /></a>
            }
          </div>
          <div class="side-card">
            <p class="eyebrow">How XP works</p>
            <div class="xp-rule"><span><app-icon name="book-open" [size]="13" /></span><div><strong>Complete a lesson</strong><small>15–42 XP depending on level</small></div></div>
            <div class="xp-rule"><span><app-icon name="repeat" [size]="13" /></span><div><strong>Review a card</strong><small>2–8 XP by recall difficulty</small></div></div>
            <div class="xp-rule"><span><app-icon name="pen" [size]="13" /></span><div><strong>Finish an exercise</strong><small>10–12 XP when correct</small></div></div>
            <div class="xp-rule"><span><app-icon name="clipboard" [size]="13" /></span><div><strong>Submit a mock exam</strong><small>30+ XP plus performance bonus</small></div></div>
          </div>
          <div class="side-card warm">
            <p class="eyebrow">The only real competition</p>
            <p class="quote hanzi">胜人者有力，自胜者强。</p>
            <span class="translation">He who defeats others has strength; he who defeats himself is truly powerful.</span>
            <span class="source">— Laozi</span>
          </div>
        </aside>
      </div>
    }
  `,
  styles: [
    `
      .leader-layout { display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 17px; align-items: start; }
      .leader-main { display: flex; flex-direction: column; gap: 15px; }
      .podium { display: grid; grid-template-columns: 1fr 1.15fr 1fr; gap: 8px; align-items: end; }
      .podium-card { background: var(--surface); border: 1px solid var(--line); border-radius: 13px; padding: 21px 14px; text-align: center; display: flex; flex-direction: column; align-items: center; position: relative; }
      .podium-card.first { background: #26221d; color: #f3e8d8; border-color: #26221d; padding-top: 29px; }
      .podium-card.me { border-color: var(--red); }
      .rank-badge { position: absolute; top: 11px; left: 13px; font-family: var(--font-display); font-size: 16px; color: var(--ink-muted); }
      .podium-card.first .rank-badge { color: #d5a66c; }
      .crown { position: absolute; top: 11px; right: 13px; color: #d5a66c; }
      .podium-card > strong { margin-top: 9px; font-size: 11px; }
      .podium-card.first > strong { color: #fff5e7; }
      .podium-level { font-size: 8px; color: var(--ink-muted); margin-top: 2px; }
      .podium-xp { display: flex; align-items: center; gap: 4px; margin-top: 11px; font-size: 13px; font-weight: 700; color: var(--gold); }
      .podium-card.first .podium-xp { color: #e0b17b; }
      .podium-streak { display: flex; align-items: center; gap: 3px; font-size: 7px; color: var(--ink-muted); margin-top: 3px; }
      .table-card { overflow: hidden; }
      .table-head { display: flex; justify-content: space-between; align-items: center; padding: 17px 20px; border-bottom: 1px solid var(--line); }
      .table-head h2 { font-size: 21px; font-weight: 500; margin: 0; }
      .table-head p { font-size: 7.5px; color: var(--ink-muted); margin: 2px 0 0; }
      .table-head .chip { font-size: 7px; }
      .leader-rows { display: flex; flex-direction: column; }
      .leader-row { display: flex; align-items: center; gap: 11px; padding: 10px 18px; border-bottom: 1px solid var(--line); }
      .leader-row:last-child { border-bottom: 0; }
      .leader-row.me { background: var(--red-soft); }
      .rank { width: 20px; font-family: var(--font-display); font-size: 14px; color: var(--ink-muted); }
      .rank.top { color: var(--gold); }
      .leader-name { flex: 1; }
      .leader-name strong { display: block; font-size: 9.5px; }
      .leader-name strong em { font-style: normal; color: var(--red); font-size: 6px; background: var(--surface); border-radius: 3px; padding: 1px 4px; margin-left: 4px; text-transform: uppercase; letter-spacing: .07em; }
      .leader-name span { display: block; font-size: 7px; color: var(--ink-muted); margin-top: 1px; }
      .streak { display: flex; align-items: center; gap: 3px; font-size: 8px; color: var(--ink-muted); width: 50px; }
      .xp { font-size: 10px; font-weight: 700; color: var(--ink); width: 65px; text-align: right; }
      .xp small { font-size: 6px; color: var(--ink-muted); font-weight: 600; }
      .leader-side { display: flex; flex-direction: column; gap: 11px; position: sticky; top: calc(var(--header) + 16px); }
      .side-card { background: var(--surface); border: 1px solid var(--line); border-radius: 11px; padding: 17px; }
      .me-card { background: linear-gradient(145deg, var(--red-soft), var(--surface)); }
      .me-head { display: flex; align-items: center; gap: 11px; margin: 9px 0 12px; }
      .me-head strong { display: block; font-family: var(--font-display); font-size: 29px; font-weight: 500; line-height: 1; }
      .me-head span { display: block; font-size: 8px; color: var(--ink-muted); margin-top: 2px; }
      .me-stats { display: flex; gap: 20px; padding: 9px 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); margin-bottom: 9px; }
      .me-stats strong { display: block; font-size: 15px; }
      .me-stats span { display: block; font-size: 7px; color: var(--ink-muted); }
      .me-card > p:not(.eyebrow) { font-size: 8px; color: var(--ink-muted); line-height: 1.55; margin: 0 0 10px; }
      .xp-rule { display: flex; gap: 7px; padding: 6px 0; border-bottom: 1px solid var(--line); }
      .xp-rule:last-child { border-bottom: 0; }
      .xp-rule > span { width: 24px; height: 24px; display: grid; place-items: center; border-radius: 5px; background: var(--surface-2); color: var(--red); flex: 0 0 auto; }
      .xp-rule strong { display: block; font-size: 8px; }
      .xp-rule small { display: block; font-size: 7px; color: var(--ink-muted); margin-top: 1px; }
      .side-card.warm { text-align: center; background: var(--surface-2); }
      .quote { font-size: 15px; line-height: 1.6; margin: 7px 0; color: var(--red-deep); }
      .translation { display: block; font-family: var(--font-display); font-size: 9.5px; font-style: italic; color: var(--ink-muted); line-height: 1.5; }
      .source { display: block; font-size: 6.5px; text-transform: uppercase; letter-spacing: .1em; color: var(--gold); font-weight: 800; margin-top: 6px; }
      @media (max-width: 1000px) { .leader-layout { grid-template-columns: 1fr; } .leader-side { position: static; display: grid; grid-template-columns: repeat(3, 1fr); } }
      @media (max-width: 750px) { .leader-side { grid-template-columns: 1fr; } .podium { grid-template-columns: 1fr 1fr; } .podium-card.first { grid-column: span 2; grid-row: 1; } }
      @media (max-width: 500px) { .podium { grid-template-columns: 1fr; } .podium-card.first { grid-column: span 1; } }
    `,
  ],
})
export class LeaderboardPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly leaders = signal<any[]>([]);
  readonly reset = signal('Monday 00:00 UTC');
  readonly loading = signal(true);

  readonly podium = computed(() => {
    const top = this.leaders().slice(0, 3);
    if (top.length === 3) return [top[1], top[0], top[2]];
    return top;
  });

  readonly meCard = computed(() => this.leaders().find((leader) => leader.is_me) ?? null);

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const response = await firstValueFrom(this.api.get<{ leaders: any[]; weekly_reset: string }>('/leaderboard', { limit: 50 }));
      this.leaders.set(response.leaders);
      this.reset.set(response.weekly_reset);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
