import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { ThemeService } from '../../core/theme.service';
import { IconComponent } from '../../shared/icon.component';
import { LanguageSelectorComponent } from '../../shared/language-selector.component';
import { LogoComponent } from '../../shared/logo.component';
import { ProgressRingComponent } from '../../shared/progress-ring.component';
import { TranslatePipe } from '../../shared/translate.pipe';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink, IconComponent, LanguageSelectorComponent, LogoComponent, ProgressRingComponent, TranslatePipe],
  template: `
    <div class="landing">
      <div class="announcement">
        <span class="dot"></span>
        <span>{{ 'home.announcement' | translate }}</span>
        <a routerLink="/register">{{ 'home.announcement_link' | translate }} <app-icon name="arrow-right" [size]="13" /></a>
      </div>

      <header class="site-head">
        <a routerLink="/" class="brand"><app-logo /></a>
        <nav class="site-nav" [attr.aria-label]="'home.landing_navigation' | translate">
          <a href="#curriculum">{{ 'navigation.curriculum' | translate }}</a>
          <a href="#academies">{{ 'navigation.academies' | translate }}</a>
          <a href="#exams">{{ 'navigation.exam_lab' | translate }}</a>
          <a href="#tutor">{{ 'navigation.ai_tutor' | translate }}</a>
          <a href="#method">{{ 'navigation.method' | translate }}</a>
        </nav>
        <div class="head-actions">
          <app-language-selector />
          <button class="icon-btn" type="button" (click)="theme.toggle()" [attr.aria-label]="(theme.isDark() ? 'common.light_mode' : 'common.dark_mode') | translate">
            <app-icon [name]="theme.isDark() ? 'sun' : 'moon'" [size]="17" />
          </button>
          @if (auth.isAuthenticated()) {
            <a class="btn btn-ghost btn-sm" routerLink="/dashboard">{{ 'navigation.dashboard' | translate }}</a>
            <a class="btn btn-primary btn-sm" routerLink="/courses">{{ 'navigation.continue_learning' | translate }}</a>
          } @else {
            <a class="sign-in" routerLink="/login">{{ 'navigation.sign_in' | translate }}</a>
            <a class="btn btn-primary btn-sm" routerLink="/register">{{ 'navigation.start_free' | translate }}</a>
          }
        </div>
      </header>

      <main>
        <section class="hero">
          <div class="hero-copy">
            <p class="eyebrow">{{ 'home.hero_eyebrow' | translate }}</p>
            <h1 [innerHTML]="'home.hero_heading' | translate"></h1>
            <p class="hero-lead">{{ 'home.hero_lead' | translate }}</p>
            <div class="hero-actions">
              <a class="btn btn-primary btn-lg" routerLink="/paths">
                {{ (auth.isAuthenticated() ? 'home.hero_continue' : 'home.hero_explore') | translate }} <app-icon name="arrow-right" [size]="16" />
              </a>
              <a class="btn btn-ghost btn-lg" routerLink="/dashboard">
                <app-icon name="play" [size]="14" /> {{ (auth.isAuthenticated() ? 'home.hero_open_dashboard' : 'navigation.explore_without_account') | translate }}
              </a>
            </div>
            <div class="hero-proof">
              <div class="proof-avatars">
                <span style="background:#a33a34">AL</span>
                <span style="background:#315e79">MT</span>
                <span style="background:#7c6b3f">DP</span>
                <span style="background:#3f7a6d">SR</span>
              </div>
              <p><strong>{{ 'home.hero_proof' | translate }}</strong><br /><span>{{ 'home.hero_proof_countries' | translate }}</span></p>
            </div>
          </div>

          <div class="hero-visual" aria-hidden="true">
            <div class="brush-ring"></div>
            <div class="hero-card main-character">
              <div class="char-meta"><span class="chip red">HSK 1</span><span class="mono">xué</span></div>
              <div class="mega-hanzi hanzi">学</div>
              <div class="char-caption">
                <strong>{{ 'home.character_meaning' | translate }}</strong>
                <span>{{ 'home.character_strokes' | translate }}</span>
              </div>
              <div class="stroke-row">
                <span style="width:18%"></span><span style="width:9%"></span><span style="width:24%"></span><span style="width:13%"></span><span style="width:30%"></span>
              </div>
            </div>

            <div class="float-card streak-card">
              <span class="float-icon red"><app-icon name="flame" [size]="18" /></span>
              <div><strong>{{ 'home.hero_streak' | translate }}</strong><span>{{ 'home.hero_streak_day' | translate }}</span></div>
              <app-progress-ring [percent]="78" [size]="44" [stroke]="4" [showValue]="false">
                <span class="tiny-pct">78%</span>
              </app-progress-ring>
            </div>

            <div class="float-card lesson-card">
              <div class="row-between"><span class="chip plain">{{ 'home.hero_lesson' | translate }}</span><span class="text-xs muted">{{ 'home.hero_lesson_duration' | translate }}</span></div>
              <strong>{{ 'home.hero_lesson_title' | translate }}</strong>
              <div class="bar"><span style="width:42%"></span></div>
              <span class="text-xs muted">{{ 'home.hero_lesson_level' | translate }}</span>
            </div>

            <div class="float-card ai-card">
              <div class="row"><span class="ai-dot"><app-icon name="sparkles" [size]="14" /></span><strong>{{ 'home.hero_ai_feedback' | translate }}</strong></div>
              <p>“{{ 'home.hero_ai_feedback_quote' | translate }} <span class="hanzi">{{ 'home.hero_ai_sentence' | translate }}</span>”</p>
              <div class="row wrap"><span class="tag">所以</span><span class="tag">正在</span><span class="tag">+2 new words</span></div>
            </div>

            <div class="seal-note"><span class="hanzi">语</span><small>{{ 'home.hero_language' | translate }}</small></div>
          </div>
        </section>

        <section class="stat-band" [attr.aria-label]="'home.academy_statistics' | translate">
          <div><strong>9</strong><span>{{ 'home.stat_hsk_levels' | translate }}</span></div>
          <div><strong>6</strong><span>{{ 'home.stat_core_skills' | translate }}</span></div>
          <div><strong>10</strong><span>{{ 'home.stat_mock_exams' | translate }}</span></div>
          <div><strong>1</strong><span>{{ 'home.stat_ai_tutor' | translate }}</span></div>
          <div><strong>2</strong><span>{{ 'home.stat_script_systems' | translate }}</span></div>
        </section>

        <section class="section method" id="method">
          <div class="section-intro">
            <p class="eyebrow">{{ 'home.method_difference' | translate }}</p>
            <h2 [innerHTML]="'home.method_heading' | translate"></h2>
            <p>{{ 'home.method_paragraph' | translate }}</p>
            <div class="method-points">
              <div><app-icon name="check" [size]="16" /><span>{{ 'home.method_hsk_2.0_3.0' | translate }}</span></div>
              <div><app-icon name="check" [size]="16" /><span>{{ 'home.method_side_by_side' | translate }}</span></div>
              <div><app-icon name="check" [size]="16" /><span>{{ 'home.method_fsrs' | translate }}</span></div>
              <div><app-icon name="check" [size]="16" /><span>{{ 'home.method_role_based' | translate }}</span></div>
            </div>
          </div>
          <div class="method-visual">
            <div class="quote-card">
              <span class="quote-mark">“</span>
              <p class="hanzi">不积跬步，无以至千里。</p>
              <p class="quote-translation">{{ 'home.quote_translation' | translate }}</p>
              <span class="quote-source">— Xunzi · 劝学</span>
            </div>
            <div class="mini-grid">
              <div class="mini-card"><app-icon name="target" [size]="18" /><strong>{{ 'home.method_diagnose' | translate }}</strong><span>{{ 'home.method_diagnose_body' | translate }}</span></div>
              <div class="mini-card"><app-icon name="map" [size]="18" /><strong>{{ 'home.method_sequence' | translate }}</strong><span>{{ 'home.method_sequence_body' | translate }}</span></div>
              <div class="mini-card"><app-icon name="repeat" [size]="18" /><strong>{{ 'home.method_retain' | translate }}</strong><span>{{ 'home.method_retain_body' | translate }}</span></div>
              <div class="mini-card"><app-icon name="clipboard" [size]="18" /><strong>{{ 'home.method_prove' | translate }}</strong><span>{{ 'home.method_prove_body' | translate }}</span></div>
            </div>
          </div>
        </section>

        <section class="section curriculum" id="curriculum">
          <div class="section-intro centered">
            <p class="eyebrow">{{ 'navigation.curriculum' | translate }}</p>
            <h2>{{ 'home.curriculum_one_path' | translate }}</h2>
            <p>{{ 'home.curriculum_intro' | translate }}</p>
          </div>
          <div class="level-rail">
            @for (level of levels; track level.code; let i = $index) {
              <div class="level-step" [style.--accent]="level.color">
                <span class="level-index">{{ level.code }}</span>
                <div class="level-dot"></div>
                <strong>{{ level.nameKey | translate }}</strong>
                <p>{{ level.blurbKey | translate }}</p>
                <span class="level-target">{{ 'home.curriculum_level_target' | translate: { words: '' + level.words } }}</span>
              </div>
            }
          </div>
          <div class="rail-cta">
            <a class="btn btn-ghost" routerLink="/paths">{{ 'navigation.explore_learning_paths' | translate }} <app-icon name="arrow-right" [size]="14" /></a>
            <span class="muted text-xs">{{ 'home.curriculum_target_summary' | translate }}</span>
          </div>
        </section>

        <section class="section academies" id="academies">
          <div class="section-head">
            <div>
              <p class="eyebrow">{{ 'home.academies_six_skills' | translate }}</p>
              <h2>{{ 'home.academies_difference' | translate }}</h2>
            </div>
            <a routerLink="/courses">{{ 'common.view_all' | translate }} <app-icon name="arrow-right" [size]="13" /></a>
          </div>
          <div class="academy-grid">
            @for (academy of academies; track academy.titleKey) {
              <a class="academy-card hover-lift" [routerLink]="academy.link">
                <span class="academy-icon" [style.background]="academy.tint" [style.color]="academy.color">
                  <app-icon [name]="academy.icon" [size]="22" />
                </span>
                <div>
                  <h3>{{ academy.titleKey | translate }}</h3>
                  <p>{{ academy.bodyKey | translate }}</p>
                </div>
                <span class="academy-link">{{ 'home.academy_open' | translate }} <app-icon name="arrow-right" [size]="12" /></span>
              </a>
            }
          </div>
        </section>

        <section class="exam-section" id="exams">
          <div class="exam-inner">
            <div class="exam-copy">
              <p class="eyebrow" style="color:#d9ad72">{{ 'navigation.exam_lab' | translate }}</p>
              <h2>{{ 'home.exam_lab_walk_in' | translate }}</h2>
              <p>{{ 'home.exam_lab_simulator' | translate }} {{ 'home.exam_lab_preparation' | translate }}</p>
              <div class="exam-types">
                <span>HSK 1–9</span><span>HSKK</span><span>BCT</span><span>YCT</span><span>TOCFL</span><span>CTCSOL</span>
              </div>
              <a class="btn btn-primary" routerLink="/exams">{{ 'home.exam_enter_lab' | translate }} <app-icon name="arrow-right" [size]="14" /></a>
            </div>
            <div class="exam-preview">
              <div class="exam-preview-head">
                <div class="row"><span class="exam-dot"></span><span>{{ 'home.exam_preview_title' | translate }}</span></div>
                <span class="timer">38:42</span>
              </div>
              <div class="exam-progress"><span></span></div>
              <div class="exam-question">
                <span class="exam-q-label">{{ 'home.exam_preview_question' | translate }}</span>
                <p class="hanzi">根据录音，选择正确答案。</p>
                <div class="audio-wave">
                  @for (bar of [4,9,14,7,18,11,6,15,9,13,5,17,8,12,6]; track $index) {
                    <span [style.height.px]="bar"></span>
                  }
                </div>
                <div class="exam-options">
                  <div class="option"><span>A</span>他会去北京。</div>
                  <div class="option selected"><span>B</span>他改变计划了。</div>
                  <div class="option"><span>C</span>他正在买票。</div>
                  <div class="option"><span>D</span>他不喜欢旅行。</div>
                </div>
              </div>
              <div class="exam-foot">
                <span><app-icon name="flag" [size]="12" />{{ 'home.exam_flag' | translate }}</span>
                <span>{{ 'home.exam_autosaved' | translate }} <app-icon name="check" [size]="12" /></span>
              </div>
            </div>
          </div>
        </section>

        <section class="section tutor-section" id="tutor">
          <div class="tutor-visual">
            <div class="tutor-window">
              <div class="tutor-head">
                <div class="row">
                  <span class="tutor-orb"><app-icon name="sparkles" [size]="16" /></span>
                  <div><strong>{{ 'navigation.ai_tutor' | translate }}</strong><span>{{ 'home.tutor_mode' | translate }}</span></div>
                </div>
                <span class="chip green">{{ 'home.tutor_online' | translate }}</span>
              </div>
              <div class="chat-body">
                <div class="chat-line assistant">
                  <span class="mini-orb">文</span>
                  <div><p class="hanzi">你今天为什么学习中文？</p><span>{{ 'home.tutor_question_translation' | translate }}</span></div>
                </div>
                <div class="chat-line user">
                  <div><p class="hanzi">我学习中文，因为我想去中国工作。</p></div>
                </div>
                <div class="chat-line assistant">
                  <span class="mini-orb">文</span>
                  <div>
                    <p><strong>{{ 'home.tutor_grammar_correct' | translate }}</strong> {{ 'home.hero_ai_feedback_quote' | translate }}:</p>
                    <p class="hanzi highlight-sentence">我想去中国工作，所以我正在学习中文。</p>
                    <div class="row wrap"><span class="tag">{{ 'home.tutor_tag_so' | translate }}</span><span class="tag">{{ 'home.tutor_tag_zai' | translate }}</span></div>
                  </div>
                </div>
              </div>
              <div class="chat-input"><span>{{ 'home.tutor_input_placeholder' | translate }}</span><span class="send"><app-icon name="arrow-right" [size]="14" /></span></div>
            </div>
            <div class="tutor-badge"><app-icon name="shield" [size]="15" /><span>{{ 'home.tutor_badge' | translate }}<br /><strong>{{ 'home.tutor_badge_sub' | translate }}</strong></span></div>
          </div>
          <div class="tutor-copy">
            <p class="eyebrow">{{ 'home.tutor_teaches_in_context' | translate }}</p>
            <h2>{{ 'home.tutor_remembers' | translate }}</h2>
            <p>{{ 'home.tutor_conversation' | translate }}</p>
            <ul class="feature-list">
              <li><app-icon name="check" [size]="15" /><span>{{ 'home.tutor_explain' | translate }}</span></li>
              <li><app-icon name="check" [size]="15" /><span>{{ 'home.tutor_separate' | translate }}</span></li>
              <li><app-icon name="check" [size]="15" /><span>{{ 'home.tutor_voice_writing' | translate }}</span></li>
            </ul>
            <a class="btn btn-primary" routerLink="/tutor">{{ 'home.tutor_meet' | translate }} <app-icon name="sparkles" [size]="14" /></a>
          </div>
        </section>

        <section class="section practical">
          <div class="section-head">
            <div>
              <p class="eyebrow">{{ 'home.practical_section' | translate }}</p>
              <h2>{{ 'home.practical_chinese' | translate }}</h2>
            </div>
            <a routerLink="/courses">{{ 'common.view_all' | translate }} <app-icon name="arrow-right" [size]="13" /></a>
          </div>
          <div class="practical-rail">
            @for (course of practical; track course.titleKey) {
              <a class="practical-card hover-lift" routerLink="/courses" [style.--tint]="course.tint">
                <app-icon [name]="course.icon" [size]="20" />
                <strong>{{ course.titleKey | translate }}</strong>
                <span>{{ course.blurbKey | translate }}</span>
                <em>{{ course.levelKey | translate }}</em>
              </a>
            }
          </div>
        </section>

        <section class="section final-cta">
          <div class="cta-seal hanzi">学</div>
          <p class="eyebrow">{{ 'home.final_cta_begin' | translate }}</p>
          <h2 [innerHTML]="'home.final_cta_heading' | translate"></h2>
          <p>{{ 'home.final_cta_description' | translate }}</p>
          <div class="row" style="justify-content:center; flex-wrap:wrap">
            <a class="btn btn-primary btn-lg" [routerLink]="auth.isAuthenticated() ? '/dashboard' : '/register'">
              {{ 'home.final_cta_path' | translate }} <app-icon name="arrow-right" [size]="15" />
            </a>
            <a class="btn btn-ghost btn-lg" routerLink="/login">{{ 'home.final_cta_sign_in' | translate }}</a>
          </div>
          <span class="text-xs muted">{{ 'home.final_cta_no_credit_card' | translate }}</span>
        </section>
      </main>

      <footer class="site-footer">
        <div class="footer-top">
          <div>
            <app-logo />
            <p>{{ 'home.footer_about' | translate }}</p>
          </div>
          <div class="footer-links">
            <div><strong>{{ 'home.footer_learn' | translate }}</strong><a routerLink="/paths">{{ 'navigation.learning_paths' | translate }}</a><a routerLink="/courses">{{ 'navigation.courses' | translate }}</a><a routerLink="/vocabulary">{{ 'navigation.vocabulary' | translate }}</a><a routerLink="/characters">{{ 'navigation.characters' | translate }}</a></div>
            <div><strong>{{ 'home.footer_prepare' | translate }}</strong><a routerLink="/exams">{{ 'navigation.exams' | translate }}</a><a routerLink="/tutor">{{ 'navigation.tutor' | translate }}</a><a routerLink="/progress">{{ 'navigation.progress' | translate }}</a><a routerLink="/leaderboard">{{ 'navigation.leaderboard' | translate }}</a></div>
            <div><strong>{{ 'home.footer_academy' | translate }}</strong><a href="#method">{{ 'home.footer_method' | translate }}</a><a href="#curriculum">{{ 'home.footer_curriculum' | translate }}</a><a routerLink="/login">{{ 'home.footer_sign_in' | translate }}</a><a routerLink="/register">{{ 'home.footer_create_account' | translate }}</a></div>
          </div>
        </div>
        <div class="footer-bottom">
          <span>{{ 'home.copyright' | translate }}</span>
          <span>{{ 'home.demo_audio' | translate }}</span>
        </div>
      </footer>
    </div>
  `,
  styles: [
    `
      .landing { overflow: hidden; }
      .announcement {
        display: flex; align-items: center; justify-content: center; gap: 10px; padding: 9px 20px;
        background: var(--ink); color: color-mix(in srgb, var(--paper) 86%, white);
        font-size: 10.5px; letter-spacing: .02em;
      }
      .announcement .dot { background: #d49b62; }
      .announcement a { color: #e8c89e; font-weight: 700; text-decoration: none; display: inline-flex; align-items: center; gap: 4px; margin-left: 5px; }
      .site-head {
        max-width: 1280px; margin: 0 auto; padding: 19px 32px;
        display: flex; align-items: center; gap: 36px;
      }
      .brand { text-decoration: none; }
      .site-nav { display: flex; gap: 27px; margin-left: 14px; }
      .site-nav a { font-size: 11.5px; font-weight: 600; color: var(--ink-soft); text-decoration: none; }
      .site-nav a:hover { color: var(--red); }
      .head-actions { margin-left: auto; display: flex; align-items: center; gap: 12px; }
      .sign-in { font-size: 11.5px; font-weight: 700; text-decoration: none; color: var(--ink-soft); }
      .hero {
        max-width: 1280px; margin: 0 auto; padding: 54px 32px 72px;
        display: grid; grid-template-columns: 1.03fr .97fr; gap: 40px; align-items: center;
        min-height: 650px;
      }
      .hero-copy h1 {
        margin: 14px 0 22px; font-size: clamp(44px, 5.4vw, 78px); line-height: 1.01;
        letter-spacing: -.045em; font-weight: 500;
      }
      .hero-copy h1 .accent { color: var(--red); font-style: normal; position: relative; }
      .hero-copy h1 .accent::after {
        content: ''; position: absolute; left: -5%; right: -5%; bottom: 4%; height: 25%;
        background: var(--red-soft); border-radius: 50%; z-index: -1; transform: rotate(-2deg);
      }
      .hero-lead { max-width: 570px; font-size: 15.5px; line-height: 1.75; color: var(--ink-soft); }
      .hero-actions { display: flex; gap: 11px; flex-wrap: wrap; margin-top: 30px; }
      .hero-proof { display: flex; align-items: center; gap: 14px; margin-top: 38px; }
      .proof-avatars { display: flex; }
      .proof-avatars span {
        width: 33px; height: 33px; border-radius: 50%; display: grid; place-items: center;
        border: 2px solid var(--paper); color: #fff; font-size: 8px; font-weight: 800;
        margin-left: -8px;
      }
      .proof-avatars span:first-child { margin-left: 0; }
      .hero-proof p { margin: 0; font-size: 10px; line-height: 1.5; color: var(--ink-muted); }
      .hero-proof strong { color: var(--ink); font-size: 11px; }

      .hero-visual { position: relative; min-height: 660px; display: grid; place-items: center; }
      .brush-ring {
        position: absolute; width: 470px; height: 470px; border-radius: 50%;
        border: 1px solid var(--line-strong); opacity: .65;
      }
      .brush-ring::before {
        content: ''; position: absolute; inset: 24px; border-radius: 50%;
        border: 1px dashed var(--line-strong); transform: rotate(18deg);
      }
      .hero-card {
        background: var(--surface); border: 1px solid var(--line); border-radius: 26px;
        box-shadow: var(--shadow-lg);
      }
      .main-character {
        width: 332px; padding: 22px; position: relative; z-index: 2; transform: rotate(-1.8deg);
      }
      .main-character::before {
        content: ''; position: absolute; inset: 9px; border: 1px solid var(--line);
        border-radius: 19px; pointer-events: none;
      }
      .char-meta { display: flex; align-items: center; justify-content: space-between; color: var(--ink-muted); font-size: 12px; }
      .mega-hanzi {
        font-size: 186px; text-align: center; line-height: 1.05; color: var(--ink);
        font-weight: 500; margin: 9px 0 3px; position: relative;
      }
      .mega-hanzi::after {
        content: ''; position: absolute; inset: 12% 20%; border: 1px dashed var(--line-strong);
        border-radius: 50%; z-index: -1;
      }
      .char-caption { text-align: center; padding: 10px 0 14px; border-bottom: 1px solid var(--line); }
      .char-caption strong { display: block; font-family: var(--font-display); font-size: 17px; font-weight: 500; }
      .char-caption span { display: block; font-size: 9.5px; text-transform: uppercase; letter-spacing: .12em; color: var(--ink-muted); margin-top: 4px; }
      .stroke-row { display: flex; gap: 5px; padding-top: 15px; }
      .stroke-row span { height: 4px; border-radius: 99px; background: var(--red); opacity: .22; }
      .stroke-row span:last-child { background: var(--red); opacity: .9; }
      .float-card {
        position: absolute; z-index: 4; background: color-mix(in srgb, var(--surface) 96%, transparent);
        backdrop-filter: blur(14px); border: 1px solid var(--line); border-radius: 14px;
        box-shadow: var(--shadow); padding: 13px 15px;
      }
      .streak-card { top: 0; left: -4px; display: flex; align-items: center; gap: 10px; width: 220px; }
      .streak-card strong { display: block; font-size: 11px; }
      .streak-card span { display: block; font-size: 9px; color: var(--ink-muted); margin-top: 2px; }
      .float-icon { width: 32px; height: 32px; border-radius: 9px; display: grid; place-items: center; background: var(--red-soft); color: var(--red); }
      .tiny-pct { font-size: 8px; font-weight: 800; color: var(--ink-soft); }
      .lesson-card { bottom: 0; left: -12px; width: 236px; }
      .lesson-card strong { display: block; margin: 10px 0 9px; font-family: var(--font-display); font-size: 14px; font-weight: 500; }
      .lesson-card .bar { margin-bottom: 7px; height: 5px; }
      .ai-card { right: -12px; bottom: 0; width: 254px; }
      .ai-card strong { font-size: 10.5px; }
      .ai-card p { font-size: 10px; line-height: 1.6; color: var(--ink-soft); margin: 9px 0; }
      .ai-dot { width: 28px; height: 28px; border-radius: 50%; background: var(--red); color: #fff; display: grid; place-items: center; }
      .ai-card .tag { font-size: 8px; padding: 3px 6px; }
      .seal-note {
        position: absolute; right: 10px; top: 88px; display: flex; flex-direction: column;
        align-items: center; gap: 6px; color: var(--red); opacity: .72; transform: rotate(7deg);
      }
      .seal-note span { font-size: 31px; border: 1.5px solid currentColor; padding: 5px 8px; border-radius: 7px; }
      .seal-note small { font-size: 6px; letter-spacing: .15em; font-weight: 800; }

      .stat-band {
        max-width: 1280px; margin: 0 auto; padding: 30px 40px;
        display: grid; grid-template-columns: repeat(5, 1fr); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line);
      }
      .stat-band div { text-align: center; border-right: 1px solid var(--line); }
      .stat-band div:last-child { border-right: 0; }
      .stat-band strong { display: block; font-family: var(--font-display); font-size: 34px; font-weight: 500; line-height: 1; }
      .stat-band span { display: block; margin-top: 6px; font-size: 9px; text-transform: uppercase; letter-spacing: .15em; color: var(--ink-muted); font-weight: 800; }

      .section { max-width: 1280px; margin: 0 auto; padding: 100px 32px; }
      .section-intro { max-width: 520px; }
      .section-intro.centered { max-width: 640px; text-align: center; margin: 0 auto 50px; }
      .section-intro h2, .section-head h2 { font-size: clamp(31px, 3.7vw, 48px); letter-spacing: -.04em; margin: 10px 0 18px; font-weight: 500; }
      .section-intro > p:not(.eyebrow) { color: var(--ink-soft); line-height: 1.75; font-size: 14px; }
      .method { display: grid; grid-template-columns: 1fr 1fr; gap: 80px; align-items: center; }
      .method-points { display: grid; gap: 10px; margin-top: 26px; }
      .method-points div { display: flex; align-items: center; gap: 10px; font-size: 12px; color: var(--ink-soft); }
      .method-points app-icon { color: var(--green); }
      .method-visual { display: flex; flex-direction: column; gap: 16px; }
      .quote-card {
        background: var(--ink); color: var(--paper); border-radius: 20px; padding: 38px 36px;
        position: relative; overflow: hidden;
      }
      .quote-card::after {
        content: '学'; position: absolute; right: -10px; bottom: -38px; font-family: var(--font-hanzi);
        font-size: 170px; opacity: .06; color: #fff;
      }
      .quote-mark { font-family: var(--font-display); font-size: 58px; line-height: .5; color: var(--gold); display: block; margin-bottom: 24px; }
      .quote-card p { margin: 0; }
      .quote-card .hanzi { font-size: 25px; line-height: 1.55; letter-spacing: .04em; }
      .quote-translation { margin-top: 15px !important; font-size: 12px; color: color-mix(in srgb, var(--paper) 64%, transparent); line-height: 1.7; }
      .quote-source { display: block; margin-top: 22px; font-size: 9px; letter-spacing: .14em; text-transform: uppercase; color: var(--gold); font-weight: 800; }
      .mini-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
      .mini-card { padding: 18px; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; }
      .mini-card app-icon { color: var(--red); margin-bottom: 13px; }
      .mini-card strong { display: block; font-family: var(--font-display); font-size: 16px; font-weight: 500; }
      .mini-card span { display: block; font-size: 10.5px; color: var(--ink-muted); margin-top: 4px; }

      .level-rail {
        display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 0;
        border-top: 1px solid var(--line-strong); border-bottom: 1px solid var(--line-strong);
        padding: 30px 0 24px; position: relative;
      }
      .level-step { position: relative; padding: 0 10px; border-right: 1px solid var(--line); min-width: 0; }
      .level-step:last-child { border-right: 0; }
      .level-index { font-size: 8px; letter-spacing: .1em; color: var(--ink-muted); font-weight: 800; }
      .level-dot {
        width: 13px; height: 13px; border-radius: 50%; border: 2px solid var(--accent);
        background: var(--paper); margin: 15px 0 14px; position: relative;
      }
      .level-dot::after { content: ''; position: absolute; top: 50%; left: 100%; width: 50px; height: 1px; background: var(--line); }
      .level-step:last-child .level-dot::after { display: none; }
      .level-step strong { display: block; font-family: var(--font-display); font-size: 15px; font-weight: 500; color: var(--accent); }
      .level-step p { font-size: 9.5px; line-height: 1.5; color: var(--ink-muted); min-height: 44px; margin: 5px 0 13px; }
      .level-target { font-size: 8px; color: var(--ink-muted); text-transform: uppercase; letter-spacing: .08em; font-weight: 800; }
      .rail-cta { display: flex; align-items: center; justify-content: space-between; margin-top: 26px; gap: 16px; flex-wrap: wrap; }

      .academy-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
      .academy-card {
        display: flex; flex-direction: column; gap: 17px; padding: 23px; min-height: 230px;
        border: 1px solid var(--line); border-radius: 15px; background: var(--surface);
        text-decoration: none;
      }
      .academy-icon { width: 43px; height: 43px; display: grid; place-items: center; border-radius: 11px; }
      .academy-card h3 { margin: 0 0 7px; font-size: 18px; font-weight: 500; letter-spacing: -.02em; }
      .academy-card p { margin: 0; font-size: 11.5px; line-height: 1.65; color: var(--ink-muted); }
      .academy-link { margin-top: auto; font-size: 10px; font-weight: 800; color: var(--red); display: inline-flex; align-items: center; gap: 4px; }

      .exam-section { background: #1b1916; color: #f4ede1; padding: 100px 32px; margin: 20px 0; }
      :root[data-theme='dark'] .exam-section { background: #090807; }
      .exam-inner { max-width: 1216px; margin: 0 auto; display: grid; grid-template-columns: 1fr 1fr; gap: 70px; align-items: center; }
      .exam-copy h2 { color: #f4ede1; font-size: clamp(34px, 3.7vw, 50px); letter-spacing: -.04em; margin: 12px 0 20px; font-weight: 500; }
      .exam-copy > p { color: #b6aa99; line-height: 1.75; font-size: 13.5px; }
      .exam-types { display: flex; gap: 7px; flex-wrap: wrap; margin: 27px 0; }
      .exam-types span { border: 1px solid #423b32; padding: 6px 12px; border-radius: 99px; font-size: 9px; letter-spacing: .1em; font-weight: 800; color: #d5c7b4; }
      .exam-preview { background: #24201b; border: 1px solid #3a332b; border-radius: 17px; box-shadow: 0 30px 80px rgba(0,0,0,.4); overflow: hidden; transform: rotate(1deg); }
      .exam-preview-head { display: flex; align-items: center; justify-content: space-between; padding: 14px 18px; border-bottom: 1px solid #3a332b; font-size: 9.5px; color: #b6aa99; }
      .exam-dot { width: 7px; height: 7px; border-radius: 50%; background: #c86055; display: inline-block; }
      .timer { font-family: monospace; background: #1b1814; border: 1px solid #3a332b; border-radius: 5px; padding: 4px 8px; color: #e6c9a0; }
      .exam-progress { height: 3px; background: #3a332b; }
      .exam-progress span { display: block; width: 29%; height: 100%; background: #c86055; }
      .exam-question { padding: 21px; }
      .exam-q-label { font-size: 8px; letter-spacing: .14em; text-transform: uppercase; color: #c49b6b; font-weight: 800; }
      .exam-question > p { font-size: 15px; margin: 10px 0 15px; color: #f0e6d8; }
      .audio-wave { display: flex; align-items: center; gap: 3px; height: 35px; padding: 0 12px; background: #1b1814; border-radius: 7px; margin-bottom: 16px; }
      .audio-wave span { width: 2px; background: #c49b6b; border-radius: 99px; opacity: .8; }
      .exam-options { display: grid; gap: 7px; }
      .option { display: flex; align-items: center; gap: 10px; border: 1px solid #3a332b; border-radius: 7px; padding: 9px 11px; font-size: 10.5px; color: #b6aa99; }
      .option span { width: 19px; height: 19px; display: grid; place-items: center; border: 1px solid #4d4438; border-radius: 4px; font-size: 8px; }
      .option.selected { border-color: #b4564c; background: rgba(180,86,76,.12); color: #f0e6d8; }
      .option.selected span { background: #b4564c; border-color: #b4564c; color: #fff; }
      .exam-foot { display: flex; justify-content: space-between; padding: 11px 18px; border-top: 1px solid #3a332b; font-size: 8.5px; color: #8f8272; }
      .exam-foot span { display: flex; align-items: center; gap: 5px; }

      .tutor-section { display: grid; grid-template-columns: 1fr 1fr; gap: 80px; align-items: center; }
      .tutor-visual { position: relative; }
      .tutor-window { background: var(--surface); border: 1px solid var(--line); border-radius: 17px; box-shadow: var(--shadow); overflow: hidden; }
      .tutor-head { display: flex; align-items: center; justify-content: space-between; padding: 14px 17px; border-bottom: 1px solid var(--line); }
      .tutor-head strong { display: block; font-size: 11px; }
      .tutor-head span { display: block; font-size: 8.5px; color: var(--ink-muted); margin-top: 2px; }
      .tutor-orb { width: 33px; height: 33px; border-radius: 50%; display: grid; place-items: center; background: var(--red); color: #fff; }
      .tutor-head .chip { font-size: 7px; }
      .chat-body { padding: 20px; display: flex; flex-direction: column; gap: 16px; background: var(--surface-2); }
      .chat-line { display: flex; gap: 9px; align-items: flex-start; font-size: 11px; }
      .chat-line > div { background: var(--surface); border: 1px solid var(--line); border-radius: 4px 12px 12px 12px; padding: 10px 12px; max-width: 87%; }
      .chat-line.user { justify-content: flex-end; }
      .chat-line.user > div { background: var(--red); color: #fff9f1; border-color: var(--red); border-radius: 12px 4px 12px 12px; }
      .chat-line p { margin: 0; line-height: 1.6; }
      .chat-line > div > span { display: block; font-size: 8.5px; color: var(--ink-muted); margin-top: 4px; }
      .chat-line.user > div > span { color: rgba(255,255,255,.65); }
      .mini-orb { width: 23px; height: 23px; border-radius: 50%; display: grid; place-items: center; background: var(--ink); color: var(--paper); font-size: 10px; flex: 0 0 auto; }
      .highlight-sentence { margin: 8px 0 !important; padding: 8px 10px; background: var(--red-soft); border-left: 2px solid var(--red); border-radius: 3px; }
      .chat-input { display: flex; align-items: center; justify-content: space-between; padding: 12px 17px; border-top: 1px solid var(--line); font-size: 9.5px; color: var(--ink-muted); }
      .send { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: var(--red); color: #fff; }
      .tutor-badge {
        position: absolute; right: -24px; bottom: -22px; background: var(--surface); border: 1px solid var(--line);
        border-radius: 12px; padding: 12px 16px; display: flex; gap: 10px; box-shadow: var(--shadow);
        color: var(--green); font-size: 9px; line-height: 1.5;
      }
      .tutor-badge strong { color: var(--ink); font-size: 10px; }
      .tutor-copy h2 { font-size: clamp(32px, 3.7vw, 47px); letter-spacing: -.04em; margin: 12px 0 20px; font-weight: 500; }
      .tutor-copy > p { color: var(--ink-soft); line-height: 1.75; font-size: 13.5px; }
      .feature-list { list-style: none; padding: 0; margin: 25px 0 30px; display: grid; gap: 13px; }
      .feature-list li { display: flex; gap: 10px; font-size: 11.5px; color: var(--ink-muted); line-height: 1.6; }
      .feature-list app-icon { color: var(--green); margin-top: 2px; }
      .feature-list strong { color: var(--ink); }

      .practical-rail { display: grid; grid-template-columns: repeat(5, 1fr); gap: 11px; }
      .practical-card {
        padding: 20px; border-radius: 13px; border: 1px solid var(--line);
        background: linear-gradient(160deg, color-mix(in srgb, var(--tint) 12%, var(--surface)), var(--surface));
        text-decoration: none; display: flex; flex-direction: column; min-height: 185px;
      }
      .practical-card app-icon { color: var(--tint); margin-bottom: 23px; }
      .practical-card strong { font-family: var(--font-display); font-size: 15.5px; font-weight: 500; letter-spacing: -.01em; }
      .practical-card > span { font-size: 10px; line-height: 1.55; color: var(--ink-muted); margin-top: 6px; }
      .practical-card em { margin-top: auto; font-style: normal; font-size: 8px; letter-spacing: .1em; text-transform: uppercase; color: var(--tint); font-weight: 800; }

      .final-cta {
        text-align: center; border-top: 1px solid var(--line); position: relative;
        max-width: 1000px; margin: 20px auto 40px; padding-top: 90px;
      }
      .cta-seal {
        width: 54px; height: 54px; display: grid; place-items: center; margin: 0 auto 25px;
        background: var(--red); color: #fff8ef; border-radius: 12px 12px 12px 4px;
        font-size: 29px; transform: rotate(-3deg); box-shadow: var(--shadow);
      }
      .final-cta h2 { font-size: clamp(34px, 4.5vw, 58px); letter-spacing: -.045em; margin: 13px 0 20px; font-weight: 500; }
      .final-cta > p:not(.eyebrow) { color: var(--ink-muted); margin-bottom: 28px; }
      .final-cta .row { margin-bottom: 20px; }

      .site-footer { max-width: 1280px; margin: 0 auto; padding: 55px 32px 26px; border-top: 1px solid var(--line); }
      .footer-top { display: flex; justify-content: space-between; gap: 60px; padding-bottom: 45px; }
      .footer-top > div:first-child p { font-size: 10.5px; line-height: 1.7; color: var(--ink-muted); margin-top: 17px; }
      .footer-links { display: flex; gap: 70px; }
      .footer-links div { display: flex; flex-direction: column; gap: 9px; }
      .footer-links strong { font-size: 9px; text-transform: uppercase; letter-spacing: .15em; color: var(--ink); margin-bottom: 4px; }
      .footer-links a { font-size: 10.5px; color: var(--ink-muted); text-decoration: none; }
      .footer-links a:hover { color: var(--red); }
      .footer-bottom { display: flex; justify-content: space-between; gap: 20px; padding-top: 22px; border-top: 1px solid var(--line); font-size: 8.5px; color: var(--ink-muted); flex-wrap: wrap; }

      @media (max-width: 1100px) {
        .hero { grid-template-columns: 1fr; padding-top: 30px; }
        .hero-visual { min-height: 660px; }
        .site-nav { display: none; }
        .method, .tutor-section, .exam-inner { grid-template-columns: 1fr; gap: 50px; }
        .academy-grid { grid-template-columns: repeat(2, 1fr); }
        .level-rail { grid-template-columns: repeat(5, 1fr); row-gap: 25px; }
        .level-step:nth-child(5) { border-right: 0; }
        .practical-rail { grid-template-columns: repeat(3, 1fr); }
        .tutor-badge { right: 10px; }
      }
      @media (max-width: 720px) {
        .announcement { justify-content: flex-start; padding: 9px 14px; overflow: hidden; }
        .announcement a { display: none; }
        .site-head { padding: 15px 16px; gap: 12px; }
        .head-actions .sign-in, .head-actions .btn-ghost { display: none; }
        .hero { padding: 35px 16px 50px; }
        .hero-visual {
          min-height: 0; transform: none; margin: 18px 0 0;
          display: flex; flex-direction: column; align-items: center; gap: 12px;
        }
        .brush-ring, .seal-note { display: none; }
        .main-character { order: 2; width: min(332px, 100%); }
        .streak-card { position: static; order: 1; width: min(310px, 100%); }
        .lesson-card { position: static; order: 3; width: min(310px, 100%); }
        .ai-card { position: static; order: 4; width: min(310px, 100%); }
        .stat-band { grid-template-columns: repeat(2, 1fr); gap: 22px 0; padding: 26px 16px; }
        .stat-band div:nth-child(2n) { border-right: 0; }
        .stat-band div:last-child { grid-column: span 2; border-top: 1px solid var(--line); padding-top: 20px; }
        .section { padding: 64px 16px; }
        .academy-grid { grid-template-columns: 1fr; }
        .level-rail { grid-template-columns: repeat(2, 1fr); }
        .level-step { border-right: 0; padding-bottom: 14px; }
        .level-step p { min-height: auto; }
        .practical-rail { grid-template-columns: 1fr 1fr; }
        .exam-section { padding: 64px 16px; }
        .exam-inner { gap: 35px; }
        .exam-preview { transform: none; }
        .tutor-section { gap: 50px; }
        .footer-top { flex-direction: column; gap: 35px; }
        .footer-links { gap: 28px; flex-wrap: wrap; }
        .final-cta { padding: 64px 16px 20px; }
      }
    `,
  ],
})
export class LandingPage {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);

  readonly levels = [
    { code: '0', nameKey: 'home.curriculum_foundation', blurbKey: 'home.curriculum_foundation_blurb', words: 80, color: '#9b6a3f' },
    { code: '1', nameKey: 'home.curriculum_hsk_1', blurbKey: 'home.curriculum_hsk_1_blurb', words: 150, color: '#a33a34' },
    { code: '2', nameKey: 'home.curriculum_hsk_2', blurbKey: 'home.curriculum_hsk_2_blurb', words: 300, color: '#b2543f' },
    { code: '3', nameKey: 'home.curriculum_hsk_3', blurbKey: 'home.curriculum_hsk_3_blurb', words: 600, color: '#a56b2f' },
    { code: '4', nameKey: 'home.curriculum_hsk_4', blurbKey: 'home.curriculum_hsk_4_blurb', words: 1200, color: '#7c7b3f' },
    { code: '5', nameKey: 'home.curriculum_hsk_5', blurbKey: 'home.curriculum_hsk_5_blurb', words: 2500, color: '#3f7a6d' },
    { code: '6', nameKey: 'home.curriculum_hsk_6', blurbKey: 'home.curriculum_hsk_6_blurb', words: 5000, color: '#315e79' },
    { code: '7', nameKey: 'home.curriculum_hsk_7', blurbKey: 'home.curriculum_hsk_7_blurb', words: 7000, color: '#494d7a' },
    { code: '8', nameKey: 'home.curriculum_hsk_8', blurbKey: 'home.curriculum_hsk_8_blurb', words: 9000, color: '#5a446f' },
    { code: '9', nameKey: 'home.curriculum_hsk_9', blurbKey: 'home.curriculum_hsk_9_blurb', words: 11000, color: '#2e2c33' },
  ];

  readonly academies = [
    { titleKey: 'home.academy_pronunciation', bodyKey: 'home.academy_pronunciation_body', icon: 'volume', link: '/pronunciation', color: '#a33a34', tint: 'var(--red-soft)' },
    { titleKey: 'home.academy_characters', bodyKey: 'home.academy_characters_body', icon: 'languages', link: '/characters', color: '#3f7a6d', tint: 'var(--green-soft)' },
    { titleKey: 'home.academy_vocabulary', bodyKey: 'home.academy_vocabulary_body', icon: 'layers', link: '/vocabulary', color: '#ac7e3f', tint: 'var(--gold-soft)' },
    { titleKey: 'home.academy_grammar', bodyKey: 'home.academy_grammar_body', icon: 'type', link: '/grammar', color: '#315e79', tint: 'var(--blue-soft)' },
    { titleKey: 'home.academy_listening', bodyKey: 'home.academy_listening_body', icon: 'headphones', link: '/listening', color: '#8e4b3a', tint: 'rgba(142,75,58,.1)' },
    { titleKey: 'home.academy_speaking', bodyKey: 'home.academy_speaking_body', icon: 'mic', link: '/speaking', color: '#a33a34', tint: 'var(--red-soft)' },
    { titleKey: 'home.academy_reading', bodyKey: 'home.academy_reading_body', icon: 'book', link: '/reading', color: '#3f7a6d', tint: 'var(--green-soft)' },
    { titleKey: 'home.academy_writing', bodyKey: 'home.academy_writing_body', icon: 'pen', link: '/writing', color: '#5a446f', tint: 'rgba(90,68,111,.1)' },
  ];

  readonly practical = [
    { titleKey: 'home.practical_survival', blurbKey: 'home.practical_survival_blurb', icon: 'compass', levelKey: 'home.level_beginner', tint: '#a33a34' },
    { titleKey: 'home.practical_business', blurbKey: 'home.practical_business_blurb', icon: 'briefcase', levelKey: 'HSK 3+', tint: '#315e79' },
    { titleKey: 'home.practical_technology', blurbKey: 'home.practical_technology_blurb', icon: 'cpu', levelKey: 'HSK 4+', tint: '#3f7a6d' },
    { titleKey: 'home.practical_news', blurbKey: 'home.practical_news_blurb', icon: 'newspaper', levelKey: 'HSK 5+', tint: '#2e5963' },
    { titleKey: 'home.practical_literature', blurbKey: 'home.practical_literature_blurb', icon: 'feather', levelKey: 'HSK 5+', tint: '#6d3f46' },
  ];
}
