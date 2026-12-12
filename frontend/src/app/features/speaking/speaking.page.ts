import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AiFeedback } from '../../core/models';
import { MarkdownPipe } from '../../core/pipes';
import { RecordingHandle, SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

interface Scenario {
  id: string;
  title: string;
  level: number;
  setting: string;
  opening: string;
  goals: string[];
}

interface Turn { role: 'user' | 'assistant'; content: string; feedback?: AiFeedback | null; }

@Component({
  selector: 'app-speaking',
  standalone: true,
  imports: [FormsModule, IconComponent, PageHeaderComponent, MarkdownPipe],
  template: `
    <app-page-header
      eyebrow="Speaking academy · 口语"
      title="Use it out loud, early"
      subtitle="Role-play real situations, get level-aware feedback, and keep a recording journal of your speaking."
    >
      <a class="btn btn-ghost" routerLink="/pronunciation"><app-icon name="volume" [size]="14" /> Pronunciation lab</a>
      <a class="btn btn-primary" routerLink="/tutor"><app-icon name="sparkles" [size]="14" /> Open AI tutor</a>
    </app-page-header>

    <section class="speak-hero">
      <div class="hero-copy">
        <p class="eyebrow" style="color:#e1b38a">Role-play · Feedback · Repeat</p>
        <h2>Fluency is built<br />in incomplete sentences.</h2>
        <p>Start with a situation, not a grammar drill. Listen to the opening, answer aloud, and let the tutor respond at your level. Perfection comes later.</p>
      </div>
      <div class="hero-quote">
        <span class="quote-mark">“</span>
        <p class="hanzi">说错没关系，不说才是问题。</p>
        <span>Making a mistake is fine. Not speaking is the problem.</span>
        <div class="hero-tags"><span>tone feedback</span><span>natural phrasing</span><span>level-aware</span></div>
      </div>
    </section>

    @if (!selected()) {
      <div class="section-head">
        <div><p class="eyebrow">Conversation scenarios</p><h2>Choose a room</h2></div>
        <span class="text-xs muted">{{ scenarios().length }} role-plays</span>
      </div>
      <div class="scenario-grid">
        @for (scenario of scenarios(); track scenario.id) {
          <button class="scenario-card" type="button" (click)="start(scenario)">
            <div class="row-between">
              <span class="scenario-icon"><app-icon [name]="scenarioIcon(scenario.id)" [size]="21" /></span>
              <span class="chip plain">HSK {{ scenario.level }}</span>
            </div>
            <h3>{{ scenario.title }}</h3>
            <p>{{ scenario.setting }}</p>
            <div class="scenario-opening hanzi">{{ scenario.opening }}</div>
            <span class="start-room">Enter room <app-icon name="arrow-right" [size]="12" /></span>
          </button>
        }
      </div>
      <section class="speak-tips">
        <div><span>01</span><strong>Listen for the intent.</strong><p>You do not need every word to answer the question.</p></div>
        <div><span>02</span><strong>Answer in one breath.</strong><p>Keep the sentence short enough to finish without restarting.</p></div>
        <div><span>03</span><strong>Use the feedback.</strong><p>Repeat the turn once with the correction applied.</p></div>
      </section>
    } @else {
      @if (selected(); as scenario) {
        <div class="room-head">
          <div>
            <button class="back-link" type="button" (click)="leave()"><app-icon name="arrow-left" [size]="13" /> All scenarios</button>
            <h2>{{ scenario.title }}</h2>
            <p>{{ scenario.setting }}</p>
          </div>
          <span class="chip red">HSK {{ scenario.level }} role-play</span>
        </div>
        <div class="room-layout">
          <section class="conversation-panel">
            <div class="room-top">
              <div class="row"><span class="room-orb"><app-icon name="sparkles" [size]="15" /></span><div><strong>Mandarin conversation partner</strong><span>{{ turns().length }} turns</span></div></div>
              <button class="btn btn-ghost btn-sm" type="button" (click)="restart()"><app-icon name="rotate" [size]="12" /> Restart</button>
            </div>
            <div class="chat">
              @for (turn of turns(); track $index) {
                <div class="turn" [class.user]="turn.role === 'user'">
                  @if (turn.role === 'assistant') { <span class="speaker-orb hanzi">文</span> }
                  <div class="turn-content">
                    <span class="turn-label">{{ turn.role === 'assistant' ? 'Tutor' : 'You' }}</span>
                    <div class="turn-bubble" [innerHTML]="turn.content | markdown"></div>
                    @if (turn.feedback; as feedback) {
                      <div class="turn-feedback">
                        @if (feedback.grammar) { <p><strong>Grammar</strong> {{ feedback.grammar }}</p> }
                        @if (feedback.tones) { <p><strong>Tone</strong> {{ feedback.tones }}</p> }
                        @if (feedback.next_step) { <p><strong>Next</strong> {{ feedback.next_step }}</p> }
                        @if (feedback.corrections?.length) {
                          @for (correction of feedback.corrections; track correction.original) {
                            <div class="correction"><span class="hanzi">{{ correction.original }}</span><app-icon name="arrow-right" [size]="11" /><span class="hanzi">{{ correction.improved }}</span><small>{{ correction.reason }}</small></div>
                          }
                        }
                      </div>
                    }
                    @if (turn.role === 'assistant') {
                      <button class="speak-turn" type="button" (click)="speak(turn.content)"><app-icon name="volume" [size]="12" /> Listen</button>
                    }
                  </div>
                </div>
              }
              @if (sending()) {
                <div class="turn"><span class="speaker-orb hanzi">文</span><div class="typing"><span></span><span></span><span></span></div></div>
              }
            </div>

            <div class="composer">
              <div class="voice-row">
                <button class="voice-btn" type="button" [class.recording]="recording()" (click)="toggleRecording()" [disabled]="recognizing() || sending()">
                  <app-icon [name]="recording() ? 'pause' : 'mic'" [size]="18" />
                </button>
                <button class="btn btn-ghost btn-sm" type="button" (click)="recognize()" [disabled]="recognizing() || recording()">
                  <app-icon name="sparkles" [size]="12" /> {{ recognizing() ? 'Listening…' : 'Speak answer' }}
                </button>
                @if (recording()) { <span class="rec-time">{{ recordSeconds() }}s recording</span> }
                @if (audioUrl(); as url) {
                  <audio [src]="url" controls class="audio-playback"></audio>
                }
              </div>
              <div class="input-row">
                <textarea
                  class="composer-input hanzi"
                  [(ngModel)]="draft"
                  rows="2"
                  placeholder="用中文回答，或输入英文／印尼语求助…"
                  (keydown.control.enter)="send()"
                ></textarea>
                <button class="send-btn" type="button" (click)="send()" [disabled]="!draft.trim() || sending()">
                  <app-icon name="arrow-right" [size]="17" />
                </button>
              </div>
              <div class="composer-hint"><span>Ctrl + Enter to send</span><span>Voice is transcribed by your browser</span></div>
            </div>
          </section>

          <aside class="room-side">
            <div class="side-card">
              <p class="eyebrow">Your goals</p>
              @for (goal of scenario.goals; track goal; let i = $index) {
                <div class="goal"><span>{{ i + 1 }}</span><p>{{ goal }}</p></div>
              }
            </div>
            <div class="side-card">
              <p class="eyebrow">Scenario language</p>
              <div class="phrase"><span class="hanzi">请慢一点说。</span><small>Please speak a little slower.</small></div>
              <div class="phrase"><span class="hanzi">这个用中文怎么说？</span><small>How do you say this in Chinese?</small></div>
              <div class="phrase"><span class="hanzi">我可以再说一次吗？</span><small>Can I say it again?</small></div>
            </div>
            <div class="side-card warm">
              <p class="eyebrow">Coach's rule</p>
              <p class="text-xs">Do not switch to English just because a sentence is imperfect. Repair the conversation in Chinese first; ask for a word only when the turn is blocked.</p>
            </div>
          </aside>
        </div>
      }
    }
  `,
  styles: [
    `
      .speak-hero { display: grid; grid-template-columns: 1.1fr .9fr; gap: 26px; background: #26221d; color: #f3e8d7; border-radius: 16px; padding: 28px; margin-bottom: 25px; align-items: center; }
      .speak-hero h2 { color: #fff6e9; font-size: clamp(29px, 3.7vw, 43px); font-weight: 500; letter-spacing: -.04em; margin: 7px 0 10px; }
      .hero-copy > p:last-child { font-size: 10.5px; line-height: 1.7; color: #a99b89; max-width: 500px; margin: 0; }
      .hero-quote { border-left: 1px solid rgba(255,255,255,.14); padding-left: 25px; }
      .quote-mark { font-family: var(--font-display); font-size: 40px; color: #c1845e; line-height: .6; }
      .hero-quote p { font-size: 16px; line-height: 1.7; color: #e8d8c4; margin: 8px 0 7px; }
      .hero-quote > span { display: block; font-family: var(--font-display); font-size: 11px; font-style: italic; color: #998b7a; line-height: 1.5; }
      .hero-tags { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 14px; }
      .hero-tags span { font-size: 7px; border: 1px solid rgba(255,255,255,.12); border-radius: 99px; padding: 3px 7px; color: #b3a491; }
      .section-head h2 { margin: 4px 0 0; font-size: 26px; font-weight: 500; }
      .scenario-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
      .scenario-card { border: 1px solid var(--line); border-radius: 12px; background: var(--surface); padding: 19px; text-align: left; cursor: pointer; display: flex; flex-direction: column; color: var(--ink); }
      .scenario-card:hover { border-color: var(--red); transform: translateY(-2px); box-shadow: var(--shadow); }
      .scenario-icon { width: 37px; height: 37px; display: grid; place-items: center; border-radius: 9px; background: var(--red-soft); color: var(--red); }
      .scenario-card h3 { font-size: 19px; font-weight: 500; margin: 15px 0 5px; }
      .scenario-card > p { font-size: 9px; line-height: 1.55; color: var(--ink-muted); margin: 0 0 11px; min-height: 30px; }
      .scenario-opening { font-size: 11px; padding: 9px; background: var(--surface-2); border-radius: 6px; color: var(--ink-soft); line-height: 1.55; }
      .start-room { margin-top: 13px; font-size: 8px; color: var(--red); font-weight: 800; display: flex; align-items: center; gap: 3px; }
      .speak-tips { display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin-top: 25px; padding-top: 20px; border-top: 1px solid var(--line); }
      .speak-tips > div { display: grid; grid-template-columns: 24px 1fr; gap: 7px; align-items: start; }
      .speak-tips span { font-family: var(--font-display); font-size: 13px; color: var(--red); opacity: .55; }
      .speak-tips strong { font-size: 10px; }
      .speak-tips p { grid-column: 2; margin: 0; font-size: 8.5px; color: var(--ink-muted); line-height: 1.55; }
      .room-head { display: flex; justify-content: space-between; gap: 20px; align-items: flex-start; margin-bottom: 19px; }
      .back-link { border: 0; background: none; color: var(--ink-muted); font-size: 9px; display: flex; gap: 4px; align-items: center; cursor: pointer; padding: 0; margin-bottom: 10px; }
      .back-link:hover { color: var(--red); }
      .room-head h2 { margin: 0 0 4px; font-size: 30px; font-weight: 500; letter-spacing: -.03em; }
      .room-head p { margin: 0; font-size: 10px; color: var(--ink-muted); }
      .room-layout { display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 15px; align-items: start; }
      .conversation-panel { background: var(--surface); border: 1px solid var(--line); border-radius: 13px; overflow: hidden; }
      .room-top { display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; border-bottom: 1px solid var(--line); background: var(--surface-2); }
      .room-orb { width: 32px; height: 32px; border-radius: 50%; background: var(--ink); color: var(--paper); display: grid; place-items: center; }
      .room-top strong { display: block; font-size: 10px; }
      .room-top span { display: block; font-size: 8px; color: var(--ink-muted); margin-top: 1px; }
      .chat { padding: 19px; display: flex; flex-direction: column; gap: 16px; min-height: 300px; max-height: 500px; overflow-y: auto; background: var(--surface-2); }
      .turn { display: flex; gap: 8px; align-items: flex-start; }
      .turn.user { flex-direction: row-reverse; }
      .speaker-orb { width: 26px; height: 26px; border-radius: 50%; background: var(--ink); color: var(--paper); display: grid; place-items: center; font-size: 11px; flex: 0 0 auto; }
      .turn-content { max-width: 83%; }
      .turn.user .turn-content { display: flex; flex-direction: column; align-items: flex-end; }
      .turn-label { display: block; font-size: 7px; text-transform: uppercase; letter-spacing: .1em; color: var(--ink-muted); font-weight: 800; margin-bottom: 4px; }
      .turn-bubble { background: var(--surface); border: 1px solid var(--line); border-radius: 3px 12px 12px 12px; padding: 11px 13px; font-size: 11px; line-height: 1.65; color: var(--ink-soft); }
      .turn.user .turn-bubble { background: var(--red); color: #fff8f0; border-color: var(--red); border-radius: 12px 3px 12px 12px; }
      .turn-feedback { margin-top: 7px; background: var(--gold-soft); border-radius: 7px; padding: 9px 11px; font-size: 8.5px; line-height: 1.55; }
      .turn-feedback p { margin: 0 0 4px; }
      .turn-feedback p:last-child { margin: 0; }
      .turn-feedback strong { color: var(--gold); margin-right: 4px; font-size: 7px; text-transform: uppercase; letter-spacing: .07em; }
      .correction { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; margin-top: 6px; padding-top: 6px; border-top: 1px solid var(--line); }
      .correction small { flex-basis: 100%; color: var(--ink-muted); font-size: 7.5px; }
      .speak-turn { border: 0; background: none; color: var(--ink-muted); font-size: 8px; display: flex; gap: 3px; align-items: center; padding: 6px 0 0; cursor: pointer; }
      .typing { display: flex; gap: 4px; padding: 13px; background: var(--surface); border: 1px solid var(--line); border-radius: 10px; }
      .typing span { width: 4px; height: 4px; border-radius: 50%; background: var(--ink-muted); animation: type 1.1s infinite alternate; }
      .typing span:nth-child(2) { animation-delay: .2s; }
      .typing span:nth-child(3) { animation-delay: .4s; }
      @keyframes type { to { opacity: .2; transform: translateY(-2px); } }
      .composer { padding: 13px 17px 11px; border-top: 1px solid var(--line); }
      .voice-row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
      .voice-btn { width: 34px; height: 34px; border-radius: 50%; border: 1px solid var(--line-strong); background: var(--surface); color: var(--red); display: grid; place-items: center; cursor: pointer; }
      .voice-btn.recording { background: var(--red); color: #fff; border-color: var(--red); animation: pulse 1.2s infinite; }
      @keyframes pulse { 50% { box-shadow: 0 0 0 7px transparent; } }
      .rec-time { font-size: 8px; color: var(--red); font-family: monospace; }
      .audio-playback { height: 29px; max-width: 220px; margin-left: auto; }
      .input-row { display: flex; align-items: flex-end; gap: 7px; }
      .composer-input { flex: 1; border: 1px solid var(--line-strong); border-radius: 8px; background: var(--surface-2); padding: 9px 11px; resize: none; outline: 0; font-size: 13px; line-height: 1.5; }
      .composer-input:focus { border-color: var(--red); box-shadow: 0 0 0 2px var(--red-soft); }
      .send-btn { width: 36px; height: 36px; border-radius: 8px; border: 0; background: var(--red); color: #fff; display: grid; place-items: center; cursor: pointer; flex: 0 0 auto; }
      .send-btn:disabled { opacity: .4; cursor: not-allowed; }
      .composer-hint { display: flex; justify-content: space-between; font-size: 7px; color: var(--ink-muted); margin-top: 5px; }
      .room-side { display: flex; flex-direction: column; gap: 11px; position: sticky; top: calc(var(--header) + 16px); }
      .side-card { background: var(--surface); border: 1px solid var(--line); border-radius: 11px; padding: 16px; }
      .goal { display: flex; gap: 8px; align-items: flex-start; padding: 7px 0; border-bottom: 1px solid var(--line); }
      .goal:last-child { border-bottom: 0; }
      .goal span { width: 17px; height: 17px; display: grid; place-items: center; border-radius: 50%; background: var(--red-soft); color: var(--red); font-size: 7px; font-weight: 800; flex: 0 0 auto; margin-top: 1px; }
      .goal p { margin: 0; font-size: 9px; line-height: 1.5; color: var(--ink-soft); }
      .phrase { padding: 7px 0; border-bottom: 1px solid var(--line); }
      .phrase:last-child { border-bottom: 0; }
      .phrase span { display: block; font-size: 11px; }
      .phrase small { display: block; font-size: 7.5px; color: var(--ink-muted); margin-top: 2px; }
      .side-card.warm { background: linear-gradient(150deg, var(--red-soft), var(--surface)); }
      @media (max-width: 1050px) { .scenario-grid { grid-template-columns: repeat(2, 1fr); } .room-layout { grid-template-columns: 1fr; } .room-side { position: static; display: grid; grid-template-columns: repeat(3, 1fr); } }
      @media (max-width: 750px) {
        .speak-hero { grid-template-columns: 1fr; }
        .hero-quote { border-left: 0; border-top: 1px solid rgba(255,255,255,.14); padding: 15px 0 0; }
        .room-side { grid-template-columns: 1fr; }
        .speak-tips { grid-template-columns: 1fr; }
        .scenario-grid { grid-template-columns: 1fr; }
        .turn-content { max-width: 90%; }
        .room-head h2 { font-size: 25px; }
      }
    `,
  ],
})
export class SpeakingPage implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly speech = inject(SpeechService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly scenarios = signal<Scenario[]>([]);
  readonly selected = signal<Scenario | null>(null);
  readonly turns = signal<Turn[]>([]);
  readonly recording = signal(false);
  readonly recordSeconds = signal(0);
  readonly recognizing = signal(false);
  readonly sending = signal(false);
  readonly audioUrl = signal<SafeUrl | null>(null);
  draft = '';

  private conversationId: number | null = null;
  private recorder?: RecordingHandle;
  private recordTimer?: ReturnType<typeof setInterval>;
  private recordingBlob: Blob | null = null;

  ngOnInit(): void {
    void firstValueFrom(this.api.get<Scenario[]>('/ai/scenarios'))
      .then((scenarios) => this.scenarios.set(scenarios))
      .catch((error) => this.toast.error(errorMessage(error)));
  }

  ngOnDestroy(): void {
    this.recorder?.cancel();
    clearInterval(this.recordTimer);
    this.speech.stopSpeaking();
    const url = this.audioUrl();
    if (url) URL.revokeObjectURL(String((url as any).changingThisBreaksApplicationSecurity ?? url));
  }

  start(scenario: Scenario): void {
    this.selected.set(scenario);
    this.restart();
  }

  restart(): void {
    const scenario = this.selected();
    if (!scenario) return;
    this.turns.set([{ role: 'assistant', content: scenario.opening }]);
    this.conversationId = null;
    this.draft = '';
    this.audioUrl.set(null);
    this.recordingBlob = null;
  }

  leave(): void {
    this.selected.set(null);
    this.speech.stopSpeaking();
  }

  scenarioIcon(id: string): string {
    const icons: Record<string, string> = {
      restaurant: 'compass', hotel: 'plane', interview: 'briefcase', directions: 'map', presentation: 'users',
    };
    return icons[id] ?? 'message';
  }

  speak(text: string): void {
    this.speech.speak(text).catch((error) => this.toast.error(error.message));
  }

  recognize(): void {
    this.recognizing.set(true);
    this.speech.recognizeOnce().subscribe({
      next: (transcript) => {
        this.draft = transcript;
      },
      error: (error) => {
        this.recognizing.set(false);
        this.toast.error(error.message);
      },
      complete: () => this.recognizing.set(false),
    });
  }

  async send(): Promise<void> {
    const scenario = this.selected();
    const message = this.draft.trim();
    if (!scenario || !message || this.sending()) return;
    this.sending.set(true);
    this.draft = '';
    this.turns.update((turns) => [...turns, { role: 'user', content: message }]);
    try {
      const isFirst = this.turns().filter((turn) => turn.role === 'user').length === 1;
      const contextual = isFirst
        ? `场景：${scenario.title}。情境：${scenario.setting}。AI 开场：${scenario.opening}\n学习者回答：${message}`
        : message;
      const response = await firstValueFrom(
        this.api.post<any>('/ai/chat', {
          message: contextual,
          conversation_id: this.conversationId,
          level: scenario.level,
          mode: 'speaking',
        })
      );
      this.conversationId = response.conversation_id;
      this.turns.update((turns) => [
        ...turns,
        { role: 'assistant', content: response.reply, feedback: response.feedback },
      ]);
      if (this.recordingBlob && this.auth.isAuthenticated()) {
        this.saveRecording(message, response.feedback);
      }
    } catch (error) {
      this.toast.error(errorMessage(error));
      this.turns.update((turns) => turns.slice(0, -1));
      this.draft = message;
    } finally {
      this.sending.set(false);
    }
  }

  private async saveRecording(message: string, feedback: AiFeedback): Promise<void> {
    if (!this.auth.isAuthenticated()) {
      this.recordingBlob = null;
      return;
    }
    const scenario = this.selected();
    const blob = this.recordingBlob;
    if (!scenario || !blob) return;
    this.recordingBlob = null;
    try {
      const upload = await firstValueFrom(this.api.upload<{ audio_url: string }>('/speaking/upload', blob, 'speaking.webm'));
      await firstValueFrom(
        this.api.post('/speaking/submissions', {
          prompt: scenario.title,
          target_text: scenario.opening,
          transcript: message,
          score: 0,
          feedback,
        })
      );
      this.toast.success('Turn saved to your speaking journal.');
    } catch {
      // Saving is a supplementary action; do not interrupt the conversation for it.
    }
  }

  async toggleRecording(): Promise<void> {
    if (this.recording()) {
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
        this.recordingBlob = blob;
        const old = this.audioUrl();
        if (old) URL.revokeObjectURL(String((old as any).changingThisBreaksApplicationSecurity ?? old));
        this.audioUrl.set(this.sanitizer.bypassSecurityTrustUrl(URL.createObjectURL(blob)));
      } catch {
        this.toast.error('The recording could not be prepared.');
      }
      return;
    }
    try {
      this.recorder = await this.speech.startRecording();
      this.recording.set(true);
      const start = Date.now();
      this.recordSeconds.set(0);
      this.recordTimer = setInterval(() => this.recordSeconds.set(Math.round((Date.now() - start) / 1000)), 250);
    } catch (error: any) {
      this.toast.error(error.message ?? 'Could not access the microphone.');
    }
  }
}