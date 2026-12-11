import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

@Component({
  selector: 'app-teacher',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, IconComponent, AvatarComponent, PageHeaderComponent],
  template: `
    <app-page-header
      eyebrow="Teacher studio"
      title="Teach the learner, not the average"
      subtitle="Track cohort progress, review writing and speaking, and see where instructional intervention will matter most."
    >
      @if (auth.isAdmin()) { <a class="btn btn-ghost" routerLink="/admin"><app-icon name="shield" [size]="14" /> Admin console</a> }
    </app-page-header>

    <div class="tabs teacher-tabs">
      <button class="tab" [class.active]="tab() === 'overview'" (click)="tab.set('overview')">Overview</button>
      <button class="tab" [class.active]="tab() === 'students'" (click)="tab.set('students')">Students</button>
      <button class="tab" [class.active]="tab() === 'submissions'" (click)="tab.set('submissions')">Submissions</button>
    </div>

    @if (loading()) {
      <div class="teacher-grid">@for (i of [1,2,3,4]; track i) { <div class="skeleton" style="height: 160px"></div> }</div>
    } @else {
      @if (tab() === 'overview') {
        @if (overview(); as o) {
          <div class="teacher-grid">
            <div class="stat-card card"><span class="stat-icon blue"><app-icon name="users" [size]="18" /></span><div><strong class="stat-value">{{ o.students }}</strong><span class="stat-label">students</span></div><small>{{ o.active_students_7d }} active this week</small></div>
            <div class="stat-card card"><span class="stat-icon gold"><app-icon name="pen" [size]="18" /></span><div><strong class="stat-value">{{ o.writing_to_review }}</strong><span class="stat-label">writing to review</span></div><small>AI-reviewed drafts included</small></div>
            <div class="stat-card card"><span class="stat-icon red"><app-icon name="mic" [size]="18" /></span><div><strong class="stat-value">{{ o.speaking_submissions }}</strong><span class="stat-label">speaking submissions</span></div><small>Transcripts and recordings</small></div>
            <div class="stat-card card"><span class="stat-icon green"><app-icon name="chart" [size]="18" /></span><div><strong class="stat-value">{{ averageExam() }}</strong><span class="stat-label">cohort exam avg</span></div><small>Across submitted mocks</small></div>
          </div>

          <div class="overview-grid">
            <section class="panel-card">
              <div class="section-head"><div><p class="eyebrow">Recent writing</p><h2>Needs a human read</h2></div><button class="text-link" type="button" (click)="tab.set('submissions')">Review all</button></div>
              @for (item of o.recent_writing; track item.id) {
                <button class="submission-row" type="button" (click)="openWriting(item)">
                  <app-icon name="pen" [size]="15" />
                  <div><strong>{{ item.student }}</strong><span>{{ item.prompt.slice(0, 65) }}</span></div>
                  <span class="chip" [class.gold]="item.status !== 'reviewed'">{{ item.status }}</span>
                  <span class="score">{{ item.score ?? '—' }}</span>
                </button>
              } @empty { <p class="muted text-sm">No writing submissions yet.</p> }
            </section>
            <section class="panel-card">
              <div class="section-head"><div><p class="eyebrow">Recent speaking</p><h2>Transcripts</h2></div><button class="text-link" type="button" (click)="openSpeakingTab()">Open</button></div>
              @for (item of o.recent_speaking; track item.id) {
                <div class="submission-row static">
                  <app-icon name="mic" [size]="15" />
                  <div><strong>{{ item.student }}</strong><span>{{ item.prompt.slice(0, 65) }}</span></div>
                  <span class="score">{{ item.score }}</span>
                </div>
              } @empty { <p class="muted text-sm">No speaking submissions yet.</p> }
            </section>
          </div>

          <section class="panel-card cohort-panel">
            <div class="section-head"><div><p class="eyebrow">Cohort pulse</p><h2>Students who may need a check-in</h2></div><button class="text-link" type="button" (click)="tab.set('students')">Full roster</button></div>
            <div class="risk-grid">
              @for (student of atRisk(); track student.id) {
                <div class="risk-card">
                  <app-avatar [name]="student.name" [color]="studentColor(student)" [size]="34" />
                  <div><strong>{{ student.name }}</strong><span>HSK {{ student.level }} · {{ student.completed_lessons }} lessons · {{ student.due_reviews }} due reviews</span></div>
                  <span class="chip" [class.red]="student.average_exam < 60" [class.gold]="student.average_exam >= 60">{{ student.average_exam || '—' }}</span>
                </div>
              } @empty { <p class="muted text-sm">No at-risk students identified.</p> }
            </div>
          </section>
        }
      }

      @if (tab() === 'students') {
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Student</th><th>Level</th><th>XP</th><th>Streak</th><th>Lessons</th><th>Due reviews</th><th>Exam average</th><th></th></tr></thead>
            <tbody>
              @for (student of students(); track student.id) {
                <tr>
                  <td><div class="student-cell"><app-avatar [name]="student.name" [color]="studentColor(student)" [size]="30" /><div><strong>{{ student.name }}</strong><span>{{ student.email }}</span></div></div></td>
                  <td>{{ student.level === 0 ? 'Foundations' : 'HSK ' + student.level }}</td>
                  <td>{{ student.xp }}</td>
                  <td>{{ student.streak }}</td>
                  <td>{{ student.completed_lessons }}</td>
                  <td><span [class.red-text]="student.due_reviews > 10">{{ student.due_reviews }}</span></td>
                  <td><strong [class.red-text]="student.average_exam < 60">{{ student.average_exam || '—' }}</strong></td>
                  <td><a class="table-link" routerLink="/progress">Profile</a></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (tab() === 'submissions') {
        <div class="submission-toolbar">
          <div class="segmented"><button type="button" [class.active]="submissionKind() === 'writing'" (click)="setKind('writing')">Writing</button><button type="button" [class.active]="submissionKind() === 'speaking'" (click)="setKind('speaking')">Speaking</button></div>
          <span class="text-xs muted">{{ submissions().length }} submissions</span>
        </div>
        @if (submissionKind() === 'writing') {
          <div class="review-layout">
            <div class="submission-list">
              @for (item of submissions(); track item.id) {
                <button class="review-list-item" type="button" [class.active]="selected()?.id === item.id" (click)="selectSubmission(item)">
                  <div class="row-between"><span class="chip plain">{{ item.status }}</span><span class="text-xs muted">{{ item.created_at | date: 'short' }}</span></div>
                  <strong>{{ item.prompt.slice(0, 80) }}</strong>
                  <p>{{ item.content.slice(0, 100) }}…</p>
                  <span class="review-score">Score {{ item.score ?? '—' }}</span>
                </button>
              } @empty { <p class="muted text-sm">No writing submissions.</p> }
            </div>
            @if (selected(); as item) {
              <div class="review-detail">
                <div class="review-detail-head"><div><p class="eyebrow">Student submission</p><h2>{{ item.prompt }}</h2></div><span class="chip gold">{{ item.score ?? '—' }}/100</span></div>
                <div class="student-work hanzi">{{ item.content }}</div>
                <div class="ai-feedback">
                  <p class="eyebrow">AI review snapshot</p>
                  @if (item.feedback?.summary) { <p>{{ item.feedback.summary }}</p> }
                  @if (item.feedback?.grammar) { <p><strong>Grammar:</strong> {{ item.feedback.grammar }}</p> }
                  @if (item.feedback?.vocabulary) { <p><strong>Vocabulary:</strong> {{ item.feedback.vocabulary }}</p> }
                </div>
                <div class="review-form">
                  <label class="field"><span class="label">Teacher score</span><input class="input" type="number" min="0" max="100" [(ngModel)]="reviewScore" /></label>
                  <label class="field"><span class="label">Teacher feedback</span><textarea class="textarea" rows="4" [(ngModel)]="reviewFeedback" placeholder="Specific, actionable feedback…"></textarea></label>
                  <button class="btn btn-primary" type="button" (click)="saveReview(item)" [disabled]="savingReview()">Save review <app-icon name="check" [size]="13" /></button>
                </div>
              </div>
            } @else {
              <div class="review-empty"><app-icon name="pen" [size]="26" /><h3>Select a submission</h3><p>Review the student's writing alongside the AI snapshot, then set a teacher score and feedback.</p></div>
            }
          </div>
        } @else {
          <div class="speaking-submissions">
            @for (item of submissions(); track item.id) {
              <div class="speaking-card">
                <div class="row-between"><span class="chip plain">Speaking</span><span class="text-xs muted">{{ item.created_at | date: 'medium' }}</span></div>
                <h3>{{ item.prompt }}</h3>
                <p class="transcript hanzi">{{ item.transcript || 'No transcript provided.' }}</p>
                <div class="row-between"><span class="text-xs muted">Auto score: {{ item.score }}</span><span class="chip" [class.green]="(item.score || 0) >= 75">{{ (item.score || 0) >= 75 ? 'Clear' : 'Needs review' }}</span></div>
              </div>
            } @empty { <p class="muted text-sm">No speaking submissions.</p> }
          </div>
        }
      }
    }
  `,
  styles: [
    `
      .teacher-tabs { margin-bottom: 18px; }
      .teacher-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 14px; }
      .stat-card { display: flex; align-items: center; gap: 10px; padding: 16px; flex-wrap: wrap; }
      .stat-icon { width: 33px; height: 33px; border-radius: 8px; display: grid; place-items: center; }
      .stat-icon.blue { background: var(--blue-soft); color: var(--blue); }
      .stat-icon.gold { background: var(--gold-soft); color: var(--gold); }
      .stat-icon.red { background: var(--red-soft); color: var(--red); }
      .stat-icon.green { background: var(--green-soft); color: var(--green); }
      .stat-value { font-size: 24px; }
      .stat-card small { margin-left: auto; font-size: 7px; color: var(--ink-muted); }
      .overview-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; }
      .panel-card { background: var(--surface); border: 1px solid var(--line); border-radius: 11px; padding: 19px; }
      .panel-card h2 { font-size: 21px; font-weight: 500; margin: 3px 0 0; }
      .text-link { border: 0; background: none; color: var(--red); font-size: 8px; font-weight: 700; cursor: pointer; }
      .submission-row { width: 100%; display: flex; align-items: center; gap: 9px; padding: 9px 0; border: 0; border-bottom: 1px solid var(--line); background: none; color: var(--ink); cursor: pointer; text-align: left; }
      .submission-row:last-child { border-bottom: 0; }
      .submission-row > app-icon { color: var(--red); flex: 0 0 auto; }
      .submission-row div { flex: 1; min-width: 0; }
      .submission-row strong { display: block; font-size: 8.5px; }
      .submission-row div span { display: block; font-size: 7px; color: var(--ink-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .submission-row .chip { font-size: 6px; padding: 2px 4px; }
      .submission-row .score { font-family: var(--font-display); font-size: 15px; color: var(--gold); }
      .submission-row.static { cursor: default; }
      .cohort-panel { margin-bottom: 12px; }
      .risk-grid { display: flex; flex-direction: column; gap: 6px; }
      .risk-card { display: flex; align-items: center; gap: 9px; padding: 7px; border-radius: 6px; background: var(--surface-2); }
      .risk-card div { flex: 1; }
      .risk-card strong { display: block; font-size: 8.5px; }
      .risk-card span { display: block; font-size: 7px; color: var(--ink-muted); margin-top: 1px; }
      .risk-card .chip { font-size: 7px; }
      .student-cell { display: flex; align-items: center; gap: 8px; }
      .student-cell strong { display: block; font-size: 9px; }
      .student-cell span { display: block; font-size: 7px; color: var(--ink-muted); }
      .red-text { color: var(--red); }
      .table-link { color: var(--red); font-size: 8px; text-decoration: none; font-weight: 700; }
      .submission-toolbar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 11px; }
      .segmented { display: flex; gap: 2px; background: var(--surface-2); padding: 3px; border-radius: 7px; }
      .segmented button { border: 0; background: none; border-radius: 5px; padding: 6px 12px; font-size: 8px; color: var(--ink-muted); cursor: pointer; }
      .segmented button.active { background: var(--surface); color: var(--red); box-shadow: var(--shadow-sm); font-weight: 700; }
      .review-layout { display: grid; grid-template-columns: 300px 1fr; gap: 12px; align-items: start; }
      .submission-list { display: flex; flex-direction: column; gap: 5px; }
      .review-list-item { border: 1px solid var(--line); border-radius: 8px; padding: 11px; background: var(--surface); text-align: left; cursor: pointer; color: var(--ink); }
      .review-list-item.active { border-color: var(--red); }
      .review-list-item .chip { font-size: 6px; padding: 2px 4px; }
      .review-list-item > strong { display: block; font-size: 8.5px; margin: 7px 0 2px; }
      .review-list-item > p { font-size: 7.5px; color: var(--ink-muted); line-height: 1.5; margin: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      .review-score { display: block; font-size: 7px; color: var(--gold); margin-top: 5px; }
      .review-detail { background: var(--surface); border: 1px solid var(--line); border-radius: 11px; padding: 20px; }
      .review-detail-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
      .review-detail-head h2 { font-size: 18px; font-weight: 500; margin: 3px 0 0; }
      .student-work { background: var(--surface-2); border-radius: 7px; padding: 15px; font-size: 14px; line-height: 1.9; margin: 14px 0; white-space: pre-wrap; }
      .ai-feedback { background: var(--gold-soft); border-radius: 7px; padding: 10px; margin-bottom: 13px; }
      .ai-feedback p { margin: 0 0 4px; font-size: 8px; line-height: 1.55; color: var(--ink-soft); }
      .review-form { display: flex; flex-direction: column; gap: 10px; }
      .review-form .btn { align-self: flex-end; }
      .review-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 300px; border: 1px dashed var(--line-strong); border-radius: 11px; padding: 20px; text-align: center; color: var(--ink-muted); }
      .review-empty h3 { color: var(--ink); font-size: 19px; font-weight: 500; margin: 9px 0 4px; }
      .review-empty p { font-size: 8.5px; max-width: 280px; line-height: 1.6; }
      .speaking-submissions { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
      .speaking-card { background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 15px; }
      .speaking-card h3 { font-size: 14px; font-weight: 500; margin: 8px 0; }
      .transcript { font-size: 11px; line-height: 1.7; padding: 9px; background: var(--surface-2); border-radius: 6px; min-height: 55px; }
      @media (max-width: 1100px) { .teacher-grid { grid-template-columns: 1fr 1fr; } .speaking-submissions { grid-template-columns: 1fr 1fr; } }
      @media (max-width: 850px) { .overview-grid, .review-layout { grid-template-columns: 1fr; } }
      @media (max-width: 600px) { .teacher-grid, .speaking-submissions { grid-template-columns: 1fr; } }
    `,
  ],
})
export class TeacherPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly tab = signal<'overview' | 'students' | 'submissions'>('overview');
  readonly overview = signal<any | null>(null);
  readonly students = signal<any[]>([]);
  readonly submissions = signal<any[]>([]);
  readonly submissionKind = signal<'writing' | 'speaking'>('writing');
  readonly selected = signal<any | null>(null);
  readonly loading = signal(true);
  readonly savingReview = signal(false);
  reviewScore: number | null = null;
  reviewFeedback = '';

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const [overview, students] = await Promise.all([
        firstValueFrom(this.api.get<any>('/teacher/overview')),
        firstValueFrom(this.api.get<any[]>('/teacher/students')),
      ]);
      this.overview.set(overview);
      this.students.set(students);
      await this.loadSubmissions('writing');
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async loadSubmissions(kind: 'writing' | 'speaking'): Promise<void> {
    try {
      const items = await firstValueFrom(this.api.get<any[]>('/teacher/submissions', { kind }));
      this.submissions.set(items);
      this.submissionKind.set(kind);
      if (kind === 'writing' && items.length) this.selectSubmission(items[0]);
      else this.selected.set(null);
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  setKind(kind: 'writing' | 'speaking'): void {
    void this.loadSubmissions(kind);
  }

  openSpeakingTab(): void {
    this.tab.set('submissions');
    void this.loadSubmissions('speaking');
  }

  selectSubmission(item: any): void {
    this.selected.set(item);
    this.reviewScore = item.score;
    this.reviewFeedback = item.feedback?.summary || '';
  }

  async openWriting(item: any): Promise<void> {
    this.tab.set('submissions');
    this.submissionKind.set('writing');
    const full = this.submissions().find((submission) => submission.id === item.id);
    if (full) {
      this.selectSubmission(full);
      return;
    }
    try {
      const submission = await firstValueFrom(this.api.get<any>(`/writing/submissions/${item.id}`));
      this.selectSubmission(submission);
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  async saveReview(item: any): Promise<void> {
    this.savingReview.set(true);
    try {
      await firstValueFrom(
        this.api.patch(`/teacher/writing/${item.id}`, {
          score: this.reviewScore,
          feedback: { ...(item.feedback || {}), summary: this.reviewFeedback, teacher_reviewed: true },
        })
      );
      this.toast.success('Teacher review saved.');
      await this.loadSubmissions('writing');
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.savingReview.set(false);
    }
  }

  averageExam(): number {
    const values = this.students().map((student) => student.average_exam).filter((value) => value > 0);
    return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0;
  }

  atRisk(): any[] {
    return this.students().filter((student) => student.due_reviews > 10 || (student.average_exam > 0 && student.average_exam < 60)).slice(0, 5);
  }

  studentColor(student: any): string {
    const colors = ['#a33a34', '#315e79', '#3f7a6d', '#7c6b3f', '#5a446f', '#8e4b3a'];
    return colors[student.id % colors.length];
  }
}
