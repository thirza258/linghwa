import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { RecordingHandle, SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

interface Drill {
  exercise_id: number;
  prompt: string;
  instructions: string;
  audio_text: string;
  options: { key: string; text: string }[];
  level: number;
  course_title: string;
  lesson_title: string;
  xp_reward: number;
}

interface ShadowLine { zh: string; pinyin: string; en: string; note: string; }

@Component({
  selector: 'app-listening',
  standalone: true,
  imports: [FormsModule, IconComponent, PageHeaderComponent],
  template: `
    <app-page-header
      eyebrow="Listening academy · 听力"
      title="Train the ear before the answer"
      subtitle="Graded audio from the curriculum, slow playback, transcripts, dictation, and a shadowing studio for rhythm and tone."
    >
      <button class="btn btn-ghost" type="button" (click)="tab.set('shadow')"><app-icon name="mic" [size]="14" /> Shadowing studio</button>
    </app-page-header>

    <section class="listen-hero">
      <div class="hero-copy">
        <p class="eyebrow" style="color:#e1b38a">Listening is a skill, not a transcript</p>
        <h2>Catch the tone.<br />Then catch the meaning.</h2>
        <p>Start slow, listen in rhythm groups, and resist reading the text first. The transcript is there to verify, not to substitute for listening.</p>
        <div class="hero-controls">
          <button class="btn btn-primary" type="button" (click)="playRandom()"><app-icon name="play" [size]="14" /> Play a random drill</button>
          <span class="text-xs muted">{{ drills().length }} listening exercises</span>
        </div>
      </div>
      <div class="wave">
        @for (bar of waveBars; track $index) {
          <span [style.height.%]="bar" [style.animation-delay.ms]="$index * 45"></span>
        }
      </div>
    </section>

    <div class="listen-toolbar">
      <div class="tabs">
        <button class="tab" [class.active]="tab() === 'lab'" (click)="tab.set('lab')">Listening lab</button>
        <button class="tab" [class.active]="tab() === 'shadow'" (click)="tab.set('shadow')">Shadowing studio</button>
      </div>
      @if (tab() === 'lab') {
        <div class="level-filter">
          <button type="button" [class.active]="level() === null" (click)="setLevel(null)">All</button>
          @for (n of [0,1,2,3,4,5,6]; track n) { <button type="button" [class.active]="level() === n" (click)="setLevel(n)">{{ n === 0 ? 'Intro' : 'HSK ' + n }}</button> }
        </div>
      }
    </div>

    @if (tab() === 'lab') {
      @if (loading()) {
        <div class="drill-grid">@for (i of [1,2,3,4]; track i) { <div class="skeleton" style="height: 280px"></div> }</div>
      } @else {
        <div class="drill-grid">
          @for (drill of filtered(); track drill.exercise_id) {
            <article class="drill-card" [class.answered]="results()[drill.exercise_id]">
              <div class="drill-top">
                <div class="row"><span class="chip plain">{{ drill.level === 0 ? 'Intro' : 'HSK ' + drill.level }}</span><span class="text-xs muted">{{ drill.course_title }}</span></div>
                <span class="xp-small">+{{ drill.xp_reward }} XP</span>
              </div>
              <div class="audio-row">
                <button class="play" type="button" (click)="play(drill, 0.82)" [disabled]="playingId() === drill.exercise_id" aria-label="Play audio">
                  <app-icon [name]="playingId() === drill.exercise_id ? 'volume' : 'play'" [size]="18" />
                </button>
                <div class="wave-mini">
                  @for (bar of [30,55,80,42,68,90,50,72,38,60,85,45]; track $index) { <span [style.height.%]="bar"></span> }
                </div>
                <button class="speed" type="button" (click)="play(drill, 0.55)" title="Slow playback">0.65×</button>
              </div>
              <p class="drill-prompt">{{ drill.prompt }}</p>
              <div class="drill-options">
                @for (option of drill.options; track option.key) {
                  @let result = results()[drill.exercise_id];
                  <button
                    type="button"
                    class="drill-option"
                    [class.selected]="selected()[drill.exercise_id] === option.key"
                    [class.correct]="result && result.correct_answer?.value === option.key"
                    [class.wrong]="result && selected()[drill.exercise_id] === option.key && result.correct_answer?.value !== option.key"
                    (click)="select(drill, option.key)"
                    [disabled]="!!result"
                  >
                    <span>{{ option.key }}</span>{{ option.text }}
                  </button>
                }
              </div>
              <div class="drill-foot">
                <button class="transcript-toggle" type="button" (click)="toggleTranscript(drill.exercise_id)">
                  <app-icon [name]="showTranscript().has(drill.exercise_id) ? 'eye' : 'headphones'" [size]="12" />
                  {{ showTranscript().has(drill.exercise_id) ? 'Hide transcript' : 'Show transcript' }}
                </button>
                @if (!results()[drill.exercise_id]) {
                  <button class="btn btn-primary btn-sm" type="button" (click)="submit(drill)" [disabled]="!selected()[drill.exercise_id] || submitting() === drill.exercise_id">Check</button>
                } @else {
                  <span class="result-note" [class.correct]="results()[drill.exercise_id].correct">{{ results()[drill.exercise_id].correct ? 'Correct' : 'Review' }}</span>
                }
              </div>
              @if (showTranscript().has(drill.exercise_id)) {
                <div class="transcript hanzi">{{ drill.audio_text }}</div>
              }
              @if (results()[drill.exercise_id]; as result) {
                <div class="drill-explanation">
                  <p><strong>{{ result.correct ? 'Well heard.' : 'Listen once more.' }}</strong> {{ result.explanation }}</p>
                </div>
              }
            </article>
          }
        </div>
        @if (!filtered().length) { <div class="card card-pad center muted">No listening drills at this level yet.</div> }
      }
    } @else {
      <div class="shadow-layout">
        <div class="shadow-list">
          <div class="section-head"><div><p class="eyebrow">Shadowing</p><h2>Speak with the recording</h2></div></div>
          <p class="shadow-intro">Listen to a line, then speak along immediately. Do not wait for the end. Match rhythm before individual sounds.</p>
          @for (line of shadowLines; track line.zh; let i = $index) {
            <button class="shadow-line" [class.active]="shadowIndex() === i" type="button" (click)="selectShadow(i)">
              <span class="shadow-index">{{ String(i + 1).padStart(2, '0') }}</span>
              <div><p class="hanzi">{{ line.zh }}</p><span>{{ line.en }}</span></div>
              <span class="chip plain">{{ line.note }}</span>
            </button>
          }
        </div>
        <div class="shadow-studio">
          <p class="eyebrow">Shadowing studio</p>
          <h2>{{ currentLine().zh }}</h2>
          <p class="shadow-pinyin">{{ currentLine().pinyin }}</p>
          <p class="shadow-en">{{ currentLine().en }}</p>
          <div class="model-actions">
            <button class="btn btn-primary btn-sm" type="button" (click)="playShadow(0.82)"><app-icon name="volume" [size]="14" /> Model</button>
            <button class="btn btn-ghost btn-sm" type="button" (click)="playShadow(0.6)"><app-icon name="headphones" [size]="14" /> Slow model</button>
            <button class="btn btn-ghost btn-sm" type="button" (click)="playShadow(0.82, true)"><app-icon name="repeat" [size]="14" /> Repeat ×3</button>
          </div>
          <div class="record-area">
            <button class="record-btn" type="button" [class.recording]="recording()" (click)="toggleRecording()">
              <app-icon [name]="recording() ? 'pause' : 'mic'" [size]="22" />
            </button>
            <div><strong>{{ recording() ? 'Recording…' : shadowUrl() ? 'Compare your take' : 'Record your shadow' }}</strong><span>{{ recording() ? 'Speak along with the model.' : 'Listen, then imitate without stopping.' }}</span></div>
            @if (recording()) { <span class="rec-time">{{ recordSeconds() }}s</span> }
          </div>
          @if (shadowUrl(); as url) { <audio [src]="url" controls class="playback"></audio> }
          <div class="shadow-tips">
            <div><span>1</span>Mark the tones silently.</div>
            <div><span>2</span>Group syllables by meaning.</div>
            <div><span>3</span>Record, compare, repeat once.</div>
          </div>
          <p class="method-note">Model audio uses browser speech synthesis; replace with licensed native-speaker recordings in production.</p>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .listen-hero { display: flex; align-items: center; justify-content: space-between; gap: 30px; background: #26221d; color: #f4e8d8; border-radius: 16px; padding: 28px; margin-bottom: 22px; }
      .listen-hero h2 { color: #fff6e9; font-size: clamp(29px, 3.6vw, 42px); font-weight: 500; letter-spacing: -.04em; margin: 7px 0 10px; }
      .listen-hero .hero-copy > p:last-of-type { font-size: 10.5px; line-height: 1.7; color: #a99b89; max-width: 500px; margin: 0; }
      .hero-controls { display: flex; gap: 13px; align-items: center; margin-top: 19px; flex-wrap: wrap; }
      .wave { display: flex; gap: 4px; align-items: center; height: 160px; width: 320px; justify-content: center; flex: 0 0 auto; }
      .wave span { width: 5px; border-radius: 99px; background: linear-gradient(to top, #b3614d, #e1b189); animation: breathe 2.4s ease-in-out infinite alternate; }
      @keyframes breathe { from { transform: scaleY(.65); opacity: .55; } to { transform: scaleY(1); opacity: 1; } }
      .listen-toolbar { display: flex; justify-content: space-between; gap: 15px; align-items: center; margin-bottom: 18px; flex-wrap: wrap; }
      .listen-toolbar .tabs { border: 0; }
      .listen-toolbar .tab { font-size: 10px; padding: 7px 10px; border-radius: 6px; }
      .listen-toolbar .tab.active { background: var(--red-soft); border-bottom-color: transparent; }
      .level-filter { display: flex; gap: 3px; flex-wrap: wrap; }
      .level-filter button { border: 1px solid var(--line); background: var(--surface); color: var(--ink-muted); border-radius: 99px; padding: 5px 9px; font-size: 8px; cursor: pointer; }
      .level-filter button.active { border-color: var(--red); color: var(--red); background: var(--red-soft); }
      .drill-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
      .drill-card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 17px; display: flex; flex-direction: column; }
      .drill-card.answered { border-color: var(--line-strong); }
      .drill-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
      .drill-top .chip { font-size: 7px; padding: 2px 5px; }
      .drill-top .text-xs { font-size: 7px; max-width: 140px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .xp-small { font-size: 7.5px; color: var(--gold); font-weight: 800; }
      .audio-row { display: flex; align-items: center; gap: 9px; padding: 12px 0; }
      .play { width: 38px; height: 38px; border-radius: 50%; border: 0; background: var(--red); color: #fff; display: grid; place-items: center; cursor: pointer; flex: 0 0 auto; }
      .play:disabled { opacity: .7; }
      .wave-mini { display: flex; align-items: center; gap: 2px; height: 28px; flex: 1; }
      .wave-mini span { width: 2px; background: var(--red); opacity: .4; border-radius: 99px; }
      .speed { border: 1px solid var(--line); background: var(--surface-2); border-radius: 4px; font-size: 7px; color: var(--ink-muted); padding: 3px 5px; cursor: pointer; }
      .drill-prompt { font-size: 9.5px; color: var(--ink-muted); line-height: 1.5; margin: 2px 0 13px; min-height: 28px; }
      .drill-options { display: flex; flex-direction: column; gap: 5px; }
      .drill-option { display: flex; align-items: center; gap: 7px; border: 1px solid var(--line); background: var(--surface-2); border-radius: 7px; padding: 8px 9px; font-size: 9.5px; color: var(--ink-soft); text-align: left; cursor: pointer; }
      .drill-option:hover:not(:disabled) { border-color: var(--red); }
      .drill-option > span { width: 17px; height: 17px; display: grid; place-items: center; border: 1px solid var(--line-strong); border-radius: 3px; font-size: 7px; }
      .drill-option.selected { border-color: var(--red); }
      .drill-option.correct { border-color: var(--green); background: var(--green-soft); color: var(--green); }
      .drill-option.wrong { border-color: var(--red); background: var(--red-soft); color: var(--red); }
      .drill-foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 12px; border-top: 1px solid var(--line); padding-top: 9px; }
      .transcript-toggle { border: 0; background: none; color: var(--ink-muted); font-size: 8px; display: flex; gap: 4px; align-items: center; cursor: pointer; }
      .transcript-toggle:hover { color: var(--red); }
      .result-note { font-size: 8px; font-weight: 800; color: var(--gold); }
      .result-note.correct { color: var(--green); }
      .transcript { margin-top: 9px; background: var(--surface-2); border-radius: 6px; padding: 9px; font-size: 12px; line-height: 1.6; color: var(--ink-soft); }
      .drill-explanation { margin-top: 8px; font-size: 8.5px; line-height: 1.55; color: var(--ink-muted); background: var(--gold-soft); border-radius: 5px; padding: 8px; }
      .drill-explanation p { margin: 0; }
      .drill-explanation strong { color: var(--ink-soft); }
      .shadow-layout { display: grid; grid-template-columns: .85fr 1.15fr; gap: 16px; align-items: start; }
      .shadow-list, .shadow-studio { background: var(--surface); border: 1px solid var(--line); border-radius: 13px; padding: 22px; }
      .shadow-intro { font-size: 9.5px; color: var(--ink-muted); line-height: 1.65; margin: -3px 0 12px; }
      .shadow-line { width: 100%; display: flex; gap: 10px; align-items: center; padding: 10px 0; border: 0; border-bottom: 1px solid var(--line); background: none; text-align: left; cursor: pointer; color: var(--ink); }
      .shadow-line:last-child { border-bottom: 0; }
      .shadow-line.active .shadow-index { color: var(--red); }
      .shadow-line.active p { color: var(--red); }
      .shadow-index { font-family: var(--font-display); font-size: 13px; color: var(--ink-muted); opacity: .6; width: 23px; }
      .shadow-line div { flex: 1; }
      .shadow-line p { margin: 0; font-size: 13px; }
      .shadow-line div span { font-size: 8px; color: var(--ink-muted); }
      .shadow-line .chip { font-size: 6px; padding: 2px 5px; }
      .shadow-studio h2 { font-size: 42px; font-weight: 500; letter-spacing: -.04em; margin: 8px 0 3px; }
      .shadow-pinyin { color: var(--red); font-size: 11px; margin: 0; }
      .shadow-en { color: var(--ink-muted); font-size: 9.5px; margin: 5px 0 17px; }
      .model-actions { display: flex; gap: 7px; flex-wrap: wrap; margin-bottom: 15px; }
      .record-area { display: flex; align-items: center; gap: 11px; padding: 13px; background: var(--surface-2); border-radius: 9px; }
      .record-btn { width: 49px; height: 49px; border-radius: 50%; border: 0; background: var(--red); color: #fff; display: grid; place-items: center; cursor: pointer; box-shadow: 0 0 0 5px var(--red-soft); flex: 0 0 auto; }
      .record-btn.recording { animation: pulse 1.2s infinite; }
      @keyframes pulse { 50% { box-shadow: 0 0 0 11px transparent; } }
      .record-area strong { display: block; font-size: 10px; }
      .record-area span { display: block; font-size: 8px; color: var(--ink-muted); margin-top: 2px; }
      .rec-time { margin-left: auto; font-family: monospace; font-size: 9px; color: var(--red); }
      .playback { width: 100%; height: 32px; margin-top: 10px; }
      .shadow-tips { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin-top: 16px; }
      .shadow-tips div { font-size: 8px; color: var(--ink-muted); line-height: 1.45; }
      .shadow-tips span { display: block; width: 19px; height: 19px; border-radius: 50%; background: var(--red-soft); color: var(--red); display: grid; place-items: center; font-size: 7px; font-weight: 800; margin-bottom: 5px; }
      .method-note { font-size: 7.5px; color: var(--ink-muted); margin: 14px 0 0; }
      @media (max-width: 1100px) { .drill-grid { grid-template-columns: repeat(2, 1fr); } .shadow-layout { grid-template-columns: 1fr; } }
      @media (max-width: 800px) { .listen-hero .wave { display: none; } }
      @media (max-width: 620px) { .drill-grid { grid-template-columns: 1fr; } .shadow-tips { grid-template-columns: 1fr; } .shadow-studio h2 { font-size: 34px; } }
    `,
  ],
})
export class ListeningPage implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly speech = inject(SpeechService);
  private readonly toast = inject(ToastService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly drills = signal<Drill[]>([]);
  readonly loading = signal(true);
  readonly level = signal<number | null>(null);
  readonly tab = signal<'lab' | 'shadow'>('lab');
  readonly playingId = signal<number | null>(null);
  readonly selected = signal<Record<number, string>>({});
  readonly results = signal<Record<number, any>>({});
  readonly showTranscript = signal<Set<number>>(new Set());
  readonly submitting = signal<number | null>(null);
  readonly shadowIndex = signal(0);
  readonly recording = signal(false);
  readonly recordSeconds = signal(0);
  readonly shadowUrl = signal<SafeUrl | null>(null);
  readonly String = String;

  readonly waveBars = [32, 68, 45, 82, 55, 94, 38, 72, 50, 88, 60, 41, 78, 53, 90, 44, 66, 35, 74, 58];
  readonly shadowLines: ShadowLine[] = [
    { zh: '你好，很高兴认识你。', pinyin: 'Nǐ hǎo, hěn gāoxìng rènshi nǐ.', en: 'Hello, nice to meet you.', note: 'greeting' },
    { zh: '我今天下午三点有一个会。', pinyin: 'Wǒ jīntiān xiàwǔ sān diǎn yǒu yí gè huì.', en: 'I have a meeting at three this afternoon.', note: 'time + 有' },
    { zh: '虽然下雨了，但是我们还是去了。', pinyin: 'Suīrán xià yǔ le, dànshì wǒmen háishi qù le.', en: 'Although it rained, we still went.', note: 'concession' },
    { zh: '请把门打开，谢谢。', pinyin: 'Qǐng bǎ mén dǎkāi, xièxie.', en: 'Please open the door, thank you.', note: '把 + result' },
    { zh: '你觉得这个计划怎么样？', pinyin: 'Nǐ juéde zhège jìhuà zěnmeyàng?', en: 'What do you think of this plan?', note: 'opinion' },
    { zh: '这道题看起来简单，其实不容易。', pinyin: 'Zhè dào tí kàn qǐlái jiǎndān, qíshí bù róngyì.', en: 'This question looks simple, but it is actually not easy.', note: 'contrast' },
  ];

  private recorder?: RecordingHandle;
  private recordTimer?: ReturnType<typeof setInterval>;

  readonly filtered = () => this.drills().filter((drill) => this.level() === null || drill.level === this.level());

  ngOnInit(): void {
    void this.load();
  }

  ngOnDestroy(): void {
    this.recorder?.cancel();
    clearInterval(this.recordTimer);
    this.speech.stopSpeaking();
    const url = this.shadowUrl();
    if (url) URL.revokeObjectURL(String((url as any).changingThisBreaksApplicationSecurity ?? url));
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.drills.set(await firstValueFrom(this.api.get<Drill[]>('/listening/drills', { limit: 100 })));
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  setLevel(level: number | null): void {
    this.level.set(level);
  }

  play(drill: Drill, rate: number): void {
    this.playingId.set(drill.exercise_id);
    this.speech.speak(drill.audio_text, rate)
      .catch((error) => this.toast.error(error.message))
      .finally(() => this.playingId.set(null));
  }

  playRandom(): void {
    const pool = this.filtered();
    if (!pool.length) return;
    this.play(pool[Math.floor(Math.random() * pool.length)], 0.8);
  }

  select(drill: Drill, key: string): void {
    if (this.results()[drill.exercise_id]) return;
    this.selected.update((map) => ({ ...map, [drill.exercise_id]: key }));
  }

  toggleTranscript(id: number): void {
    const next = new Set(this.showTranscript());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.showTranscript.set(next);
  }

  async submit(drill: Drill): Promise<void> {
    const selected = this.selected()[drill.exercise_id];
    if (!selected) return;
    this.submitting.set(drill.exercise_id);
    try {
      const result = await firstValueFrom(
        this.api.post<any>(`/exercises/${drill.exercise_id}/submit`, { response: { value: selected }, time_spent_seconds: 8 })
      );
      this.results.update((map) => ({ ...map, [drill.exercise_id]: result }));
      if (result.correct) this.toast.success(`Correct — +${result.xp_earned} XP`);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.submitting.set(null);
    }
  }

  selectShadow(index: number): void {
    this.shadowIndex.set(index);
    this.recording.set(false);
  }

  currentLine(): ShadowLine {
    return this.shadowLines[this.shadowIndex()];
  }

  async playShadow(rate: number, repeat = false): Promise<void> {
    try {
      const count = repeat ? 3 : 1;
      for (let i = 0; i < count; i++) {
        await this.speech.speak(this.currentLine().zh, rate);
      }
    } catch (error: any) {
      this.toast.error(error.message);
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
        const old = this.shadowUrl();
        if (old) URL.revokeObjectURL(String((old as any).changingThisBreaksApplicationSecurity ?? old));
        this.shadowUrl.set(this.sanitizer.bypassSecurityTrustUrl(URL.createObjectURL(blob)));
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
