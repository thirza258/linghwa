import { Component, EventEmitter, inject, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { Exercise } from '../../core/models';
import { SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

interface ExerciseResult {
  correct: boolean;
  score: number;
  explanation: string;
  correct_answer: any;
  xp_earned: number;
}

@Component({
  selector: 'app-exercise-player',
  standalone: true,
  imports: [FormsModule, NgTemplateOutlet, IconComponent],
  template: `
    <div class="exercise">
      <header class="exercise-head">
        <div class="row">
          <span class="exercise-type">{{ typeLabel() }}</span>
          <span class="text-xs muted">Question {{ index + 1 }} of {{ total }}</span>
        </div>
        <span class="xp-chip"><app-icon name="zap" [size]="12" /> +{{ exercise.xp_reward }} XP</span>
      </header>

      <div class="exercise-body">
        @if (exercise.instructions) { <p class="instructions">{{ exercise.instructions }}</p> }
        <h2 class="prompt" [class.hanzi]="hasChinesePrompt()">{{ exercise.prompt }}</h2>

        @switch (exercise.exercise_type) {
          @case ('multiple_choice') {
            <ng-container *ngTemplateOutlet="optionsTpl" />
          }
          @case ('tone_identification') {
            <ng-container *ngTemplateOutlet="optionsTpl" />
          }
          @case ('reading_comprehension') {
            @if (exercise.payload?.passage) { <p class="passage hanzi">{{ exercise.payload.passage }}</p> }
            <ng-container *ngTemplateOutlet="optionsTpl" />
          }
          @case ('listening') {
            <div class="listening-player">
              <button class="listen-button" type="button" (click)="playAudio(exercise.payload?.audio_text)" [disabled]="playing">
                <app-icon [name]="playing ? 'volume' : 'play'" [size]="22" />
              </button>
              <div>
                <strong>{{ playing ? 'Playing…' : 'Play the recording' }}</strong>
                <span>Browser Mandarin voice · demo audio</span>
              </div>
              <button class="btn btn-ghost btn-sm" type="button" (click)="playAudio(exercise.payload?.audio_text)" [disabled]="playing">
                <app-icon name="rotate" [size]="13" /> Replay
              </button>
            </div>
            <ng-container *ngTemplateOutlet="optionsTpl" />
          }
          @case ('fill_blank') {
            @if (exercise.payload?.sentence) { <p class="sentence hanzi">{{ exercise.payload.sentence }}</p> }
            <div class="blank-fields">
              @for (value of blankValues; track $index; let i = $index) {
                <label class="field">
                  <span class="label">Blank {{ i + 1 }}</span>
                  <input class="input" [(ngModel)]="blankValues[i]" [disabled]="!!result" [placeholder]="exercise.payload?.hint || 'Type the missing word'" />
                </label>
              }
            </div>
          }
          @case ('cloze') {
            @if (exercise.payload?.sentence) { <p class="sentence hanzi">{{ exercise.payload.sentence }}</p> }
            <div class="blank-fields">
              @for (value of blankValues; track $index; let i = $index) {
                <label class="field">
                  <span class="label">Blank {{ i + 1 }}</span>
                  <input class="input" [(ngModel)]="blankValues[i]" [disabled]="!!result" [placeholder]="exercise.payload?.hint || 'Type the missing word'" />
                </label>
              }
            </div>
          }
          @case ('word_order') {
            <div class="selected-words" [class.empty]="!selectedWords.length">
              @if (!selectedWords.length) {
                <span class="muted text-sm">Tap the words below in the correct order.</span>
              } @else {
                @for (word of selectedWords; track $index; let i = $index) {
                  <button type="button" class="word-chip selected" (click)="removeWord(i)" [disabled]="!!result">{{ word }}</button>
                }
              }
            </div>
            <div class="word-bank">
              @for (word of remainingWords; track $index; let i = $index) {
                <button type="button" class="word-chip" (click)="addWord(i)" [disabled]="!!result">{{ word }}</button>
              }
            </div>
            @if (!result) {
              <button class="reset-link" type="button" (click)="resetWords()"><app-icon name="rotate" [size]="11" /> Reset order</button>
            }
          }
          @case ('matching') {
            <div class="matching-grid">
              <div class="match-col">
                <span class="label">Hanzi</span>
                @for (left of exercise.payload?.left ?? []; track left) {
                  <button type="button" class="match-item" [class.active]="selectedLeft === left" [class.paired]="pairFor(left)" (click)="chooseLeft(left)" [disabled]="!!result">
                    <span class="hanzi">{{ left }}</span>
                    @if (pairFor(left)) { <span class="pair-note">{{ pairFor(left) }}</span> }
                  </button>
                }
              </div>
              <div class="match-col">
                <span class="label">Pinyin</span>
                @for (right of exercise.payload?.right ?? []; track right) {
                  <button type="button" class="match-item" [class.used]="rightUsed(right)" (click)="chooseRight(right)" [disabled]="!!result || !selectedLeft || rightUsed(right)">
                    {{ right }}
                  </button>
                }
              </div>
            </div>
            <p class="text-xs muted">Select a Hanzi on the left, then its Pinyin on the right.</p>
          }
          @case ('dictation') {
            <div class="listening-player">
              <button class="listen-button" type="button" (click)="playAudio(exercise.payload?.audio_text)" [disabled]="playing">
                <app-icon [name]="playing ? 'volume' : 'play'" [size]="22" />
              </button>
              <div><strong>Listen and write what you hear</strong><span>Punctuation is optional in grading.</span></div>
              <button class="btn btn-ghost btn-sm" type="button" (click)="playAudio(exercise.payload?.audio_text)"><app-icon name="rotate" [size]="13" /> Replay</button>
            </div>
            <textarea class="textarea hanzi" [(ngModel)]="textAnswer" [disabled]="!!result" placeholder="写下你听到的句子…" rows="3"></textarea>
          }
          @case ('translation') {
            <div class="translation-source">
              <span class="label">Source</span>
              <p class="hanzi">{{ exercise.payload?.source || exercise.prompt }}</p>
            </div>
            <textarea class="textarea" [(ngModel)]="textAnswer" [disabled]="!!result" placeholder="Write your translation…" rows="3"></textarea>
          }
          @case ('sentence_correction') {
            <div class="translation-source">
              <span class="label">Sentence</span>
              <p class="hanzi">{{ exercise.payload?.sentence || exercise.prompt }}</p>
            </div>
            <textarea class="textarea hanzi" [(ngModel)]="textAnswer" [disabled]="!!result" placeholder="Write the corrected sentence…" rows="3"></textarea>
          }
          @case ('speaking') {
            <div class="speaking-box">
              <p class="label">Target</p>
              <p class="hanzi target-text">{{ exercise.payload?.target_text || exercise.prompt }}</p>
              <div class="row wrap">
                <button class="btn btn-primary btn-sm" type="button" (click)="recognise()" [disabled]="recognising || !!result">
                  <app-icon name="mic" [size]="14" /> {{ recognising ? 'Listening…' : 'Speak your answer' }}
                </button>
                <button class="btn btn-ghost btn-sm" type="button" (click)="playAudio(exercise.payload?.target_text || exercise.prompt)">
                  <app-icon name="volume" [size]="14" /> Hear a model
                </button>
              </div>
              <label class="field mt-2">
                <span class="label">Transcript</span>
                <textarea class="textarea hanzi" [(ngModel)]="transcript" [disabled]="!!result" placeholder="Your recognised speech appears here; you can edit it." rows="3"></textarea>
              </label>
              <p class="text-xs muted">Speech recognition is provided by your browser and can be unavailable in some environments.</p>
            </div>
          }
          @case ('character_writing') {
            <div class="writing-box">
              <div class="tian-grid">
                <span class="watermark-char hanzi">{{ exercise.payload?.character || '字' }}</span>
              </div>
              <label class="field">
                <span class="label">Type the character after practising it</span>
                <input class="input hanzi" [(ngModel)]="textAnswer" maxlength="4" [disabled]="!!result" placeholder="汉字" />
              </label>
              <p class="text-xs muted">Use the Character Academy for full stroke-order practice and quizzes.</p>
            </div>
          }
          @default {
            <textarea class="textarea" [(ngModel)]="textAnswer" [disabled]="!!result" placeholder="Your answer…" rows="3"></textarea>
          }
        }

        @if (result; as r) {
          <div class="result-box" [class.correct]="r.correct" [class.incorrect]="!r.correct">
            <div class="result-head">
              <span class="result-icon"><app-icon [name]="r.correct ? 'check' : 'x'" [size]="16" /></span>
              <strong>{{ r.correct ? 'Correct' : 'Not quite yet' }}</strong>
              <span class="result-xp">+{{ r.xp_earned }} XP</span>
            </div>
            @if (!r.correct) {
              <p class="answer-line"><span>Answer:</span> <strong class="hanzi">{{ formatAnswer(r.correct_answer) }}</strong></p>
            }
            <p class="explanation">{{ r.explanation }}</p>
          </div>
        }

        <div class="exercise-actions">
          @if (!result) {
            <button class="btn btn-primary" type="button" (click)="submit()" [disabled]="!canSubmit() || submitting">
              @if (submitting) { <span class="spinner"></span> Checking… } @else { Check answer <app-icon name="arrow-right" [size]="14" /> }
            </button>
          } @else {
            <button class="btn btn-primary" type="button" (click)="next.emit()">
              {{ index + 1 >= total ? 'See lesson summary' : 'Next exercise' }} <app-icon name="arrow-right" [size]="14" />
            </button>
          }
          <span class="text-xs muted">{{ result ? (result.correct ? 'Nice work — keep the rhythm.' : 'Read the explanation, then continue.') : 'Answers are graded on the server.' }}</span>
        </div>
      </div>
    </div>

    <ng-template #optionsTpl>
      <div class="options">
        @for (option of exercise.payload?.options ?? []; track option.key) {
          <button
            type="button"
            class="option"
            [class.selected]="selectedOption === option.key"
            [class.correct-option]="!!result && result.correct_answer?.value === option.key"
            [class.wrong-option]="!!result && selectedOption === option.key && result.correct_answer?.value !== option.key"
            (click)="selectOption(option.key)"
            [disabled]="!!result"
          >
            <span class="option-key">{{ option.key }}</span>
            <span class="option-text" [class.hanzi]="containsChinese(option.text)">{{ option.text }}</span>
            @if (result && result.correct_answer?.value === option.key) { <app-icon name="check" [size]="15" /> }
          </button>
        }
      </div>
    </ng-template>
  `,
  styles: [
    `
      .exercise { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; overflow: hidden; }
      .exercise-head { display: flex; justify-content: space-between; align-items: center; padding: 13px 20px; border-bottom: 1px solid var(--line); background: var(--surface-2); }
      .exercise-type { font-size: 8px; letter-spacing: .12em; text-transform: uppercase; font-weight: 800; color: var(--red); }
      .xp-chip { display: flex; align-items: center; gap: 4px; font-size: 8px; color: var(--gold); font-weight: 800; background: var(--gold-soft); padding: 4px 7px; border-radius: 99px; }
      .exercise-body { padding: 25px; }
      .instructions { font-size: 10px; color: var(--ink-muted); margin: 0 0 8px; }
      .prompt { font-size: clamp(19px, 2.3vw, 25px); font-weight: 500; line-height: 1.45; margin: 0 0 21px; letter-spacing: -.015em; }
      .options { display: flex; flex-direction: column; gap: 8px; }
      .option { display: flex; align-items: center; gap: 11px; padding: 12px 14px; border: 1px solid var(--line-strong); border-radius: 9px; background: var(--surface); cursor: pointer; text-align: left; transition: border-color .15s, background .15s; }
      .option:hover:not(:disabled) { border-color: var(--red); background: var(--red-soft); }
      .option.selected { border-color: var(--red); background: var(--red-soft); }
      .option.correct-option { border-color: var(--green); background: var(--green-soft); }
      .option.wrong-option { border-color: var(--red); background: var(--red-soft); }
      .option-key { width: 25px; height: 25px; flex: 0 0 auto; border: 1px solid var(--line-strong); border-radius: 5px; display: grid; place-items: center; font-size: 9px; font-weight: 800; color: var(--ink-muted); background: var(--surface); }
      .option.selected .option-key { background: var(--red); color: #fff; border-color: var(--red); }
      .option.correct-option .option-key { background: var(--green); color: #fff; border-color: var(--green); }
      .option-text { flex: 1; font-size: 12.5px; color: var(--ink-soft); }
      .option app-icon { color: var(--green); }
      .listening-player { display: flex; align-items: center; gap: 13px; padding: 14px; background: var(--surface-2); border-radius: 10px; margin-bottom: 17px; flex-wrap: wrap; }
      .listen-button { width: 45px; height: 45px; border-radius: 50%; border: 0; background: var(--red); color: #fff; display: grid; place-items: center; cursor: pointer; flex: 0 0 auto; }
      .listen-button:disabled { opacity: .6; }
      .listening-player strong { display: block; font-size: 10.5px; }
      .listening-player div span { display: block; font-size: 8px; color: var(--ink-muted); margin-top: 2px; }
      .listening-player .btn { margin-left: auto; }
      .sentence, .passage { font-size: 17px; line-height: 1.7; background: var(--surface-2); padding: 15px; border-radius: 9px; margin: 0 0 16px; }
      .passage { font-size: 14px; line-height: 1.8; }
      .blank-fields { display: flex; gap: 12px; flex-wrap: wrap; }
      .blank-fields .field { min-width: 170px; flex: 1; }
      .selected-words { min-height: 55px; padding: 11px; border: 1px dashed var(--line-strong); border-radius: 9px; display: flex; align-items: center; gap: 7px; flex-wrap: wrap; margin-bottom: 15px; background: var(--surface-2); }
      .selected-words.empty { justify-content: center; }
      .word-bank { display: flex; gap: 7px; flex-wrap: wrap; }
      .word-chip { border: 1px solid var(--line-strong); background: var(--surface); border-radius: 7px; padding: 8px 13px; font-family: var(--font-hanzi); font-size: 15px; cursor: pointer; transition: background .14s, border-color .14s; }
      .word-chip:hover:not(:disabled) { border-color: var(--red); }
      .word-chip.selected { background: var(--red-soft); border-color: var(--red); color: var(--red); }
      .reset-link { border: 0; background: none; color: var(--ink-muted); font-size: 9px; margin-top: 12px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; }
      .matching-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }
      .match-col { display: flex; flex-direction: column; gap: 7px; }
      .match-item { display: flex; align-items: center; justify-content: space-between; border: 1px solid var(--line-strong); background: var(--surface); border-radius: 8px; padding: 11px 13px; font-size: 12px; cursor: pointer; text-align: left; }
      .match-item:hover:not(:disabled) { border-color: var(--red); }
      .match-item.active { border-color: var(--red); background: var(--red-soft); color: var(--red); }
      .match-item.paired { border-color: var(--green); background: var(--green-soft); }
      .match-item.used { opacity: .45; }
      .pair-note { font-size: 9px; color: var(--green); font-weight: 600; }
      .translation-source { padding: 13px; background: var(--surface-2); border-radius: 8px; margin-bottom: 13px; }
      .translation-source p { margin: 5px 0 0; font-size: 16px; line-height: 1.65; }
      .speaking-box, .writing-box { display: flex; flex-direction: column; gap: 10px; }
      .speaking-box > .label, .speaking-box > .text-label { margin: 0; }
      .target-text { font-size: 18px; line-height: 1.7; background: var(--surface-2); padding: 13px; border-radius: 8px; margin: 0; }
      .tian-grid { width: 170px; height: 170px; border: 2px solid var(--red); border-radius: 4px; margin: 0 auto 12px; display: grid; place-items: center; position: relative; background: var(--surface); }
      .tian-grid::before, .tian-grid::after { content: ''; position: absolute; background: var(--red); opacity: .25; }
      .tian-grid::before { width: 1px; top: 0; bottom: 0; left: 50%; }
      .tian-grid::after { height: 1px; left: 0; right: 0; top: 50%; }
      .watermark-char { font-size: 95px; color: var(--ink); opacity: .08; }
      .result-box { margin-top: 20px; border-radius: 9px; padding: 14px; border: 1px solid; }
      .result-box.correct { background: var(--green-soft); border-color: color-mix(in srgb, var(--green) 35%, transparent); }
      .result-box.incorrect { background: var(--gold-soft); border-color: color-mix(in srgb, var(--gold) 35%, transparent); }
      .result-head { display: flex; align-items: center; gap: 8px; font-size: 11px; }
      .result-icon { width: 25px; height: 25px; border-radius: 50%; display: grid; place-items: center; background: var(--surface); color: var(--green); }
      .result-box.incorrect .result-icon { color: var(--gold); }
      .result-xp { margin-left: auto; font-size: 9px; color: var(--gold); font-weight: 800; }
      .answer-line { margin: 10px 0 0; font-size: 10.5px; color: var(--ink-soft); }
      .answer-line span { color: var(--ink-muted); }
      .explanation { margin: 7px 0 0; font-size: 10px; line-height: 1.65; color: var(--ink-soft); }
      .exercise-actions { display: flex; align-items: center; gap: 14px; margin-top: 22px; flex-wrap: wrap; }
      @media (max-width: 600px) {
        .exercise-body { padding: 18px; }
        .matching-grid { grid-template-columns: 1fr; }
        .listening-player .btn { margin-left: 0; }
        .blank-fields { flex-direction: column; }
      }
    `,
  ],
})
export class ExercisePlayerComponent implements OnChanges {
  private readonly api = inject(ApiService);
  private readonly speech = inject(SpeechService);
  private readonly toast = inject(ToastService);

  @Input({ required: true }) exercise!: Exercise;
  @Input() index = 0;
  @Input() total = 1;
  @Output() solved = new EventEmitter<ExerciseResult>();
  @Output() next = new EventEmitter<void>();

  selectedOption = '';
  textAnswer = '';
  transcript = '';
  blankValues: string[] = [''];
  selectedWords: string[] = [];
  remainingWords: string[] = [];
  selectedLeft = '';
  pairs: Record<string, string> = {};
  usedRights = new Set<string>();
  result: ExerciseResult | null = null;
  submitting = false;
  playing = false;
  recognising = false;

  ngOnChanges(changes: SimpleChanges): void {
    this.resetState();
  }

  private resetState(): void {
    this.result = null;
    this.selectedOption = '';
    this.textAnswer = '';
    this.transcript = '';
    this.selectedWords = [];
    this.remainingWords = [...(this.exercise.payload?.tokens ?? [])];
    this.selectedLeft = '';
    this.pairs = {};
    this.usedRights = new Set();
    const sentence = this.exercise.payload?.sentence || this.exercise.payload?.text || '';
    const blanks = Math.max(1, (sentence.match(/_{2,}|＿+/g) || []).length);
    this.blankValues = Array(blanks).fill('');
    this.submitting = false;
    this.playing = false;
    this.recognising = false;
  }

  typeLabel(): string {
    const labels: Record<string, string> = {
      multiple_choice: 'Multiple choice', fill_blank: 'Fill in the blank', word_order: 'Word order',
      matching: 'Matching', listening: 'Listening', dictation: 'Dictation', translation: 'Translation',
      tone_identification: 'Tone identification', character_writing: 'Character writing',
      sentence_correction: 'Sentence correction', reading_comprehension: 'Reading comprehension',
      speaking: 'Speaking', cloze: 'Cloze test',
    };
    return labels[this.exercise.exercise_type] ?? 'Practice';
  }

  hasChinesePrompt(): boolean {
    return /[一-鿿]/.test(this.exercise.prompt);
  }

  containsChinese(value: string): boolean {
    return /[一-鿿]/.test(value || '');
  }

  selectOption(key: string): void {
    if (this.result) return;
    this.selectedOption = key;
  }

  addWord(index: number): void {
    if (this.result) return;
    const [word] = this.remainingWords.splice(index, 1);
    this.selectedWords.push(word);
  }

  removeWord(index: number): void {
    if (this.result) return;
    const [word] = this.selectedWords.splice(index, 1);
    this.remainingWords.push(word);
  }

  resetWords(): void {
    this.remainingWords = [...(this.exercise.payload?.tokens ?? [])];
    this.selectedWords = [];
  }

  chooseLeft(left: string): void {
    if (this.result) return;
    this.selectedLeft = left;
  }

  chooseRight(right: string): void {
    if (this.result || !this.selectedLeft || this.usedRights.has(right)) return;
    const previous = this.pairs[this.selectedLeft];
    if (previous) this.usedRights.delete(previous);
    this.pairs = { ...this.pairs, [this.selectedLeft]: right };
    this.usedRights = new Set([...this.usedRights, right]);
    this.selectedLeft = '';
  }

  pairFor(left: string): string | undefined {
    return this.pairs[left];
  }

  rightUsed(right: string): boolean {
    return this.usedRights.has(right);
  }

  canSubmit(): boolean {
    switch (this.exercise.exercise_type) {
      case 'multiple_choice':
      case 'tone_identification':
      case 'reading_comprehension':
      case 'listening':
        return !!this.selectedOption;
      case 'fill_blank':
      case 'cloze':
        return this.blankValues.some((value) => value.trim().length > 0);
      case 'word_order':
        return this.selectedWords.length > 0;
      case 'matching':
        return Object.keys(this.pairs).length > 0;
      case 'speaking':
        return !!this.transcript.trim();
      case 'character_writing':
        return !!this.textAnswer.trim();
      default:
        return !!this.textAnswer.trim();
    }
  }

  private buildResponse(): Record<string, unknown> {
    switch (this.exercise.exercise_type) {
      case 'multiple_choice':
      case 'tone_identification':
      case 'reading_comprehension':
      case 'listening':
        return { value: this.selectedOption };
      case 'fill_blank':
      case 'cloze':
        return { values: this.blankValues };
      case 'word_order':
        return { order: this.selectedWords };
      case 'matching':
        return { pairs: this.pairs };
      case 'speaking':
        return { transcript: this.transcript };
      case 'character_writing':
        return { character: this.textAnswer, completed: true };
      default:
        return { text: this.textAnswer };
    }
  }

  async submit(): Promise<void> {
    if (!this.canSubmit()) return;
    this.submitting = true;
    try {
      this.result = await firstValueFrom(
        this.api.post<ExerciseResult>(`/exercises/${this.exercise.id}/submit`, {
          response: this.buildResponse(),
          time_spent_seconds: 20,
        })
      );
      this.solved.emit(this.result);
      if (this.result.correct) this.toast.success(`Correct — +${this.result.xp_earned} XP`);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.submitting = false;
    }
  }

  playAudio(text?: string): void {
    if (!text) return;
    this.playing = true;
    this.speech.speak(text).catch((error) => this.toast.error(error.message)).finally(() => {
      this.playing = false;
    });
  }

  recognise(): void {
    this.recognising = true;
    this.speech.recognizeOnce().subscribe({
      next: (transcript) => {
        this.transcript = transcript;
      },
      error: (error) => {
        this.toast.error(error.message);
        this.recognising = false;
      },
      complete: () => {
        this.recognising = false;
      },
    });
  }

  formatAnswer(answer: any): string {
    if (!answer) return '—';
    if (answer.values) return Array.isArray(answer.values) ? answer.values.join(', ') : String(answer.values);
    if (answer.order) return (answer.order as string[]).join('');
    if (answer.pairs) return Object.entries(answer.pairs).map(([key, value]) => `${key} → ${value}`).join(' · ');
    if (answer.accepted) return (answer.accepted as string[]).join(' / ');
    if (answer.value !== undefined && this.exercise.payload?.options?.length) {
      const option = this.exercise.payload.options.find((item: any) => item.key === String(answer.value));
      if (option) return `${option.key}. ${option.text}`;
    }
    return answer.text ?? answer.value ?? answer.character ?? JSON.stringify(answer);
  }
}