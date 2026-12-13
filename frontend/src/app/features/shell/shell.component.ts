import { Component, HostListener, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { ThemeService } from '../../core/theme.service';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { LanguageSelectorComponent } from '../../shared/language-selector.component';
import { LogoComponent } from '../../shared/logo.component';
import { TranslatePipe } from '../../shared/translate.pipe';

interface NavItem {
  label: string;
  path: string;
  icon: string;
  exact?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    FormsModule,
    IconComponent,
    LogoComponent,
    AvatarComponent,
    LanguageSelectorComponent,
    TranslatePipe,
  ],
  template: `
    <div class="shell">
      <aside class="sidebar" [class.open]="menuOpen()">
        <a class="brand" routerLink="/dashboard" aria-label="Mandarin Academy dashboard">
          <app-logo />
        </a>

        <nav class="nav" aria-label="Main navigation">
          @for (group of groups; track group.label) {
            <div class="nav-group">
              <span class="nav-label">{{ group.label | translate }}</span>
              @for (item of group.items; track item.path) {
                <a
                  class="nav-link"
                  [routerLink]="item.path"
                  routerLinkActive="active"
                  [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
                  (click)="closeMenu()"
                >
                  <app-icon [name]="item.icon" [size]="17" />
                  <span>{{ item.label | translate }}</span>
                  @if (item.path === '/vocabulary' && dueCount() > 0) {
                    <span class="count">{{ dueCount() }}</span>
                  }
                </a>
              }
            </div>
          }

          @if (auth.isStaff()) {
            <div class="nav-group">
              <span class="nav-label">{{ 'common.manage' | translate }}</span>
              <a class="nav-link" routerLink="/teacher" routerLinkActive="active" (click)="closeMenu()">
                <app-icon name="users" [size]="17" /><span>{{ 'navigation.teacher' | translate }}</span>
              </a>
              @if (auth.isAdmin()) {
                <a class="nav-link" routerLink="/admin" routerLinkActive="active" (click)="closeMenu()">
                  <app-icon name="shield" [size]="17" /><span>{{ 'navigation.admin' | translate }}</span>
                </a>
              }
            </div>
          }
        </nav>

        <div class="sidebar-foot">
          <div class="plan">
            <div class="row-between">
              <span class="plan-name">{{ 'common.learner_plan' | translate }}</span>
              <span class="chip gold">{{ 'common.free' | translate }}</span>
            </div>
            <p>{{ 'common.plan_description' | translate }}</p>
            <a [routerLink]="auth.isAuthenticated() ? '/settings' : '/register'" class="plan-link">{{ (auth.isAuthenticated() ? 'common.view_plans' : 'common.see_plans') | translate }} <app-icon name="arrow-right" [size]="13" /></a>
          </div>
          @if (auth.user(); as user) {
            <div class="side-user">
              <app-avatar [name]="user.full_name" [color]="user.avatar_color" [size]="38" />
              <div class="grow">
                <strong>{{ user.full_name }}</strong>
                <span>{{ user.profile?.current_level === 0 ? ('common.foundations' | translate) : 'HSK ' + (user.profile?.current_level ?? 1) }}</span>
              </div>
              <button class="icon-btn" type="button" (click)="auth.logout()" [attr.aria-label]="'common.sign_out' | translate">
                <app-icon name="logout" [size]="16" />
              </button>
            </div>
          } @else {
            <div class="side-user guest-side">
              <span class="guest-avatar"><app-icon name="compass" [size]="17" /></span>
              <div class="grow">
                <strong>{{ 'common.exploring_guest' | translate }}</strong>
                <span>{{ 'common.sign_in_to_save' | translate }}</span>
              </div>
              <a class="icon-btn" routerLink="/login" aria-label="Sign in"><app-icon name="arrow-right" [size]="15" /></a>
            </div>
          }
        </div>
      </aside>

      @if (menuOpen()) {
        <div class="drawer-backdrop" (click)="closeMenu()"></div>
      }

      <div class="main">
        <header class="topbar">
          <button class="icon-btn menu-btn" type="button" (click)="menuOpen.set(true)" aria-label="Open menu">
            <app-icon name="menu" [size]="20" />
          </button>

          <form class="top-search" (submit)="search($event)">
            <app-icon name="search" [size]="16" />
            <input
              [(ngModel)]="searchQuery"
              name="globalSearch"
              [placeholder]="'common.search_placeholder' | translate"
              autocomplete="off"
              [attr.aria-label]="'common.search' | translate"
            />
            <span class="kbd">/</span>
          </form>

          <div class="top-actions">
            @if (auth.isAuthenticated()) {
              <a class="streak" routerLink="/progress" [title]="'dashboard.dash_stat_streak' | translate">
                <app-icon name="flame" [size]="16" />
                <strong>{{ auth.user()?.streak_count ?? 0 }}</strong>
                <span>{{ 'dashboard.dash_stat_streak' | translate }}</span>
              </a>
              <span class="xp"><app-icon name="zap" [size]="15" /> {{ auth.user()?.xp ?? 0 }} XP</span>
            }
            <app-language-selector />
            <button class="icon-btn" type="button" (click)="theme.toggle()" [attr.aria-label]="(theme.isDark() ? 'common.light_mode' : 'common.dark_mode') | translate">
              <app-icon [name]="theme.isDark() ? 'sun' : 'moon'" [size]="17" />
            </button>
            @if (auth.isAuthenticated()) {
            <div class="profile-wrap">
              <button class="avatar-trigger" type="button" (click)="toggleProfile($event)" aria-label="Open account menu">
                <app-avatar
                  [name]="auth.user()?.full_name ?? 'Learner'"
                  [color]="auth.user()?.avatar_color ?? '#a33a34'"
                  [size]="38"
                />
              </button>
              @if (profileOpen()) {
                <div class="profile-menu">
                  <div class="profile-head">
                    <strong>{{ auth.user()?.full_name }}</strong>
                    <span>{{ auth.user()?.email }}</span>
                  </div>
                  <a routerLink="/settings" (click)="profileOpen.set(false)">
                    <app-icon name="settings" [size]="15" /> {{ 'navigation.settings' | translate }}
                  </a>
                  <a routerLink="/progress" (click)="profileOpen.set(false)">
                    <app-icon name="chart" [size]="15" /> {{ 'navigation.progress' | translate }}
                  </a>
                  @if (auth.isStaff()) {
                    <a routerLink="/teacher" (click)="profileOpen.set(false)">
                      <app-icon name="users" [size]="15" /> {{ 'navigation.teacher' | translate }}
                    </a>
                  }
                  <button type="button" class="danger" (click)="auth.logout()">
                    <app-icon name="logout" [size]="15" /> {{ 'common.sign_out' | translate }}
                  </button>
                </div>
              }
            </div>
            } @else {
              <span class="guest-chip">{{ 'common.guest' | translate }}</span>
              <a class="guest-login" routerLink="/login">{{ 'navigation.sign_in' | translate }}</a>
              <a class="btn btn-primary btn-sm guest-cta" routerLink="/register">{{ 'common.save_progress' | translate }}</a>
            }
          </div>
        </header>

        <main class="content">
          <router-outlet />
        </main>
      </div>

        <nav class="bottom-nav" aria-label="Mobile navigation">
        <a routerLink="/dashboard" routerLinkActive="active"><app-icon name="home" [size]="19" /><span>{{ 'navigation.dashboard' | translate }}</span></a>
        <a routerLink="/paths" routerLinkActive="active"><app-icon name="map" [size]="19" /><span>{{ 'navigation.learning_paths' | translate }}</span></a>
        <a routerLink="/vocabulary" routerLinkActive="active"><app-icon name="layers" [size]="19" /><span>{{ 'navigation.vocabulary' | translate }}</span></a>
        <a routerLink="/exams" routerLinkActive="active"><app-icon name="clipboard" [size]="19" /><span>{{ 'navigation.exams' | translate }}</span></a>
        <a routerLink="/tutor" routerLinkActive="active"><app-icon name="sparkles" [size]="19" /><span>{{ 'navigation.tutor' | translate }}</span></a>
      </nav>
    </div>
  `,
  styles: [
    `
      .shell { min-height: 100vh; }
      .sidebar {
        position: fixed; inset: 0 auto 0 0; width: var(--sidebar); z-index: 40;
        display: flex; flex-direction: column; padding: 22px 16px 16px;
        background: color-mix(in srgb, var(--surface) 88%, transparent);
        backdrop-filter: blur(18px); border-right: 1px solid var(--line);
      }
      .brand { padding: 6px 10px 22px; text-decoration: none; display: block; }
      .nav { flex: 1; overflow-y: auto; padding-right: 3px; scrollbar-width: thin; }
      .nav-group { margin-bottom: 19px; }
      .nav-label {
        display: block; padding: 0 12px 7px; font-size: 9px; letter-spacing: .18em;
        text-transform: uppercase; color: var(--ink-muted); font-weight: 800;
      }
      .nav-link {
        position: relative; display: flex; align-items: center; gap: 11px; padding: 9px 12px;
        border-radius: 8px; color: var(--ink-soft); text-decoration: none; font-size: 12.5px;
        font-weight: 600; margin-bottom: 2px; transition: background .14s, color .14s;
      }
      .nav-link:hover { background: var(--surface-2); color: var(--ink); }
      .nav-link.active { background: var(--red-soft); color: var(--red); }
      .nav-link.active::before {
        content: ''; position: absolute; left: 0; width: 3px; height: 18px;
        border-radius: 99px; background: var(--red);
      }
      .count {
        margin-left: auto; min-width: 19px; height: 18px; padding: 0 5px; border-radius: 99px;
        background: var(--red); color: #fff9f1; font-size: 9px; display: grid; place-items: center;
        font-weight: 800;
      }
      .sidebar-foot { padding-top: 12px; }
      .plan {
        padding: 13px 14px; border-radius: 11px; border: 1px solid var(--line);
        background: linear-gradient(135deg, var(--surface-2), var(--surface));
        margin-bottom: 12px;
      }
      .plan-name { font-size: 11px; font-weight: 800; letter-spacing: .04em; }
      .plan .chip { font-size: 8px; padding: 3px 7px; }
      .plan p { margin: 8px 0 8px; font-size: 10.5px; line-height: 1.5; color: var(--ink-muted); }
      .plan-link {
        font-size: 10px; font-weight: 800; color: var(--red); text-decoration: none;
        display: inline-flex; align-items: center; gap: 3px;
      }
      .side-user {
        display: flex; align-items: center; gap: 10px; padding: 8px 8px 4px;
        border-top: 1px solid var(--line);
      }
      .side-user strong { display: block; font-size: 11.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .side-user span { display: block; font-size: 9.5px; color: var(--ink-muted); margin-top: 2px; }
      .side-user .icon-btn { width: 31px; height: 31px; }
      .guest-avatar { width: 34px; height: 34px; display: grid; place-items: center; border-radius: 9px; background: var(--red-soft); color: var(--red); flex: 0 0 auto; }
      .guest-side .icon-btn { width: 28px; height: 28px; }
      .main { margin-left: var(--sidebar); min-height: 100vh; }
      .topbar {
        position: sticky; top: 0; z-index: 30; height: var(--header); display: flex;
        align-items: center; gap: 18px; padding: 0 34px;
        background: color-mix(in srgb, var(--paper) 82%, transparent);
        backdrop-filter: blur(16px); border-bottom: 1px solid var(--line);
      }
      .menu-btn { display: none; }
      .top-search {
        display: flex; align-items: center; gap: 9px; width: min(390px, 42vw);
        padding: 9px 12px; border: 1px solid var(--line); border-radius: 9px;
        background: var(--surface); color: var(--ink-muted);
      }
      .top-search input {
        border: 0; outline: 0; background: none; width: 100%; font-size: 12px; color: var(--ink);
      }
      .top-search input::placeholder { color: var(--ink-muted); }
      .top-actions { margin-left: auto; display: flex; align-items: center; gap: 14px; }
      .streak {
        display: flex; align-items: center; gap: 5px; color: var(--red); text-decoration: none;
        font-size: 11px;
      }
      .streak span { color: var(--ink-muted); }
      .xp {
        display: inline-flex; align-items: center; gap: 4px; font-size: 10px; font-weight: 800;
        letter-spacing: .04em; color: var(--gold); background: var(--gold-soft);
        padding: 5px 9px; border-radius: 99px;
      }
      .guest-chip { font-size: 8px; text-transform: uppercase; letter-spacing: .1em; font-weight: 800; color: var(--ink-muted); background: var(--surface-2); border: 1px solid var(--line); border-radius: 99px; padding: 4px 8px; }
      .guest-login { font-size: 10px; font-weight: 700; color: var(--ink-soft); text-decoration: none; }
      .guest-login:hover { color: var(--red); }
      .guest-cta { min-height: 33px; font-size: 9px; }
      .profile-wrap { position: relative; }
      .avatar-trigger { border: 0; background: none; padding: 0; cursor: pointer; border-radius: 50%; }
      .profile-menu {
        position: absolute; right: 0; top: calc(100% + 10px); width: 226px; z-index: 60;
        background: var(--surface); border: 1px solid var(--line); border-radius: 12px;
        box-shadow: var(--shadow); padding: 7px; animation: fadeUp .18s ease;
      }
      .profile-head { padding: 11px 11px 12px; border-bottom: 1px solid var(--line); margin-bottom: 5px; }
      .profile-head strong { display: block; font-size: 12px; }
      .profile-head span { display: block; font-size: 10px; color: var(--ink-muted); margin-top: 3px; }
      .profile-menu a, .profile-menu button {
        width: 100%; display: flex; align-items: center; gap: 9px; padding: 9px 11px;
        border: 0; background: none; border-radius: 7px; color: var(--ink-soft);
        font-size: 11.5px; text-align: left; text-decoration: none; cursor: pointer;
      }
      .profile-menu a:hover, .profile-menu button:hover { background: var(--surface-2); color: var(--ink); }
      .profile-menu .danger { color: var(--red); }
      .content { padding: 34px clamp(22px, 4vw, 52px) 60px; max-width: 1500px; margin: 0 auto; }
      .bottom-nav { display: none; }
      .drawer-backdrop { display: none; }

      @media (max-width: 1020px) {
        .sidebar {
          width: 285px; transform: translateX(-102%); transition: transform .26s cubic-bezier(.2,.8,.2,1);
          box-shadow: var(--shadow-lg); z-index: 80;
        }
        .sidebar.open { transform: translateX(0); }
        .drawer-backdrop {
          display: block; position: fixed; inset: 0; background: rgba(15,14,12,.45);
          backdrop-filter: blur(3px); z-index: 70;
        }
        .main { margin-left: 0; }
        .menu-btn { display: inline-grid; }
        .topbar { padding: 0 20px; height: 68px; }
        .top-search { width: min(400px, 48vw); }
        .streak span { display: none; }
        .content { padding: 26px 20px 96px; }
        .bottom-nav {
          display: flex; position: fixed; z-index: 50; bottom: 0; left: 0; right: 0;
          background: color-mix(in srgb, var(--surface) 94%, transparent);
          backdrop-filter: blur(18px); border-top: 1px solid var(--line);
          padding: 7px 8px max(7px, env(safe-area-inset-bottom));
        }
        .bottom-nav a {
          flex: 1; display: flex; flex-direction: column; align-items: center; gap: 3px;
          color: var(--ink-muted); text-decoration: none; font-size: 9px; font-weight: 700;
          padding: 4px 0; border-radius: 8px;
        }
        .bottom-nav a.active { color: var(--red); background: var(--red-soft); }
      }
      @media (max-width: 680px) {
        .top-search { display: none; }
        .top-actions { gap: 9px; }
        .xp { display: none; }
        .guest-chip { display: none; }
        .guest-cta { padding: 7px 9px; }
        .guest-login { font-size: 9px; }
        .topbar { gap: 10px; }
        .content { padding: 22px 16px 92px; }
      }
    `,
  ],
})
export class ShellComponent {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  private readonly router = inject(Router);

  readonly menuOpen = signal(false);
  readonly profileOpen = signal(false);
  readonly dueCount = signal(0);
  searchQuery = '';

  readonly groups: NavGroup[] = [
    {
      label: 'navigation.learn',
      items: [
        { label: 'navigation.dashboard', path: '/dashboard', icon: 'home' },
        { label: 'navigation.learning_paths', path: '/paths', icon: 'map' },
        { label: 'navigation.courses', path: '/courses', icon: 'book-open' },
      ],
    },
    {
      label: 'navigation.practice',
      items: [
        { label: 'navigation.vocabulary', path: '/vocabulary', icon: 'layers' },
        { label: 'navigation.dictionary', path: '/dictionary', icon: 'search' },
        { label: 'navigation.grammar', path: '/grammar', icon: 'type' },
        { label: 'navigation.characters', path: '/characters', icon: 'languages' },
        { label: 'navigation.pronunciation', path: '/pronunciation', icon: 'volume' },
        { label: 'navigation.listening', path: '/listening', icon: 'headphones' },
        { label: 'navigation.speaking', path: '/speaking', icon: 'mic' },
        { label: 'navigation.reading', path: '/reading', icon: 'book' },
        { label: 'navigation.writing', path: '/writing', icon: 'pen' },
        { label: 'navigation.translation_lab', path: '/translation', icon: 'globe' },
      ],
    },
    {
      label: 'navigation.prepare',
      items: [
        { label: 'navigation.exams', path: '/exams', icon: 'clipboard' },
        { label: 'navigation.tutor', path: '/tutor', icon: 'sparkles' },
        { label: 'navigation.progress', path: '/progress', icon: 'chart' },
        { label: 'navigation.leaderboard', path: '/leaderboard', icon: 'trophy' },
      ],
    },
  ];

  constructor() {
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
      this.closeMenu();
      this.profileOpen.set(false);
    });
    this.refreshDue();
  }

  private refreshDue(): void {
    if (!this.auth.isAuthenticated()) {
      this.dueCount.set(0);
      return;
    }
    fetch('/api/reviews/stats', {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('mandarin_academy_token') ?? ''}`,
      },
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => this.dueCount.set(data?.due ?? 0))
      .catch(() => this.dueCount.set(0));
  }

  search(event: Event): void {
    event.preventDefault();
    const q = this.searchQuery.trim();
    void this.router.navigate(['/dictionary'], { queryParams: q ? { q } : {} });
  }

  toggleProfile(event: Event): void {
    event.stopPropagation();
    this.profileOpen.update((open) => !open);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.profile-wrap')) this.profileOpen.set(false);
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.profileOpen.set(false);
      this.closeMenu();
    }
    if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes((event.target as HTMLElement)?.tagName)) {
      event.preventDefault();
      document.querySelector<HTMLInputElement>('.top-search input')?.focus();
    }
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }
}
