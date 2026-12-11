import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { PronunciationCurriculum, PronunciationScore } from '../../core/models';
import { RecordingHandle, SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { ProgressRingComponent } from '../../shared/progress-ring.component';

interface TargetPhrase { zh: string; pinyin: string; en: string; }

@Component({
  selector: 'app-pronunciation',
  standalone: true,
  imports: [FormsModule, IconComponent, PageHeaderComponent, ProgressRingComponent],
  template: `
    <app-page-header
      eyebrow="Pronunciation academy · 拼音"
      title="Build the sound system first"
      subtitle="Initials, finals, tones, rhythm, and minimal-pair listening — with recording, playback, and transcript-based feedback."
    >
      <button class="btn btn-primary" type="button" (click)="tab.set('speak')"><app-icon name="mic" [size]="14" /> Speak & compare</button>
    </app-page-header>

    @if (loading()) {
      <div class="stack"><div class="skeleton" style="height: 220px"></div><div class="skeleton" style="height: 400px"></div></div>
    } @else if (curriculum(); as data) {
      <section class="pron-hero">
        <div class="hero-copy">
          <p class="eyebrow" style="color:#e3b58f">Tones change meaning</p>
          <h2>One syllable.<br />Five different words.</h2>
          <p>Pinyin is a map, not the sound itself. Train the ear and mouth with shorts bursts, then let the recognition feedback show what the browser actually heard.</p>
          <div class="tone-strip">
            <button type="button" (click)="speak('妈')"><span class="tone-num">1</span><strong class="hanzi">妈</strong><em>mā</em><small>mother</small></button>
            <button type="button" (click)="speak('麻')"><span class="tone-num">2</span><strong class="hanzi">麻</strong><em>má</em><small>hemp</small></button>
            <button type="button" (click)="speak('马')"><span class="tone-num">3</span><strong class="hanzi">马</strong><em>mǎ</em><small>horse</small></button>
            <button type="button" (click)="speak('骂')"><span class="tone-num">4</span><strong class="hanzi">骂</strong><em>mà</em><small>scold</small></button>
            <button type="button" (click)="speak('吗')"><span class="tone-num">5</span><strong class="hanzi">吗</strong><em>ma</em><small>question</small></button>
          </div>
        </div>
        <div class="tone-visual">
          <svg viewBox="0 0 300 160" aria-label="Tone contour chart">
            <line x1="20" y1="30" x2="280" y2="30" stroke="rgba(255,255,255,.1)" />
            <line x1="20" y1="80" x2="280" y2="80" stroke="rgba(255,255,255,.1)" />
            <line x1="20" y1="130" x2="280" y2="130" stroke="rgba(255,255,255,.1)" />
            <path d="M30 35 Q150 33 270 34" fill="none" stroke="#e1b189" stroke-width="2.4" stroke-linecap="round" />
            <path d="M30 125 Q150 90 270 38" fill="none" stroke="#cf7c69" stroke-width="2.4" stroke-linecap="round" />
            <path d="M30 86 Q70 154 130 105 Q190 66 270 80" fill="none" stroke="#87b49c" stroke-width="2.4" stroke-linecap="round" />
            <path d="M30 35 Q160 130 270 128" fill="none" stroke="#9bb7d0" stroke-width="2.4" stroke-linecap="round" />
            <text x="278" y="31" fill="#d6b08b" font-size="8">1</text>
            <text x="278" y="40" fill="#d6b08b" font-size="8">2</text>
            <text x="278" y="84" fill="#87b49c" font-size="8">3</text>
            <text x="278" y="131" fill="#9bb7d0" font-size="8">4</text>
          </svg>
          <div class="legend"><span><i style="background:#e1b189"></i>High level</span><span><i style="background:#cf7c69"></i>Rising</span><span><i style="background:#87b49c"></i>Dipping</span><span><i style="background:#9bb7d0"></i>Falling</span></div>
          <p class="text-xs muted">Neutral tone is short and unstressed; its pitch is shaped by the syllable before it.</p>
        </div>
      </section>

      <div class="tabs pron-tabs">
        <button class="tab" [class.active]="tab() === 'chart'" (click)="tab.set('chart')">Pinyin chart</button>
        <button class="tab" [class.active]="tab() === 'tones'" (click)="tab.set('tones')">Tones & rhythm</button>
        <button class="tab" [class.active]="tab() === 'pairs'" (click)="tab.set('pairs')">Minimal pairs</button>
        <button class="tab" [class.active]="tab() === 'speak'" (click)="tab.set('speak')">Speak & compare</button>
      </div>

      @switch (tab()) {
        @case ('chart') {
          <section class="chart-section">
            <div class="chart-head">
              <div><p class="eyebrow">21 initials</p><h2>Consonants</h2><p>The crucial contrasts are aspiration (b/p, d/t, g/k) and retroflex vs. palatal (zh/j, ch/q, sh/x).</p></div>
              <button class="btn btn-ghost btn-sm" type="button" (click)="speak('b p m f')"><app-icon name="volume" [size]="13" /> Hear a sample</button>
            </div>
            <div class="initial-grid">
              @for (initial of data.initials; track initial.sound) {
                <button class="sound-cell" type="button" (click)="speak(initial.hanzi)">
                  <strong>{{ initial.sound }}</strong>
                  <span class="hanzi">{{ initial.hanzi }}</span>
                  <em>{{ initial.example }}</em>
                  <small>{{ initial.note }}</small>
                </button>
              }
            </div>
          </section>
          <section class="chart-section">
            <div class="chart-head"><div><p class="eyebrow">36 finals</p><h2>Vowels & nasal endings</h2><p>Compound finals glide. Nasal finals close through -n or -ng; keep the ending audible.</p></div></div>
            <div class="final-groups">
              @for (group of finalGroups(); track group.type) {
                <div class="final-group">
                  <span class="final-type">{{ group.type }}</span>
                  <div class="final-grid">
                    @for (final of group.items; track final.sound) {
                      <button type="button" class="final-cell" (click)="speakFinal(final.sound)">
                        <span>{{ final.sound }}</span>
                        <app-icon name="volume" [size]="10" />
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          </section>
        }
        @case ('tones') {
          <section class="tone-page">
            <div class="tone-cards">
              @for (tone of data.tones; track tone.tone) {
                <div class="tone-card">
                  <span class="tone-number">{{ tone.tone }}</span>
                  <h3>{{ tone.name }}</h3>
                  <div class="tone-example"><span class="hanzi">{{ tone.hanzi }}</span><strong>{{ tone.example }}</strong><span>{{ tone.meaning }}</span></div>
                  <button class="speak-line" type="button" (click)="speak(tone.hanzi)"><app-icon name="volume" [size]="13" /> Listen</button>
                </div>
              }
            </div>
            <div class="pair-section">
              <div class="section-head"><div><p class="eyebrow">Tone pairs</p><h2>Train transitions, not isolated tones</h2></div><span class="text-xs muted">Tap to hear</span></div>
              <div class="pair-grid">
                @for (pair of data.tone_pairs; track pair.pair) {
                  <button class="pair-card" type="button" (click)="speak(pair.hanzi)">
                    <div class="row-between"><span class="chip plain">{{ pair.pattern }}</span><app-icon name="volume" [size]="13" /></div>
                    <span class="hanzi">{{ pair.hanzi }}</span>
                    <strong>{{ pair.pair }}</strong>
                    <small>{{ pair.meaning }}</small>
                  </button>
                }
              </div>
            </div>
            <div class="rhythm-note">
              <app-icon name="sparkles" [size]="17" />
              <div><strong>Practice in rhythm groups</strong><p>Do not read syllable by syllable like a list. Group two or three syllables, keep the final tone clear, and let unstressed syllables become shorter.</p></div>
            </div>
          </section>
        }
        @case ('pairs') {
          <section class="minimal-page">
            <div class="mini-copy">
              <p class="eyebrow">Ear training</p>
              <h2>Can you hear the contrast?</h2>
              <p>A single feature — aspiration, retroflexion, or tone — changes the word. Listen to a randomly chosen item from a minimal pair, then choose what you heard.</p>
              <div class="score-chip"><span>{{ pairScore().correct }}</span> correct of {{ pairScore().attempts }}</div>
            </div>
            @if (pairRound(); as round) {
              <div class="pair-game">
                <div class="game-top">
                  <span class="chip plain">{{ round.focus }}</span>
                  <button class="btn btn-primary btn-sm" type="button" (click)="playPairRound()"><app-icon name="play" [size]="13" /> Play item</button>
                </div>
                <div class="game-choices">
                  <button type="button" [class.correct]="pairAnswered() && round.answer === 'a'" [class.wrong]="pairAnswered() && pairChoice() === 'a' && round.answer !== 'a'" (click)="choosePair('a')" [disabled]="pairAnswered()">
                    <span class="hanzi">{{ round.a }}</span><strong>{{ round.pinyin_a }}</strong>
                  </button>
                  <button type="button" [class.correct]="pairAnswered() && round.answer === 'b'" [class.wrong]="pairAnswered() && pairChoice() === 'b' && round.answer !== 'b'" (click)="choosePair('b')" [disabled]="pairAnswered()">
                    <span class="hanzi">{{ round.b }}</span><strong>{{ round.pinyin_b }}</strong>
                  </button>
                </div>
                @if (pairAnswered()) {
                  <div class="pair-feedback" [class.correct]="pairChoice() === round.answer">
                    <app-icon [name]="pairChoice() === round.answer ? 'check' : 'x'" [size]="15" />
                    <span>{{ pairChoice() === round.answer ? 'Correct.' : 'Not quite.' }} You heard <strong class="hanzi">{{ round.answer === 'a' ? round.a : round.b }}</strong> ({{ round.answer === 'a' ? round.pinyin_a : round.pinyin_b }}).</span>
                    <button class="btn btn-ghost btn-sm" type="button" (click)="nextPairRound()">Next</button>
                  </div>
                }
              </div>
            }
            <div class="all-pairs">
              <p class="eyebrow">All minimal pairs</p>
              @for (pair of data.minimal_pairs; track pair.a) {
                <div class="pair-row"><span class="hanzi">{{ pair.a }}</span><em>{{ pair.pinyin_a }}</em><span class="vs">vs</span><span class="hanzi">{{ pair.b }}</span><em>{{ pair.pinyin_b }}</em><small>{{ pair.focus }}</small><button type="button" (click)="speak(pair.a)"><app-icon name="volume" [size]="12" /></button><button type="button" (click)="speak(pair.b)"><app-icon name="volume" [size]="12" /></button></div>
              }
            </div>
          </section>
        }
        @case ('speak') {
          <section class="speak-page">
            <div class="speak-target">
              <div>
                <p class="eyebrow">Record-and-compare</p>
                <h2>What did the recogniser hear?</h2>
                <p>Listen to the model, record your voice, then run browser speech recognition. The score compares recognised characters, completeness, and pacing — not acoustic phonemes.</p>
              </div>
              <label class="field target-select">
                <span class="label">Target phrase</span>
                <select class="select" [ngModel]="targetIndex()" (ngModelChange)="setTarget($event)">
                  @for (target of targets; track target.zh; let i = $index) {
                    <option [ngValue]="i">{{ target.zh }} · {{ target.pinyin }}</option>
                  }
                </select>
              </label>
            </div>
            <div class="speak-grid">
              <div class="target-card">
                <span class="chip plain">Target</span>
                <p class="target-hanzi hanzi">{{ currentTarget().zh }}</p>
                <p class="target-pinyin">{{ currentTarget().pinyin }}</p>
                <p class="target-en">{{ currentTarget().en }}</p>
                <div class="row wrap">
                  <button class="btn btn-ghost btn-sm" type="button" (click)="speak(currentTarget().zh)"><app-icon name="volume" [size]="14" /> Listen to model</button>
                  <button class="btn btn-ghost btn-sm" type="button" (click)="slowModel()"><app-icon name="headphones" [size]="14" /> Slow playback</button>
                </div>
              </div>
              <div class="record-card">
                <div class="record-stage">
                  <button class="record-btn" type="button" [class.recording]="recording()" (click)="toggleRecording()" [disabled]="recognizing()">
                    <app-icon [name]="recording() ? 'pause' : 'mic'" [size]="25" />
                  </button>
                  <div class="record-copy">
                    <strong>{{ recording() ? 'Recording…' : recordingUrl() ? 'Recording ready' : 'Record your voice' }}</strong>
                    <span>{{ recording() ? 'Speak clearly, then stop.' : recordingUrl() ? 'Play it back against the model.' : 'Microphone access is required.' }}</span>
                  </div>
                  @if (recording()) { <span class="rec-time">{{ recordSeconds() }}s</span> }
                </div>
                @if (recordingUrl(); as url) {
                  <audio [src]="url" controls class="playback"></audio>
                }
                <div class="record-actions">
                  <button class="btn btn-primary btn-sm" type="button" (click)="assess()" [disabled]="recognizing() || recording()">
                    @if (recognizing()) { <span class="spinner"></span> Listening… } @else { <app-icon name="sparkles" [size]="13" /> Assess with recognition }
                  </button>
                  <span class="text-xs muted">Or type/edit the transcript below.</span>
                </div>
                <label class="field">
                  <span class="label">Transcript</span>
                  <textarea class="textarea hanzi" [(ngModel)]="transcript" rows="2" placeholder="Recognised speech appears here."></textarea>
                </label>
                <button class="btn btn-ghost btn-sm" type="button" (click)="scoreManual()" [disabled]="!transcript.trim()">Score this transcript</button>
              </div>
            </div>

            @if (score(); as result) {
              <div class="score-panel">
                <div class="score-main">
                  <app-progress-ring [percent]="result.overall" [size]="108" [stroke]="7" />
                  <div><p class="eyebrow">Transcript alignment</p><h3>{{ result.overall >= 85 ? 'Clear and accurate' : result.overall >= 65 ? 'Recognisable, with work to do' : 'Try again slowly' }}</h3><p>{{ result.feedback[0] }}</p></div>
                </div>
                <div class="metric-grid">
                  <div><strong>{{ result.character_accuracy }}%</strong><span>character accuracy</span></div>
                  <div><strong>{{ result.completeness }}%</strong><span>completeness</span></div>
                  <div><strong>{{ result.fluency }}%</strong><span>pacing</span></div>
                  <div><strong>{{ result.tone_accuracy === null ? '—' : result.tone_accuracy + '%' }}</strong><span>tone accuracy*</span></div>
                </div>
                @for (note of result.feedback.slice(1); track note) { <p class="score-note"><app-icon name="check" [size]="12" /> {{ note }}</p> }
                <p class="disclaimer">*Tone accuracy is not estimated from text alone. {{ result.disclaimer }}</p>
              </div>
            }
            <p class="method-note">{{ data.disclaimer }}</p>
          </section>
        }
      }
    }
  `,
  styles: [
    `
      .pron-hero { display: grid; grid-template-columns: 1.1fr .9fr; gap: 25px; padding: 27px; border-radius: 16px; background: #26221d; color: #f3e8d8; align-items: center; margin-bottom: 23px; }
      .pron-hero h2 { color: #fff6e9; font-size: clamp(29px, 3.6vw, 43px); font-weight: 500; letter-spacing: -.045em; margin: 7px 0 10px; }
      .hero-copy > p:last-of-type { font-size: 10.5px; line-height: 1.7; color: #a99b89; max-width: 480px; margin: 0 0 18px; }
      .tone-strip { display: flex; gap: 7px; }
      .tone-strip button { flex: 1; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.03); border-radius: 8px; padding: 9px 6px; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 2px; color: #f0e4d3; }
      .tone-strip button:hover { border-color: rgba(221,164,116,.5); }
      .tone-num { font-size: 7px; color: #b6895b; font-weight: 800; }
      .tone-strip strong { font-size: 25px; font-weight: 400; }
      .tone-strip em { font-style: normal; font-size: 8px; color: #d5a77b; }
      .tone-strip small { font-size: 7px; color: #8f8271; }
      .tone-visual { border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.025); border-radius: 10px; padding: 15px 18px; }
      .tone-visual svg { width: 100%; height: auto; }
      .legend { display: flex; gap: 11px; flex-wrap: wrap; font-size: 7.5px; color: #a99b89; margin-top: 4px; }
      .legend span { display: flex; align-items: center; gap: 4px; }
      .legend i { width: 6px; height: 6px; border-radius: 50%; }
      .tone-visual > p { margin: 10px 0 0; }
      .pron-tabs { margin-bottom: 20px; }
      .pron-tabs .tab { font-size: 10px; }
      .chart-section { background: var(--surface); border: 1px solid var(--line); border-radius: 13px; padding: 22px; margin-bottom: 14px; }
      .chart-head { display: flex; justify-content: space-between; gap: 20px; align-items: flex-start; margin-bottom: 15px; }
      .chart-head h2 { margin: 4px 0 4px; font-size: 24px; font-weight: 500; }
      .chart-head p:last-child { margin: 0; font-size: 9.5px; color: var(--ink-muted); line-height: 1.6; max-width: 650px; }
      .initial-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 7px; }
      .sound-cell { border: 1px solid var(--line); border-radius: 8px; padding: 9px 8px; background: var(--surface-2); text-align: left; cursor: pointer; display: flex; flex-direction: column; }
      .sound-cell:hover { border-color: var(--red); }
      .sound-cell strong { font-size: 15px; color: var(--red); font-weight: 600; }
      .sound-cell > span { font-size: 16px; margin: 1px 0; }
      .sound-cell em { font-style: normal; font-size: 7.5px; color: var(--ink-muted); }
      .sound-cell small { font-size: 6.5px; color: var(--ink-muted); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .final-groups { display: flex; flex-direction: column; gap: 13px; }
      .final-group { display: flex; gap: 11px; align-items: flex-start; }
      .final-type { width: 65px; flex: 0 0 auto; font-size: 8px; text-transform: uppercase; letter-spacing: .08em; color: var(--ink-muted); font-weight: 800; padding-top: 8px; }
      .final-grid { display: flex; flex-wrap: wrap; gap: 5px; }
      .final-cell { border: 1px solid var(--line); border-radius: 6px; background: var(--surface-2); padding: 6px 10px; cursor: pointer; display: flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 600; color: var(--ink-soft); }
      .final-cell:hover { border-color: var(--red); color: var(--red); }
      .final-cell app-icon { opacity: .45; }
      .tone-cards { display: grid; grid-template-columns: repeat(5, 1fr); gap: 9px; margin-bottom: 24px; }
      .tone-card { background: var(--surface); border: 1px solid var(--line); border-radius: 11px; padding: 16px; position: relative; }
      .tone-number { position: absolute; top: 10px; right: 12px; font-family: var(--font-display); font-size: 25px; color: var(--red); opacity: .25; }
      .tone-card h3 { margin: 0 0 12px; font-size: 15px; font-weight: 500; }
      .tone-example { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
      .tone-example > span:first-child { font-size: 37px; line-height: 1.1; }
      .tone-example strong { font-size: 10px; color: var(--red); }
      .tone-example span:last-child { font-size: 8px; color: var(--ink-muted); }
      .speak-line { border: 0; background: none; color: var(--ink-muted); font-size: 8px; display: flex; align-items: center; gap: 4px; cursor: pointer; padding: 9px 0 0; }
      .speak-line:hover { color: var(--red); }
      .pair-section { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 21px; }
      .pair-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
      .pair-card { border: 1px solid var(--line); border-radius: 8px; background: var(--surface-2); padding: 11px; text-align: left; cursor: pointer; color: var(--ink); }
      .pair-card:hover { border-color: var(--red); }
      .pair-card .hanzi { display: block; font-size: 21px; margin: 8px 0 2px; }
      .pair-card strong { display: block; font-size: 9px; color: var(--red); }
      .pair-card small { display: block; font-size: 8px; color: var(--ink-muted); margin-top: 1px; }
      .rhythm-note { display: flex; gap: 10px; margin-top: 13px; padding: 15px 18px; border-radius: 9px; background: var(--gold-soft); color: var(--gold); }
      .rhythm-note strong { display: block; color: var(--ink); font-size: 10px; }
      .rhythm-note p { margin: 2px 0 0; font-size: 9px; color: var(--ink-soft); line-height: 1.6; }
      .minimal-page { display: grid; grid-template-columns: 290px 1fr; gap: 18px; align-items: start; }
      .mini-copy { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 22px; }
      .mini-copy h2 { font-size: 26px; font-weight: 500; letter-spacing: -.025em; margin: 5px 0 9px; }
      .mini-copy > p:not(.eyebrow) { font-size: 10px; line-height: 1.7; color: var(--ink-muted); }
      .score-chip { display: inline-flex; align-items: baseline; gap: 5px; background: var(--green-soft); color: var(--green); padding: 7px 10px; border-radius: 7px; font-size: 9px; margin-top: 7px; }
      .score-chip span { font-family: var(--font-display); font-size: 21px; font-weight: 500; }
      .pair-game { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 22px; }
      .game-top { display: flex; justify-content: space-between; align-items: center; }
      .game-choices { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 20px 0; }
      .game-choices button { border: 1px solid var(--line-strong); background: var(--surface-2); border-radius: 9px; padding: 20px; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 4px; }
      .game-choices button:hover:not(:disabled) { border-color: var(--red); }
      .game-choices .hanzi { font-size: 55px; line-height: 1; }
      .game-choices strong { font-size: 11px; color: var(--red); }
      .game-choices button.correct { border-color: var(--green); background: var(--green-soft); }
      .game-choices button.wrong { border-color: var(--red); background: var(--red-soft); }
      .pair-feedback { display: flex; align-items: center; gap: 8px; padding: 10px; background: var(--gold-soft); border-radius: 7px; font-size: 9.5px; flex-wrap: wrap; }
      .pair-feedback.correct { background: var(--green-soft); color: var(--green); }
      .pair-feedback .btn { margin-left: auto; }
      .all-pairs { grid-column: span 2; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 20px; }
      .pair-row { display: flex; align-items: center; gap: 7px; padding: 7px 0; border-bottom: 1px solid var(--line); font-size: 11px; }
      .pair-row:last-child { border-bottom: 0; }
      .pair-row .hanzi { font-size: 17px; }
      .pair-row em { font-style: normal; color: var(--red); font-size: 8px; }
      .pair-row .vs { color: var(--ink-muted); font-size: 7px; }
      .pair-row small { margin-left: auto; color: var(--ink-muted); font-size: 8px; }
      .pair-row button { border: 0; background: var(--surface-2); color: var(--red); width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; cursor: pointer; }
      .speak-page { display: flex; flex-direction: column; gap: 14px; }
      .speak-target { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 21px; display: flex; justify-content: space-between; gap: 25px; align-items: flex-end; }
      .speak-target h2 { font-size: 26px; font-weight: 500; margin: 4px 0 7px; }
      .speak-target p:last-child { font-size: 9.5px; color: var(--ink-muted); line-height: 1.6; max-width: 620px; margin: 0; }
      .target-select { width: 280px; flex: 0 0 auto; }
      .speak-grid { display: grid; grid-template-columns: .85fr 1.15fr; gap: 14px; }
      .target-card, .record-card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 21px; }
      .target-hanzi { font-size: 42px; line-height: 1.2; margin: 15px 0 5px; }
      .target-pinyin { font-size: 12px; color: var(--red); margin: 0; }
      .target-en { font-size: 9.5px; color: var(--ink-muted); margin: 4px 0 19px; }
      .record-stage { display: flex; align-items: center; gap: 12px; padding: 13px; background: var(--surface-2); border-radius: 9px; margin-bottom: 11px; }
      .record-btn { width: 54px; height: 54px; border-radius: 50%; border: 0; background: var(--red); color: #fff; display: grid; place-items: center; cursor: pointer; flex: 0 0 auto; box-shadow: 0 0 0 5px var(--red-soft); }
      .record-btn.recording { animation: pulse 1.2s infinite; background: var(--red-deep); }
      @keyframes pulse { 50% { box-shadow: 0 0 0 11px transparent; } }
      .record-copy strong { display: block; font-size: 10.5px; }
      .record-copy span { display: block; font-size: 8.5px; color: var(--ink-muted); margin-top: 2px; }
      .rec-time { margin-left: auto; font-family: monospace; font-size: 10px; color: var(--red); font-weight: 700; }
      .playback { width: 100%; height: 34px; margin-bottom: 9px; }
      .record-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 11px; }
      .score-panel { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 22px; }
      .score-main { display: flex; align-items: center; gap: 20px; margin-bottom: 16px; }
      .score-main h3 { font-size: 22px; font-weight: 500; margin: 3px 0 4px; }
      .score-main p:last-child { margin: 0; font-size: 9.5px; color: var(--ink-muted); line-height: 1.5; }
      .metric-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
      .metric-grid div { padding: 10px; background: var(--surface-2); border-radius: 7px; text-align: center; }
      .metric-grid strong { display: block; font-family: var(--font-display); font-size: 20px; font-weight: 500; }
      .metric-grid span { display: block; font-size: 7px; text-transform: uppercase; letter-spacing: .07em; color: var(--ink-muted); margin-top: 1px; }
      .score-note { display: flex; gap: 5px; font-size: 8.5px; color: var(--ink-muted); margin: 5px 0 0; align-items: flex-start; }
      .score-note app-icon { color: var(--green); margin-top: 1px; }
      .disclaimer { font-size: 8px; color: var(--ink-muted); margin: 11px 0 0; border-top: 1px solid var(--line); padding-top: 9px; line-height: 1.55; }
      .method-note { font-size: 8px; color: var(--ink-muted); margin: 0; }
      @media (max-width: 1050px) {
        .initial-grid { grid-template-columns: repeat(5, 1fr); }
        .pair-grid { grid-template-columns: repeat(3, 1fr); }
        .speak-grid { grid-template-columns: 1fr; }
        .minimal-page { grid-template-columns: 1fr; }
        .all-pairs { grid-column: span 1; }
      }
      @media (max-width: 800px) {
        .pron-hero { grid-template-columns: 1fr; }
        .tone-cards { grid-template-columns: repeat(2, 1fr); }
        .speak-target { flex-direction: column; align-items: stretch; }
        .target-select { width: 100%; }
      }
      @media (max-width: 600px) {
        .initial-grid { grid-template-columns: repeat(3, 1fr); }
        .tone-strip { flex-wrap: wrap; }
        .tone-strip button { flex: 0 0 calc(20% - 6px); min-width: 52px; }
        .pair-grid { grid-template-columns: 1fr 1fr; }
        .metric-grid { grid-template-columns: 1fr 1fr; }
        .final-group { flex-direction: column; gap: 3px; }
        .score-main { flex-direction: column; text-align: center; }
        .pair-game { padding: 15px; }
      }
    `,
  ],
})
export class PronunciationPage implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly speech = inject(SpeechService);
  private readonly toast = inject(ToastService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly curriculum = signal<PronunciationCurriculum | null>(null);
  readonly loading = signal(true);
  readonly tab = signal<'chart' | 'tones' | 'pairs' | 'speak'>('chart');

  readonly targets: TargetPhrase[] = [
    { zh: '你好', pinyin: 'nǐ hǎo', en: 'Hello' },
    { zh: '谢谢', pinyin: 'xièxie', en: 'Thank you' },
    { zh: '学习中文', pinyin: 'xuéxí Zhōngwén', en: 'Study Chinese' },
    { zh: '我是学生', pinyin: 'wǒ shì xuésheng', en: 'I am a student' },
    { zh: '妈妈骑马', pinyin: 'māma qí mǎ', en: 'Mother rides a horse' },
    { zh: '我想去中国工作', pinyin: 'wǒ xiǎng qù Zhōngguó gōngzuò', en: 'I want to work in China' },
  ];
  readonly targetIndex = signal(0);
  readonly recording = signal(false);
  readonly recordSeconds = signal(0);
  readonly recordingUrl = signal<SafeUrl | null>(null);
  readonly recognizing = signal(false);
  readonly score = signal<PronunciationScore | null>(null);
  readonly pairRound = signal<any | null>(null);
  readonly pairChoice = signal<'a' | 'b' | null>(null);
  readonly pairAnswered = signal(false);
  readonly pairScore = signal({ correct: 0, attempts: 0 });
  transcript = '';

  private recorder?: RecordingHandle;
  private recordTimer?: ReturnType<typeof setInterval>;
  private recordStart = 0;

  ngOnInit(): void {
    void this.load();
  }

  ngOnDestroy(): void {
    this.recorder?.cancel();
    clearInterval(this.recordTimer);
    this.speech.stopSpeaking();
    const url = this.recordingUrl();
    if (url) URL.revokeObjectURL((url as any).changingThisBreaksApplicationSecurity ?? String(url));
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const data = await firstValueFrom(this.api.get<PronunciationCurriculum>('/pronunciation/curriculum'));
      this.curriculum.set(data);
      this.buildPairRound(data);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  currentTarget(): TargetPhrase {
    return this.targets[this.targetIndex()];
  }

  setTarget(index: number): void {
    this.targetIndex.set(Number(index));
    this.score.set(null);
    this.transcript = '';
  }

  finalGroups(): { type: string; items: { sound: string; type: string }[] }[] {
    const data = this.curriculum();
    if (!data) return [];
    const groups: Record<string, { sound: string; type: string }[]> = {};
    for (const final of data.finals) {
      groups[final.type] = groups[final.type] ?? [];
      groups[final.type].push(final);
    }
    return Object.entries(groups).map(([type, items]) => ({ type, items }));
  }

  private speakOrToast(text: string, rate = 0.82): void {
    this.speech.speak(text, rate).catch((error) => this.toast.error(error.message));
  }

  speak(text: string): void {
    this.speakOrToast(text);
  }

  slowModel(): void {
    this.speakOrToast(this.currentTarget().zh, 0.58);
  }

  speakFinal(final: string): void {
    const examples: Record<string, string> = {
      a: '阿', o: '哦', e: '鹅', i: '一', u: '五', 'ü': '鱼', ai: '爱', ei: '诶', ao: '奥', ou: '欧',
      an: '安', en: '恩', ang: '昂', eng: '鞥', ong: '中', ia: '呀', ie: '也', iao: '要', iu: '有',
      ian: '眼', in: '因', iang: '羊', ing: '英', iong: '用', ua: '蛙', uo: '我', uai: '外', ui: '为',
      uan: '完', un: '文', uang: '王', ueng: '翁', 'üe': '月', 'üan': '元', 'ün': '云', er: '二',
    };
    this.speakOrToast(examples[final] ?? final);
  }

  async toggleRecording(): Promise<void> {
    if (this.recording()) {
      await this.stopRecording();
      return;
    }
    try {
      this.recorder = await this.speech.startRecording();
      this.recording.set(true);
      this.recordStart = Date.now();
      this.recordSeconds.set(0);
      this.recordTimer = setInterval(() => this.recordSeconds.set(Math.round((Date.now() - this.recordStart) / 1000)), 250);
      this.score.set(null);
    } catch (error: any) {
      this.toast.error(error.message ?? 'Could not access the microphone.');
    }
  }

  private async stopRecording(): Promise<void> {
    clearInterval(this.recordTimer);
    this.recording.set(false);
    const recorder = this.recorder;
    this.recorder = undefined;
    if (!recorder) return;
    try {
      const blob = await recorder.stop();
      if (blob.size < 500) {
        this.toast.error('The recording was too short.');
        return;
      }
      const old = this.recordingUrl();
      if (old) URL.revokeObjectURL(String((old as any).changingThisBreaksApplicationSecurity ?? old));
      this.recordingUrl.set(this.sanitizer.bypassSecurityTrustUrl(URL.createObjectURL(blob)));
    } catch {
      this.toast.error('The recording could not be prepared.');
    }
  }

  assess(): void {
    this.recognizing.set(true);
    this.speech.recognizeOnce().subscribe({
      next: (text) => {
        this.transcript = text;
        void this.requestScore(text);
      },
      error: (error) => {
        this.recognizing.set(false);
        this.toast.error(error.message);
      },
      complete: () => this.recognizing.set(false),
    });
  }

  scoreManual(): void {
    void this.requestScore(this.transcript);
  }

  private async requestScore(transcript: string): Promise<void> {
    if (!transcript.trim()) {
      this.toast.error('Record or type a transcript first.');
      return;
    }
    try {
      const result = await firstValueFrom(
        this.api.post<PronunciationScore>('/pronunciation/score', {
          target_text: this.currentTarget().zh,
          target_pinyin: this.currentTarget().pinyin,
          transcript,
          duration_seconds: this.recordSeconds(),
        })
      );
      this.score.set(result);
      this.toast.success(`Assessment complete: ${result.overall}/100`);
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  private buildPairRound(data: PronunciationCurriculum): void {
    const pair = data.minimal_pairs[Math.floor(Math.random() * data.minimal_pairs.length)];
    this.pairRound.set({ ...pair, answer: Math.random() > 0.5 ? 'a' : 'b' });
    this.pairChoice.set(null);
    this.pairAnswered.set(false);
  }

  playPairRound(): void {
    const round = this.pairRound();
    if (!round) return;
    this.speakOrToast(round.answer === 'a' ? round.a : round.b);
  }

  choosePair(choice: 'a' | 'b'): void {
    const round = this.pairRound();
    if (!round || this.pairAnswered()) return;
    this.pairChoice.set(choice);
    this.pairAnswered.set(true);
    const correct = choice === round.answer;
    this.pairScore.update((value) => ({ correct: value.correct + (correct ? 1 : 0), attempts: value.attempts + 1 }));
    if (correct) this.toast.success('Correct discrimination.');
  }

  nextPairRound(): void {
    const data = this.curriculum();
    if (data) this.buildPairRound(data);
  }
}