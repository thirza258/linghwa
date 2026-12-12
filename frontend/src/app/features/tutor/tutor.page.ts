import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ChatMessage, Conversation } from '../../core/models';
import { MarkdownPipe } from '../../core/pipes';
import { SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-tutor',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent, MarkdownPipe],
  template: `
    <div class="tutor-page">
      <aside class="conversation-rail">
        <div class="rail-top">
          <div class="tutor-brand"><span class="orb"><app-icon name="sparkles" [size]="15" /></span><div><strong>Mandarin tutor</strong><span>{{ status()?.provider || 'checking…' }}</span></div></div>
          <button class="new-btn" type="button" (click)="newConversation()" title="New conversation"><app-icon name="plus" [size]="15" /></button>
        </div>
        <div class="rail-label"><span>Conversations</span><span>{{ conversations().length }}</span></div>
        <div class="conversation-list">
          @if (!conversations().length) {
            <p class="empty-conversations">{{ auth.isAuthenticated() ? 'Your practice conversations will appear here.' : 'Guest conversation — sign in to save your history.' }}</p>
          }
          @for (conversation of conversations(); track conversation.id) {
            <button class="conversation-item" type="button" [class.active]="activeId() === conversation.id" (click)="openConversation(conversation.id)">
              <div class="conversation-main"><strong>{{ conversation.title }}</strong><span>{{ conversation.preview }}</span><small>HSK {{ conversation.level }} · {{ conversation.mode }}</small></div>
              <span class="delete-btn" (click)="deleteConversation(conversation, $event)" title="Delete conversation"><app-icon name="trash" [size]="11" /></span>
            </button>
          }
        </div>
        <div class="rail-foot">
          <div class="privacy-note"><app-icon name="shield" [size]="12" /><span>Conversations are stored on this platform. Do not share sensitive personal information.</span></div>
        </div>
      </aside>

      <section class="chat-panel">
        <header class="chat-head">
          <div>
            <p class="eyebrow">AI Mandarin tutor</p>
            <h1>{{ activeTitle() }}</h1>
          </div>
          <div class="chat-controls">
            <label class="control"><span>Level</span><select [ngModel]="level()" (ngModelChange)="level.set(+$event)">@for (n of [0,1,2,3,4,5,6,7,8,9]; track n) { <option [ngValue]="n">HSK {{ n }}</option> }</select></label>
            <label class="control"><span>Mode</span><select [ngModel]="mode()" (ngModelChange)="mode.set($event)"><option value="conversation">Conversation</option><option value="grammar">Grammar explainer</option><option value="writing">Writing coach</option><option value="speaking">Speaking partner</option></select></label>
            <a class="icon-btn" routerLink="/settings" title="Tutor settings"><app-icon name="settings" [size]="15" /></a>
          </div>
        </header>

        <div class="chat-scroll">
          @if (loadingConversation()) {
            <div class="loading-chat"><span class="spinner"></span><p>Opening conversation…</p></div>
          } @else if (!messages().length) {
            <div class="welcome">
              <span class="welcome-orb"><app-icon name="sparkles" [size]="25" /></span>
              <p class="eyebrow">Level-aware · curriculum-linked</p>
              <h2>What would you like to<br /><span class="serif red">understand today?</span></h2>
              <p>Ask in Chinese, English, or Indonesian. The tutor adapts explanations, examples, and correction detail to your HSK level.</p>
              <div class="suggestion-grid">
                @for (suggestion of suggestions(); track suggestion.title) {
                  <button type="button" (click)="useSuggestion(suggestion.prompt)">
                    <span class="suggestion-icon"><app-icon [name]="suggestion.icon" [size]="16" /></span>
                    <strong>{{ suggestion.title }}</strong>
                    <p>{{ suggestion.description }}</p>
                  </button>
                }
              </div>
              <div class="welcome-note"><app-icon name="alert" [size]="12" /> {{ status()?.disclaimer }}</div>
              @if (!auth.isAuthenticated()) {
                <div class="guest-tutor-note"><app-icon name="compass" [size]="12" /> Guest mode is active. You can chat freely; <a routerLink="/login">sign in</a> to keep conversation history.</div>
              }
            </div>
          } @else {
            <div class="message-list">
              @for (message of messages(); track $index) {
                <div class="message" [class.user]="message.role === 'user'">
                  <span class="message-avatar" [class.user-avatar]="message.role === 'user'">{{ message.role === 'assistant' ? '文' : '你' }}</span>
                  <div class="message-body">
                    <div class="message-meta"><span>{{ message.role === 'assistant' ? 'Mandarin tutor' : 'You' }}</span>@if (message.role === 'assistant') { <span class="mode-chip">{{ mode() }}</span> }</div>
                    <div class="message-bubble" [innerHTML]="message.content | markdown"></div>
                    @if (message.feedback && hasFeedback(message.feedback)) {
                      <div class="feedback">
                        <div class="feedback-title"><app-icon name="sparkles" [size]="12" /> Coach's notes</div>
                        @if (message.feedback.grammar) { <p><strong>Grammar</strong>{{ message.feedback.grammar }}</p> }
                        @if (message.feedback.vocabulary) { <p><strong>Vocabulary</strong>{{ message.feedback.vocabulary }}</p> }
                        @if (message.feedback.tones) { <p><strong>Tones</strong>{{ message.feedback.tones }}</p> }
                        @if (message.feedback.next_step) { <p><strong>Next step</strong>{{ message.feedback.next_step }}</p> }
                        @for (correction of message.feedback.corrections ?? []; track correction.original) {
                          <div class="correction"><span class="hanzi">{{ correction.original }}</span><app-icon name="arrow-right" [size]="10" /><span class="hanzi improved">{{ correction.improved }}</span><small>{{ correction.reason }}</small></div>
                        }
                      </div>
                    }
                    @if (message.role === 'assistant') {
                      <div class="message-tools"><button type="button" (click)="speak(message.content)"><app-icon name="volume" [size]="11" /> Read aloud</button><span>{{ message.provider || '' }}</span></div>
                    }
                  </div>
                </div>
              }
              @if (sending()) {
                <div class="message"><span class="message-avatar">文</span><div class="typing-bubble"><span></span><span></span><span></span></div></div>
              }
            </div>
          }
        </div>

        <div class="composer">
          <div class="composer-top">
            <span class="context"><app-icon name="graduation" [size]="12" /> HSK {{ level() }} context</span>
            <span class="context">{{ modeLabel() }}</span>
          </div>
          <div class="composer-row">
            <textarea
              [(ngModel)]="draft"
              (keydown.control.enter)="send()"
              rows="2"
              placeholder="Ask a question, write a sentence, or start a conversation…"
            ></textarea>
            <button class="send" type="button" (click)="send()" [disabled]="!draft.trim() || sending()" aria-label="Send message"><app-icon name="arrow-right" [size]="18" /></button>
          </div>
          <div class="composer-foot"><span>Ctrl + Enter to send</span><span>{{ status()?.model ? 'Model: ' + status().model : 'Built-in demo coach' }}</span></div>
        </div>
      </section>

      <aside class="context-rail">
        <div class="context-card">
          <p class="eyebrow">Your context</p>
          <div class="context-row"><span>Level</span><strong>HSK {{ level() }}</strong></div>
          <div class="context-row"><span>Goal</span><strong>HSK {{ auth.user()?.profile?.target_level ?? '—' }}</strong></div>
          <div class="context-row"><span>Mode</span><strong>{{ modeLabel() }}</strong></div>
          <p class="context-note">The tutor is instructed to keep Chinese comprehensible at this level and distinguish errors from stylistic choices.</p>
        </div>
        <div class="context-card">
          <p class="eyebrow">How to use the tutor</p>
          <div class="tip"><span>1</span><p><strong>Write first.</strong> Attempt the sentence before asking for a translation.</p></div>
          <div class="tip"><span>2</span><p><strong>Ask why.</strong> Request the rule and an example, not only the correction.</p></div>
          <div class="tip"><span>3</span><p><strong>Redo the turn.</strong> Use the feedback once in a fresh sentence.</p></div>
        </div>
        <div class="context-card warm">
          <p class="eyebrow">Reliability</p>
          <p class="context-note">AI feedback is supplementary. Exam rubrics, reviewed course content, and teacher judgement remain authoritative.</p>
          @if (status()?.provider === 'local-coach') {
            <div class="local-status"><app-icon name="alert" [size]="12" /><span>Local coach active — configure a model for full feedback.</span></div>
          }
        </div>
      </aside>
    </div>
  `,
  styles: [
    `
      .tutor-page { display: grid; grid-template-columns: 240px minmax(0, 1fr) 225px; gap: 0; height: calc(100vh - var(--header) - 60px); min-height: 580px; border: 1px solid var(--line); border-radius: 14px; overflow: hidden; background: var(--surface); }
      .conversation-rail { border-right: 1px solid var(--line); display: flex; flex-direction: column; background: var(--surface-2); }
      .rail-top { padding: 14px 13px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid var(--line); }
      .tutor-brand { display: flex; align-items: center; gap: 8px; }
      .orb { width: 32px; height: 32px; border-radius: 50%; background: var(--ink); color: var(--paper); display: grid; place-items: center; }
      .tutor-brand strong { display: block; font-size: 9.5px; }
      .tutor-brand span { display: block; font-size: 7px; color: var(--ink-muted); margin-top: 1px; }
      .new-btn { width: 27px; height: 27px; border: 1px solid var(--line-strong); border-radius: 6px; background: var(--surface); color: var(--ink-soft); display: grid; place-items: center; cursor: pointer; }
      .rail-label { display: flex; justify-content: space-between; padding: 12px 13px 6px; font-size: 7px; text-transform: uppercase; letter-spacing: .1em; color: var(--ink-muted); font-weight: 800; }
      .conversation-list { flex: 1; overflow-y: auto; padding: 0 7px; }
      .conversation-item { width: 100%; display: flex; align-items: flex-start; gap: 4px; border: 0; background: none; border-radius: 7px; padding: 8px; text-align: left; cursor: pointer; color: var(--ink); margin-bottom: 2px; position: relative; }
      .conversation-item:hover { background: var(--surface); }
      .conversation-item.active { background: var(--surface); box-shadow: inset 2px 0 0 var(--red); }
      .conversation-main { flex: 1; min-width: 0; }
      .conversation-main strong { display: block; font-size: 8.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .conversation-main span { display: block; font-size: 7px; color: var(--ink-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
      .conversation-main small { display: block; font-size: 6.5px; color: var(--ink-muted); margin-top: 2px; text-transform: capitalize; }
      .delete-btn { opacity: 0; color: var(--ink-muted); width: 18px; height: 18px; display: grid; place-items: center; border-radius: 4px; flex: 0 0 auto; }
      .conversation-item:hover .delete-btn { opacity: 1; }
      .delete-btn:hover { color: var(--red); background: var(--red-soft); }
      .empty-conversations { font-size: 8px; color: var(--ink-muted); padding: 10px; line-height: 1.5; }
      .rail-foot { padding: 10px 12px; border-top: 1px solid var(--line); }
      .privacy-note { display: flex; gap: 5px; font-size: 6.5px; line-height: 1.5; color: var(--ink-muted); }
      .chat-panel { display: flex; flex-direction: column; min-width: 0; }
      .chat-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 15px; padding: 13px 18px; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
      .chat-head .eyebrow { margin-bottom: 3px; }
      .chat-head h1 { margin: 0; font-size: 20px; font-weight: 500; letter-spacing: -.02em; }
      .chat-controls { display: flex; gap: 6px; align-items: center; }
      .control { display: flex; align-items: center; gap: 4px; font-size: 7px; color: var(--ink-muted); }
      .control select { border: 1px solid var(--line); background: var(--surface-2); border-radius: 4px; font-size: 7.5px; padding: 4px 4px; color: var(--ink-soft); }
      .chat-scroll { flex: 1; overflow-y: auto; background: var(--surface-2); }
      .loading-chat { display: flex; flex-direction: column; align-items: center; gap: 9px; padding: 70px 20px; font-size: 9px; color: var(--ink-muted); }
      .welcome { max-width: 640px; margin: 0 auto; text-align: center; padding: 38px 25px; display: flex; flex-direction: column; align-items: center; }
      .welcome-orb { width: 52px; height: 52px; border-radius: 50%; background: var(--ink); color: var(--paper); display: grid; place-items: center; margin-bottom: 14px; box-shadow: 0 0 0 7px var(--surface); }
      .welcome h2 { font-size: clamp(28px, 3.5vw, 39px); font-weight: 500; letter-spacing: -.04em; margin: 5px 0 9px; }
      .welcome h2 .serif { font-style: italic; }
      .welcome > p:not(.eyebrow) { font-size: 10px; color: var(--ink-muted); line-height: 1.65; max-width: 430px; margin: 0 0 22px; }
      .suggestion-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; width: 100%; text-align: left; }
      .suggestion-grid button { border: 1px solid var(--line); background: var(--surface); border-radius: 8px; padding: 11px; cursor: pointer; color: var(--ink); text-align: left; }
      .suggestion-grid button:hover { border-color: var(--red); }
      .suggestion-icon { display: grid; place-items: center; width: 27px; height: 27px; background: var(--red-soft); color: var(--red); border-radius: 6px; margin-bottom: 7px; }
      .suggestion-grid strong { display: block; font-size: 8.5px; }
      .suggestion-grid p { margin: 2px 0 0; font-size: 7.5px; color: var(--ink-muted); line-height: 1.45; }
      .welcome-note { display: flex; gap: 5px; align-items: flex-start; margin-top: 18px; font-size: 7px; color: var(--ink-muted); line-height: 1.5; max-width: 460px; text-align: left; }
      .guest-tutor-note { display: flex; gap: 4px; align-items: center; margin-top: 8px; padding: 7px 9px; border-radius: 6px; background: var(--gold-soft); color: var(--gold); font-size: 7.5px; }
      .guest-tutor-note a { color: var(--red); font-weight: 700; }
      .message-list { padding: 18px; display: flex; flex-direction: column; gap: 17px; }
      .message { display: flex; gap: 9px; align-items: flex-start; max-width: 90%; }
      .message.user { flex-direction: row-reverse; align-self: flex-end; }
      .message-avatar { width: 27px; height: 27px; border-radius: 50%; display: grid; place-items: center; background: var(--ink); color: var(--paper); font-family: var(--font-hanzi); font-size: 11px; flex: 0 0 auto; }
      .message-avatar.user-avatar { background: var(--red); }
      .message-body { min-width: 0; }
      .message.user .message-body { display: flex; flex-direction: column; align-items: flex-end; }
      .message-meta { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; font-size: 7px; text-transform: uppercase; letter-spacing: .08em; color: var(--ink-muted); font-weight: 800; }
      .mode-chip { font-size: 6px; text-transform: none; letter-spacing: 0; background: var(--surface); border: 1px solid var(--line); padding: 1px 4px; border-radius: 3px; font-weight: 600; }
      .message-bubble { background: var(--surface); border: 1px solid var(--line); border-radius: 3px 12px 12px 12px; padding: 11px 13px; font-size: 11px; line-height: 1.7; color: var(--ink-soft); }
      .message.user .message-bubble { background: var(--red); color: #fff8f0; border-color: var(--red); border-radius: 12px 3px 12px 12px; }
      .feedback { background: var(--gold-soft); border-radius: 7px; padding: 10px 11px; margin-top: 6px; font-size: 8px; line-height: 1.55; }
      .feedback-title { display: flex; gap: 4px; align-items: center; color: var(--gold); font-size: 7px; font-weight: 800; text-transform: uppercase; letter-spacing: .07em; margin-bottom: 5px; }
      .feedback p { margin: 0 0 3px; color: var(--ink-soft); }
      .feedback p:last-child { margin: 0; }
      .feedback strong { color: var(--ink); margin-right: 4px; font-size: 7px; }
      .correction { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; border-top: 1px solid var(--line); padding-top: 5px; margin-top: 5px; }
      .correction .improved { color: var(--green); }
      .correction small { flex-basis: 100%; font-size: 7px; color: var(--ink-muted); }
      .message-tools { display: flex; gap: 9px; align-items: center; padding-top: 4px; }
      .message-tools button { border: 0; background: none; color: var(--ink-muted); font-size: 7px; display: flex; align-items: center; gap: 3px; cursor: pointer; padding: 0; }
      .message-tools button:hover { color: var(--red); }
      .message-tools span { font-size: 6.5px; color: var(--ink-muted); opacity: .6; }
      .typing-bubble { display: flex; gap: 4px; padding: 12px; background: var(--surface); border: 1px solid var(--line); border-radius: 10px; }
      .typing-bubble span { width: 4px; height: 4px; border-radius: 50%; background: var(--ink-muted); animation: typing 1.1s infinite alternate; }
      .typing-bubble span:nth-child(2) { animation-delay: .2s; }
      .typing-bubble span:nth-child(3) { animation-delay: .4s; }
      @keyframes typing { to { opacity: .2; transform: translateY(-2px); } }
      .composer { border-top: 1px solid var(--line); padding: 10px 15px; background: var(--surface); }
      .composer-top { display: flex; justify-content: space-between; font-size: 7px; color: var(--ink-muted); margin-bottom: 5px; }
      .context { display: flex; align-items: center; gap: 3px; }
      .composer-row { display: flex; align-items: flex-end; gap: 7px; }
      .composer-row textarea { flex: 1; border: 1px solid var(--line-strong); background: var(--surface-2); border-radius: 7px; padding: 8px 10px; resize: none; outline: 0; font-size: 11px; line-height: 1.5; }
      .composer-row textarea:focus { border-color: var(--red); box-shadow: 0 0 0 2px var(--red-soft); }
      .send { width: 34px; height: 34px; border-radius: 7px; border: 0; background: var(--red); color: #fff; display: grid; place-items: center; cursor: pointer; flex: 0 0 auto; }
      .send:disabled { opacity: .4; }
      .composer-foot { display: flex; justify-content: space-between; font-size: 6.5px; color: var(--ink-muted); margin-top: 4px; }
      .context-rail { border-left: 1px solid var(--line); padding: 12px; display: flex; flex-direction: column; gap: 9px; background: var(--surface-2); overflow-y: auto; }
      .context-card { background: var(--surface); border: 1px solid var(--line); border-radius: 8px; padding: 12px; }
      .context-row { display: flex; justify-content: space-between; padding: 5px 0; border-bottom: 1px solid var(--line); font-size: 7.5px; color: var(--ink-muted); }
      .context-row:last-of-type { border-bottom: 0; }
      .context-row strong { color: var(--ink); font-size: 8px; }
      .context-note { margin: 5px 0 0; font-size: 7.5px; line-height: 1.55; color: var(--ink-muted); }
      .tip { display: flex; gap: 6px; padding: 5px 0; }
      .tip span { width: 16px; height: 16px; border-radius: 50%; background: var(--red-soft); color: var(--red); display: grid; place-items: center; font-size: 6px; font-weight: 800; flex: 0 0 auto; }
      .tip p { margin: 0; font-size: 7.5px; line-height: 1.5; color: var(--ink-muted); }
      .tip strong { color: var(--ink); }
      .context-card.warm { background: linear-gradient(145deg, var(--red-soft), var(--surface)); }
      .local-status { display: flex; gap: 4px; align-items: flex-start; margin-top: 7px; font-size: 7px; color: var(--gold); line-height: 1.5; }
      @media (max-width: 1150px) { .tutor-page { grid-template-columns: 210px minmax(0, 1fr); } .context-rail { display: none; } }
      @media (max-width: 850px) {
        .tutor-page { grid-template-columns: 1fr; height: auto; min-height: 600px; }
        .conversation-rail { display: none; }
        .chat-panel { min-height: calc(100vh - 170px); }
        .chat-scroll { min-height: 350px; }
        .welcome { padding: 22px 14px; }
        .suggestion-grid { grid-template-columns: 1fr; }
        .message { max-width: 100%; }
      }
    `,
  ],
})
export class TutorPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly speech = inject(SpeechService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly conversations = signal<Conversation[]>([]);
  readonly activeId = signal<number | null>(null);
  readonly messages = signal<ChatMessage[]>([]);
  readonly level = signal(this.auth.user()?.profile?.current_level ?? 1);
  readonly mode = signal('conversation');
  readonly status = signal<any | null>(null);
  readonly sending = signal(false);
  readonly loadingConversation = signal(false);
  draft = '';

  readonly suggestions = () => {
    if (this.mode() === 'grammar') {
      return [
        { title: 'Explain 了 vs 过', description: 'Completion and experience in plain language.', prompt: '请解释“了”和“过”的区别，并给我两个例子。', icon: 'type' },
        { title: 'Fix my sentence', description: 'Get the rule behind the correction.', prompt: '请检查这句话，并告诉我为什么：“我昨天去中国过。”', icon: 'edit' },
        { title: '把 construction', description: 'When word order must change.', prompt: '请用 HSK 3 水平的例句解释“把”字句。', icon: 'layers' },
        { title: 'Formal vs spoken', description: 'Same idea, two registers.', prompt: '“因此”和“所以”在书面语中有什么不同？', icon: 'book' },
      ];
    }
    if (this.mode() === 'writing') {
      return [
        { title: 'Improve my paragraph', description: 'Naturalness, coherence, and formality.', prompt: '请修改这段话，让它更自然：“我觉得学习中文很好，因为中国很大。”', icon: 'pen' },
        { title: 'HSK 4 essay structure', description: 'Plan before composing.', prompt: '请给我一个 HSK 4 汉语写作考试的文章结构。', icon: 'clipboard' },
        { title: 'Connector upgrade', description: 'Replace simple connectors with level-appropriate ones.', prompt: '请把“因为……所以……”升级成更高级的连接方式，并说明使用场景。', icon: 'sparkles' },
        { title: 'Check register', description: 'Make a message appropriate for work.', prompt: '请把我的这句话改成正式邮件用语：“老师，我明天不能上课，对不起。”', icon: 'mail' },
      ];
    }
    if (this.mode() === 'speaking') {
      return [
        { title: 'Order at a restaurant', description: 'A short spoken role-play.', prompt: '我们练习在饭店点菜。你先开始。', icon: 'message' },
        { title: 'Describe my weekend', description: 'Practise time and completion 了.', prompt: '我想练习说周末做了什么。请提问。', icon: 'calendar' },
        { title: 'Job interview', description: 'Professional spoken Chinese.', prompt: '请模拟一次中文工作面试，先问我一个问题。', icon: 'briefcase' },
        { title: 'Tone help', description: 'Fix a specific pronunciation issue.', prompt: '我总是分不清“四”和“十”的声调，请帮我练习。', icon: 'volume' },
      ];
    }
    return [
      { title: 'Why are you learning?', description: 'A warm first conversation.', prompt: '你好！我想练习中文对话。', icon: 'message' },
      { title: 'Weekend plans', description: 'Future plans and reasons.', prompt: '我周末想去公园跑步，因为天气很好。你呢？', icon: 'calendar' },
      { title: 'Ask about a word', description: 'Meaning, usage, and examples.', prompt: '“顺便”这个词怎么用？请给我三个例句。', icon: 'search' },
      { title: 'Correct my sentence', description: 'Honest, level-aware feedback.', prompt: '请检查这句话是否自然：“我学习中文，因为我想去中国工作。”', icon: 'check' },
    ];
  };

  ngOnInit(): void {
    void this.loadStatus();
    void this.loadConversations();
  }

  async loadStatus(): Promise<void> {
    try {
      this.status.set(await firstValueFrom(this.api.get<any>('/ai/status')));
    } catch {
      this.status.set(null);
    }
  }

  async loadConversations(): Promise<void> {
    if (!this.auth.isAuthenticated()) {
      this.conversations.set([]);
      return;
    }
    try {
      this.conversations.set(await firstValueFrom(this.api.get<Conversation[]>('/ai/conversations')));
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  modeLabel(): string {
    const labels: Record<string, string> = { conversation: 'Conversation', grammar: 'Grammar explainer', writing: 'Writing coach', speaking: 'Speaking partner' };
    return labels[this.mode()] ?? this.mode();
  }

  activeTitle(): string {
    return this.conversations().find((conversation) => conversation.id === this.activeId())?.title ?? 'New practice';
  }

  newConversation(): void {
    this.activeId.set(null);
    this.messages.set([]);
    this.draft = '';
    this.speech.stopSpeaking();
  }

  async openConversation(id: number): Promise<void> {
    if (id === this.activeId()) return;
    this.loadingConversation.set(true);
    try {
      const conversation = await firstValueFrom(this.api.get<any>(`/ai/conversations/${id}`));
      this.activeId.set(id);
      this.messages.set(conversation.messages || []);
      this.level.set(conversation.level ?? this.level());
      this.mode.set(conversation.mode ?? 'conversation');
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loadingConversation.set(false);
    }
  }

  async deleteConversation(conversation: Conversation, event: Event): Promise<void> {
    event.stopPropagation();
    try {
      await firstValueFrom(this.api.delete(`/ai/conversations/${conversation.id}`));
      this.conversations.update((items) => items.filter((item) => item.id !== conversation.id));
      if (this.activeId() === conversation.id) this.newConversation();
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  useSuggestion(prompt: string): void {
    this.draft = prompt;
    void this.send();
  }

  async send(): Promise<void> {
    const message = this.draft.trim();
    if (!message || this.sending()) return;
    this.draft = '';
    this.sending.set(true);
    const priorHistory = this.messages()
      .slice(-12)
      .map((item) => ({ role: item.role, content: item.content }));
    const optimistic: ChatMessage = { role: 'user', content: message };
    this.messages.update((messages) => [...messages, optimistic]);
    this.scrollChat();
    try {
      const response = await firstValueFrom(
        this.api.post<any>('/ai/chat', {
          message,
          conversation_id: this.activeId(),
          level: this.level(),
          mode: this.mode(),
          history: this.auth.isAuthenticated() ? [] : priorHistory,
        })
      );
      this.activeId.set(response.conversation_id);
      this.messages.set(response.messages);
      if (this.auth.isAuthenticated()) await this.loadConversations();
      this.scrollChat();
    } catch (error) {
      this.toast.error(errorMessage(error));
      this.messages.update((messages) => messages.filter((item) => item !== optimistic));
      this.draft = message;
    } finally {
      this.sending.set(false);
    }
  }

  hasFeedback(feedback: any): boolean {
    if (!feedback) return false;
    return Object.entries(feedback).some(([key, value]) => {
      if (key === 'corrections') return Array.isArray(value) && value.length > 0;
      return typeof value === 'string' && value.length > 0;
    });
  }

  speak(content: string): void {
    const plain = content.replace(/\*\*/g, '').replace(/[#>`]/g, '').replace(/\n+/g, '。');
    this.speech.speak(plain).catch((error) => this.toast.error(error.message));
  }

  private scrollChat(): void {
    setTimeout(() => {
      const el = document.querySelector('.chat-scroll');
      if (el) el.scrollTop = el.scrollHeight;
    }, 60);
  }
}
