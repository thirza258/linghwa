import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { Course, Level } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { ModalComponent } from '../../shared/modal.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent, PageHeaderComponent, ModalComponent],
  template: `
    <app-page-header
      eyebrow="Admin console"
      title="Academy operations"
      subtitle="Manage users, curriculum, reference content, examinations, and announcements without changing code."
    >
      <a class="btn btn-ghost" routerLink="/teacher"><app-icon name="users" [size]="14" /> Teacher studio</a>
    </app-page-header>

    <div class="admin-tabs">
      @for (item of tabs; track item.key) {
        <button type="button" [class.active]="tab() === item.key" (click)="tab.set(item.key)">
          <app-icon [name]="item.icon" [size]="14" /> {{ item.label }}
        </button>
      }
    </div>

    @if (loading()) {
      <div class="skeleton" style="height: 420px"></div>
    } @else {
      @if (tab() === 'overview') {
        @if (stats(); as s) {
          <div class="stats-grid">
            <div class="stat-card"><span class="stat-icon red"><app-icon name="users" [size]="18" /></span><div><strong>{{ s.students }}</strong><span>students</span></div><small>{{ s.users }} total accounts</small></div>
            <div class="stat-card"><span class="stat-icon green"><app-icon name="book-open" [size]="18" /></span><div><strong>{{ s.courses }}</strong><span>courses</span></div><small>{{ s.lessons }} lessons</small></div>
            <div class="stat-card"><span class="stat-icon gold"><app-icon name="layers" [size]="18" /></span><div><strong>{{ s.vocabulary }}</strong><span>vocabulary entries</span></div><small>HSK tagged</small></div>
            <div class="stat-card"><span class="stat-icon blue"><app-icon name="clipboard" [size]="18" /></span><div><strong>{{ s.exams }}</strong><span>examinations</span></div><small>{{ s.attempts }} attempts</small></div>
          </div>
          <div class="overview-grid">
            <section class="admin-card">
              <p class="eyebrow">Learning activity</p><h2>Platform pulse</h2>
              <div class="pulse-grid">
                <div><strong>{{ s.active_learners_7d }}</strong><span>active learners / 7 days</span></div>
                <div><strong>{{ s.average_exam_score }}%</strong><span>average mock score</span></div>
                <div><strong>{{ s.writing_submissions }}</strong><span>writing submissions</span></div>
                <div><strong>{{ s.speaking_submissions }}</strong><span>speaking submissions</span></div>
              </div>
              <div class="inventory">
                <div class="inventory-row"><span>Curriculum</span><div class="bar"><span [style.width.%]="inventoryPercent(s.courses, 30)"></span></div><strong>{{ s.courses }} courses</strong></div>
                <div class="inventory-row"><span>Reference</span><div class="bar gold"><span [style.width.%]="inventoryPercent(s.vocabulary, 200)"></span></div><strong>{{ s.vocabulary }} words</strong></div>
                <div class="inventory-row"><span>Assessment</span><div class="bar green"><span [style.width.%]="inventoryPercent(s.exams, 20)"></span></div><strong>{{ s.exams }} exams</strong></div>
              </div>
            </section>
            <section class="admin-card">
              <p class="eyebrow">Quick actions</p><h2>Common operations</h2>
              <div class="quick-actions">
                <button type="button" (click)="tab.set('curriculum')"><app-icon name="book-open" [size]="16" /><div><strong>Add a course</strong><span>Publish a new level or practical track.</span></div><app-icon name="arrow-right" [size]="12" /></button>
                <button type="button" (click)="tab.set('reference')"><app-icon name="layers" [size]="16" /><div><strong>Extend vocabulary</strong><span>Add a word, pinyin, meanings, and examples.</span></div><app-icon name="arrow-right" [size]="12" /></button>
                <button type="button" (click)="tab.set('exams')"><app-icon name="clipboard" [size]="16" /><div><strong>Manage exam bank</strong><span>Create a mock or add questions.</span></div><app-icon name="arrow-right" [size]="12" /></button>
                <button type="button" (click)="tab.set('announcements')"><app-icon name="message" [size]="16" /><div><strong>Post an announcement</strong><span>Surface a note on student dashboards.</span></div><app-icon name="arrow-right" [size]="12" /></button>
              </div>
            </section>
          </div>
          <section class="admin-card ai-card">
            <div class="row-between"><div><p class="eyebrow">AI operations</p><h2>Model & cost controls</h2></div><span class="chip gold">Environment managed</span></div>
            <p>Provider configuration is read from server environment variables, not editable in the browser. Costly calls are capped per-request; production should add background processing and per-user quotas.</p>
            <div class="ai-facts"><span><strong>Provider</strong> {{ aiStatus()?.provider || 'checking' }}</span><span><strong>Model</strong> {{ aiStatus()?.model || 'local demo coach' }}</span><span><strong>Cap</strong> last 16 turns</span></div>
          </section>
        }
      }

      @if (tab() === 'users') {
        <div class="admin-toolbar"><label class="search-box"><app-icon name="search" [size]="14" /><input [ngModel]="userSearch()" (ngModelChange)="userSearch.set($event); filterUsers()" placeholder="Search users by name or email…" /></label><span class="text-xs muted">{{ filteredUsers().length }} users</span></div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>User</th><th>Role</th><th>Level</th><th>XP</th><th>Completed</th><th>Active</th><th></th></tr></thead>
            <tbody>
              @for (row of filteredUsers(); track row.id) {
                <tr>
                  <td><strong>{{ row.full_name }}</strong><span class="table-sub">{{ row.email }}</span></td>
                  <td><select class="select mini" [(ngModel)]="row.role"><option value="student">Student</option><option value="teacher">Teacher</option><option value="admin">Admin</option></select></td>
                  <td>{{ row.level === 0 ? 'Foundations' : 'HSK ' + row.level }}</td>
                  <td>{{ row.xp }}</td>
                  <td>{{ row.completed_lessons }}</td>
                  <td><input type="checkbox" [(ngModel)]="row.is_active" /></td>
                  <td><button class="btn btn-soft btn-sm" type="button" (click)="saveUser(row)">Save</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (tab() === 'curriculum') {
        <div class="admin-toolbar">
          <div><p class="eyebrow">Curriculum management</p><h2>{{ courses().length }} courses</h2></div>
          <button class="btn btn-primary" type="button" (click)="courseFormOpen.set(!courseFormOpen())"><app-icon name="plus" [size]="14" /> {{ courseFormOpen() ? 'Close form' : 'New course' }}</button>
        </div>
        @if (courseFormOpen()) {
          <div class="create-panel">
            <div class="form-grid four">
              <label class="field"><span class="label">Slug</span><input class="input" [(ngModel)]="newCourse.slug" placeholder="hsk-3-extension" /></label>
              <label class="field"><span class="label">Title</span><input class="input" [(ngModel)]="newCourse.title" placeholder="Course title" /></label>
              <label class="field"><span class="label">Type</span><select class="select" [(ngModel)]="newCourse.course_type"><option value="core">Core</option><option value="practical">Practical</option><option value="exam">Exam</option></select></label>
              <label class="field"><span class="label">Level</span><select class="select" [(ngModel)]="newCourse.level_id"><option [ngValue]="null">No level</option>@for (level of levels(); track level.id) { <option [ngValue]="level.id">{{ level.name }}</option> }</select></label>
              <label class="field span-2"><span class="label">Subtitle</span><input class="input" [(ngModel)]="newCourse.subtitle" /></label>
              <label class="field"><span class="label">Duration (hours)</span><input class="input" type="number" [(ngModel)]="newCourse.duration_hours" /></label>
              <label class="field"><span class="label">Accent</span><input class="input" [(ngModel)]="newCourse.accent" /></label>
              <label class="field span-4"><span class="label">Description</span><textarea class="textarea" rows="2" [(ngModel)]="newCourse.description"></textarea></label>
            </div>
            <button class="btn btn-primary" type="button" (click)="createCourse()" [disabled]="creatingCourse()">{{ creatingCourse() ? 'Creating…' : 'Create course' }}</button>
          </div>
        }
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Course</th><th>Type</th><th>Level</th><th>Lessons</th><th>Published</th><th>Actions</th></tr></thead>
            <tbody>
              @for (course of courses(); track course.id) {
                <tr>
                  <td><strong>{{ course.title }}</strong><span class="table-sub">{{ course.slug }}</span></td>
                  <td><span class="chip plain">{{ course.course_type }}</span></td>
                  <td>{{ course.level_name || '—' }}</td>
                  <td>{{ course.lesson_count }}</td>
                  <td><span class="chip" [class.green]="course.is_published">{{ course.is_published ? 'Yes' : 'No' }}</span></td>
                  <td><div class="row"><button class="btn btn-soft btn-sm" type="button" (click)="manageCourse(course)"><app-icon name="layers" [size]="12" /> Manage</button><button class="icon-btn danger" type="button" (click)="deleteCourse(course)" title="Delete course"><app-icon name="trash" [size]="13" /></button></div></td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        @if (managedCourse(); as course) {
          <section class="manage-panel">
            <div class="row-between"><div><p class="eyebrow">Lesson management</p><h2>{{ course.title }}</h2><p class="text-xs muted">{{ modules().length }} modules · {{ adminLessons().length }} lessons</p></div><button class="icon-btn" type="button" (click)="managedCourse.set(null)"><app-icon name="x" [size]="15" /></button></div>
            <div class="manage-forms">
              <div class="mini-form"><p class="label">Add module</p><div class="row"><input class="input" [(ngModel)]="newModuleTitle" placeholder="Module title" /><button class="btn btn-ghost btn-sm" type="button" (click)="createModule()">Add</button></div></div>
              <div class="mini-form"><p class="label">Add lesson</p><div class="form-row"><select class="select" [(ngModel)]="newLesson.module_id"><option [ngValue]="null">Choose module</option>@for (module of modules(); track module.id) { <option [ngValue]="module.id">{{ module.title }}</option> }</select><input class="input" [(ngModel)]="newLesson.title" placeholder="Lesson title" /></div><div class="form-row"><input class="input" [(ngModel)]="newLesson.slug" placeholder="lesson-slug" /><select class="select" [(ngModel)]="newLesson.lesson_type"><option value="mixed">Mixed</option><option value="listening">Listening</option><option value="speaking">Speaking</option><option value="reading">Reading</option><option value="writing">Writing</option><option value="grammar">Grammar</option><option value="vocabulary">Vocabulary</option></select><button class="btn btn-primary btn-sm" type="button" (click)="createLesson()" [disabled]="!newLesson.module_id || !newLesson.title">Add lesson</button></div></div>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Lesson</th><th>Module</th><th>Type</th><th>Published</th><th></th></tr></thead>
                <tbody>
                  @for (lesson of adminLessons(); track lesson.id) {
                    <tr>
                      <td><input class="input mini" [(ngModel)]="lesson.title" /><span class="table-sub">{{ lesson.duration_minutes }} min</span></td>
                      <td>{{ lesson.module_title }}</td>
                      <td>{{ lesson.lesson_type }}</td>
                      <td><input type="checkbox" [(ngModel)]="lesson.is_published" /></td>
                      <td><div class="row"><button class="icon-btn" type="button" (click)="editLesson(lesson)" title="Edit lesson content"><app-icon name="edit" [size]="12" /></button><button class="btn btn-soft btn-sm" type="button" (click)="saveLesson(lesson)">Save</button><button class="icon-btn danger" type="button" (click)="deleteLesson(lesson)"><app-icon name="trash" [size]="12" /></button></div></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }
      }

      @if (tab() === 'reference') {
        <div class="admin-toolbar"><div class="segmented"><button type="button" [class.active]="referenceKind() === 'vocabulary'" (click)="referenceKind.set('vocabulary')">Vocabulary</button><button type="button" [class.active]="referenceKind() === 'grammar'" (click)="referenceKind.set('grammar')">Grammar</button></div></div>
        @if (referenceKind() === 'vocabulary') {
          <div class="reference-layout">
            <section class="admin-card">
              <p class="eyebrow">New entry</p><h2>Add vocabulary</h2>
              <div class="form-grid">
                <label class="field"><span class="label">Simplified</span><input class="input" [(ngModel)]="newVocab.simplified" /></label>
                <label class="field"><span class="label">Traditional</span><input class="input" [(ngModel)]="newVocab.traditional" /></label>
                <label class="field"><span class="label">Pinyin</span><input class="input" [(ngModel)]="newVocab.pinyin" /></label>
                <label class="field"><span class="label">HSK level</span><input class="input" type="number" min="0" max="9" [(ngModel)]="newVocab.hsk_level" /></label>
                <label class="field"><span class="label">English</span><input class="input" [(ngModel)]="newVocab.en" /></label>
                <label class="field"><span class="label">Indonesian</span><input class="input" [(ngModel)]="newVocab.id" /></label>
                <label class="field"><span class="label">Category</span><input class="input" [(ngModel)]="newVocab.category" /></label>
                <label class="field"><span class="label">Part of speech</span><input class="input" [(ngModel)]="newVocab.part_of_speech" /></label>
              </div>
              <button class="btn btn-primary btn-sm" type="button" (click)="createVocab()">Add entry</button>
            </section>
            <section class="admin-card grow">
              <div class="row-between"><div><p class="eyebrow">Vocabulary bank</p><h2>{{ vocabulary().length }} entries</h2></div><label class="search-box"><app-icon name="search" [size]="13" /><input [ngModel]="vocabSearch" (ngModelChange)="vocabSearch = $event; searchVocab()" placeholder="Search words…" /></label></div>
              <div class="vocab-admin-list">
                @for (word of vocabulary(); track word.id) {
                  <div class="vocab-admin-row">
                    <span class="hanzi">{{ word.simplified }}</span>
                    <div><strong>{{ word.pinyin }}</strong><span>{{ word.meanings?.en }}</span></div>
                    <span class="chip plain">HSK {{ word.hsk_level }}</span>
                    <button class="icon-btn danger" type="button" (click)="deleteVocab(word)"><app-icon name="trash" [size]="12" /></button>
                  </div>
                }
              </div>
            </section>
          </div>
        } @else {
          <div class="reference-layout">
            <section class="admin-card">
              <p class="eyebrow">New reference</p><h2>Add grammar point</h2>
              <div class="form-grid">
                <label class="field"><span class="label">Title</span><input class="input" [(ngModel)]="newGrammar.title" /></label>
                <label class="field"><span class="label">Chinese title</span><input class="input" [(ngModel)]="newGrammar.title_zh" /></label>
                <label class="field"><span class="label">Level</span><input class="input" type="number" min="0" max="9" [(ngModel)]="newGrammar.level" /></label>
                <label class="field"><span class="label">Structure</span><input class="input" [(ngModel)]="newGrammar.structure" /></label>
                <label class="field span-2"><span class="label">Explanation</span><textarea class="textarea" rows="3" [(ngModel)]="newGrammar.explanation"></textarea></label>
              </div>
              <button class="btn btn-primary btn-sm" type="button" (click)="createGrammar()">Add grammar point</button>
            </section>
            <section class="admin-card grow">
              <p class="eyebrow">Grammar bank</p><h2>{{ grammar().length }} points</h2>
              <div class="grammar-admin-list">
                @for (point of grammar(); track point.id) {
                  <div class="grammar-admin-row"><span class="chip plain">HSK {{ point.level }}</span><div><strong>{{ point.title }}</strong><span>{{ point.structure }}</span></div><button class="icon-btn danger" type="button" (click)="deleteGrammar(point)"><app-icon name="trash" [size]="12" /></button></div>
                }
              </div>
            </section>
          </div>
        }
      }

      @if (tab() === 'exams') {
        <div class="admin-toolbar"><div><p class="eyebrow">Examination bank</p><h2>{{ exams().length }} papers</h2></div><button class="btn btn-primary" type="button" (click)="examFormOpen.set(!examFormOpen())"><app-icon name="plus" [size]="14" /> {{ examFormOpen() ? 'Close form' : 'New examination' }}</button></div>
        @if (examFormOpen()) {
          <div class="create-panel">
            <div class="form-grid four">
              <label class="field"><span class="label">Slug</span><input class="input" [(ngModel)]="newExam.slug" /></label>
              <label class="field"><span class="label">Title</span><input class="input" [(ngModel)]="newExam.title" /></label>
              <label class="field"><span class="label">Type</span><select class="select" [(ngModel)]="newExam.exam_type">@for (type of ['HSK','HSKK','BCT','YCT','TOCFL','CTCSOL']; track type) { <option [value]="type">{{ type }}</option> }</select></label>
              <label class="field"><span class="label">Framework</span><input class="input" [(ngModel)]="newExam.framework" /></label>
              <label class="field"><span class="label">Level</span><input class="input" type="number" [(ngModel)]="newExam.level" /></label>
              <label class="field"><span class="label">Duration (min)</span><input class="input" type="number" [(ngModel)]="newExam.duration_minutes" /></label>
              <label class="field"><span class="label">Total points</span><input class="input" type="number" [(ngModel)]="newExam.total_points" /></label>
              <label class="field"><span class="label">Pass score</span><input class="input" type="number" [(ngModel)]="newExam.pass_score" /></label>
              <label class="field span-4"><span class="label">Description</span><textarea class="textarea" rows="2" [(ngModel)]="newExam.description"></textarea></label>
            </div>
            <button class="btn btn-primary" type="button" (click)="createExam()">Create examination</button>
          </div>
        }
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Examination</th><th>Type</th><th>Framework</th><th>Level</th><th>Questions</th><th>Published</th><th>Actions</th></tr></thead>
            <tbody>
              @for (exam of exams(); track exam.id) {
                <tr>
                  <td><strong>{{ exam.title }}</strong><span class="table-sub">{{ exam.slug }}</span></td>
                  <td>{{ exam.exam_type }}</td>
                  <td>{{ exam.framework }}</td>
                  <td>{{ exam.level }}</td>
                  <td>{{ exam.question_count }}</td>
                  <td><span class="chip" [class.green]="exam.is_published">{{ exam.is_published ? 'Yes' : 'No' }}</span></td>
                  <td><div class="row"><button class="btn btn-soft btn-sm" type="button" (click)="openQuestions(exam)"><app-icon name="clipboard" [size]="11" /> Questions</button><button class="icon-btn danger" type="button" (click)="deleteExam(exam)"><app-icon name="trash" [size]="12" /></button></div></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (tab() === 'announcements') {
        <div class="reference-layout">
          <section class="admin-card">
            <p class="eyebrow">Publish a note</p><h2>New announcement</h2>
            <label class="field"><span class="label">Title</span><input class="input" [(ngModel)]="newAnnouncement.title" /></label>
            <label class="field mt-2"><span class="label">Body</span><textarea class="textarea" rows="4" [(ngModel)]="newAnnouncement.body"></textarea></label>
            <label class="field mt-2"><span class="label">Audience</span><select class="select" [(ngModel)]="newAnnouncement.audience"><option value="all">All</option><option value="students">Students</option><option value="teachers">Teachers</option></select></label>
            <button class="btn btn-primary btn-sm mt-2" type="button" (click)="createAnnouncement()">Publish</button>
          </section>
          <section class="admin-card grow">
            <p class="eyebrow">Live notes</p><h2>{{ announcements().length }} announcements</h2>
            @for (item of announcements(); track item.id) {
              <div class="announcement-row">
                <span class="note-dot" [class.off]="!item.is_active"></span>
                <div><strong>{{ item.title }}</strong><p>{{ item.body }}</p><span class="text-xs muted">{{ item.audience }}</span></div>
                <button class="icon-btn" type="button" (click)="toggleAnnouncement(item)" [title]="item.is_active ? 'Unpublish' : 'Publish'"><app-icon [name]="item.is_active ? 'eye' : 'eye'" [size]="12" /></button>
                <button class="icon-btn danger" type="button" (click)="deleteAnnouncement(item)"><app-icon name="trash" [size]="12" /></button>
              </div>
            } @empty { <p class="muted text-sm">No announcements published.</p> }
          </section>
        </div>
      }
    }

    <app-modal [open]="!!editingLesson()" title="Edit lesson" subtitle="Change the lesson record and structured content. Content is stored as JSON blocks." [wide]="true" (close)="editingLesson.set(null)">
      @if (editingLesson(); as lesson) {
        <div class="form-grid">
          <label class="field"><span class="label">Title</span><input class="input" [(ngModel)]="lesson.title" /></label>
          <label class="field"><span class="label">Chinese title</span><input class="input" [(ngModel)]="lesson.title_zh" /></label>
          <label class="field"><span class="label">Type</span><select class="select" [(ngModel)]="lesson.lesson_type"><option value="mixed">Mixed</option><option value="listening">Listening</option><option value="speaking">Speaking</option><option value="reading">Reading</option><option value="writing">Writing</option><option value="grammar">Grammar</option><option value="vocabulary">Vocabulary</option></select></label>
          <label class="field"><span class="label">Published</span><select class="select" [(ngModel)]="lesson.is_published"><option [ngValue]="true">Yes</option><option [ngValue]="false">No</option></select></label>
          <label class="field"><span class="label">Duration (min)</span><input class="input" type="number" [(ngModel)]="lesson.duration_minutes" /></label>
          <label class="field"><span class="label">XP reward</span><input class="input" type="number" [(ngModel)]="lesson.xp_reward" /></label>
          <label class="field span-2"><span class="label">Summary</span><input class="input" [(ngModel)]="lesson.summary" /></label>
          <label class="field span-2"><span class="label">Content JSON</span><textarea class="textarea mono" rows="12" [(ngModel)]="lessonContentDraft"></textarea><span class="text-xs muted">Blocks are rendered by the lesson player. Keep the shape: {{ '{' }} "objectives": [], "blocks": [] {{ '}' }}.</span></label>
        </div>
        <div class="row" style="justify-content:flex-end; gap:7px">
          <button class="btn btn-ghost btn-sm" type="button" (click)="editingLesson.set(null)">Cancel</button>
          <button class="btn btn-primary btn-sm" type="button" (click)="saveLessonContent()" [disabled]="savingLesson()">{{ savingLesson() ? 'Saving…' : 'Save lesson' }}</button>
        </div>
      }
    </app-modal>

    <app-modal [open]="!!questionExam()" [title]="'Questions · ' + (questionExam()?.title || '')" subtitle="Author questions with JSON payloads and answers. Validate content before use in official assessments." [wide]="true" (close)="closeQuestions()">
      @if (questionFormOpen()) {
        <div class="create-panel">
          <div class="form-grid">
            <label class="field"><span class="label">Section</span><input class="input" [(ngModel)]="newQuestion.section" /></label>
            <label class="field"><span class="label">Type</span><select class="select" [(ngModel)]="newQuestion.question_type"><option value="multiple_choice">Multiple choice</option><option value="fill_blank">Fill blank</option><option value="ordering">Ordering</option><option value="short_answer">Short answer</option><option value="speaking">Speaking</option></select></label>
            <label class="field"><span class="label">Points</span><input class="input" type="number" [(ngModel)]="newQuestion.points" /></label>
            <label class="field"><span class="label">Sort order</span><input class="input" type="number" [(ngModel)]="newQuestion.sort_order" /></label>
            <label class="field span-2"><span class="label">Prompt</span><textarea class="textarea" rows="2" [(ngModel)]="newQuestion.prompt"></textarea></label>
            <label class="field"><span class="label">Payload JSON</span><textarea class="textarea mono" rows="4" [(ngModel)]="newQuestion.payload"></textarea></label>
            <label class="field"><span class="label">Answer JSON</span><textarea class="textarea mono" rows="4" [(ngModel)]="newQuestion.answer"></textarea></label>
            <label class="field span-2"><span class="label">Explanation</span><input class="input" [(ngModel)]="newQuestion.explanation" /></label>
          </div>
          <button class="btn btn-primary btn-sm" type="button" (click)="createQuestion()">Add question</button>
        </div>
      }
      <div class="question-admin-list">
        @for (question of questions(); track question.id) {
          <div class="question-admin-row">
            <span class="chip plain">{{ question.section }}</span>
            <div><strong>{{ question.prompt }}</strong><span>{{ question.question_type }} · {{ question.points }} pts</span></div>
            <button class="icon-btn danger" type="button" (click)="deleteQuestion(question)"><app-icon name="trash" [size]="12" /></button>
          </div>
        } @empty { <p class="muted text-sm">No questions yet.</p> }
      </div>
      <div class="modal-footer-actions"><button class="btn btn-ghost btn-sm" type="button" (click)="questionFormOpen.set(!questionFormOpen())">{{ questionFormOpen() ? 'Cancel new question' : 'Add question' }}</button></div>
    </app-modal>
  `,
  styles: [
    `
      .admin-tabs { display: flex; gap: 3px; border-bottom: 1px solid var(--line); margin-bottom: 18px; overflow-x: auto; }
      .admin-tabs button { border: 0; border-bottom: 2px solid transparent; background: none; padding: 9px 12px; font-size: 9px; font-weight: 700; color: var(--ink-muted); display: flex; align-items: center; gap: 5px; cursor: pointer; white-space: nowrap; }
      .admin-tabs button.active { color: var(--red); border-bottom-color: var(--red); }
      .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 11px; margin-bottom: 13px; }
      .stat-card { background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 15px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
      .stat-icon { width: 32px; height: 32px; border-radius: 7px; display: grid; place-items: center; }
      .stat-icon.red { background: var(--red-soft); color: var(--red); }
      .stat-icon.green { background: var(--green-soft); color: var(--green); }
      .stat-icon.gold { background: var(--gold-soft); color: var(--gold); }
      .stat-icon.blue { background: var(--blue-soft); color: var(--blue); }
      .stat-card strong:not(.stat-value) { font-family: var(--font-display); font-size: 23px; font-weight: 500; }
      .stat-card div > span { display: block; font-size: 7px; color: var(--ink-muted); text-transform: uppercase; letter-spacing: .05em; }
      .stat-card small { margin-left: auto; font-size: 7px; color: var(--ink-muted); }
      .overview-grid { display: grid; grid-template-columns: 1.2fr .8fr; gap: 12px; margin-bottom: 12px; }
      .admin-card { background: var(--surface); border: 1px solid var(--line); border-radius: 11px; padding: 19px; }
      .admin-card h2 { font-size: 21px; font-weight: 500; margin: 3px 0 13px; }
      .pulse-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 14px; }
      .pulse-grid div { background: var(--surface-2); border-radius: 7px; padding: 10px; }
      .pulse-grid strong { display: block; font-family: var(--font-display); font-size: 21px; font-weight: 500; }
      .pulse-grid span { font-size: 7px; color: var(--ink-muted); }
      .inventory-row { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; font-size: 7.5px; color: var(--ink-muted); }
      .inventory-row > span { width: 60px; flex: 0 0 auto; }
      .inventory-row .bar { flex: 1; height: 5px; }
      .inventory-row strong { font-size: 7px; width: 60px; text-align: right; color: var(--ink-soft); }
      .quick-actions { display: flex; flex-direction: column; }
      .quick-actions button { display: flex; align-items: center; gap: 8px; border: 0; border-bottom: 1px solid var(--line); background: none; padding: 9px 0; text-align: left; cursor: pointer; color: var(--ink); }
      .quick-actions button:last-child { border-bottom: 0; }
      .quick-actions button > app-icon:first-child { color: var(--red); }
      .quick-actions div { flex: 1; }
      .quick-actions strong { display: block; font-size: 8.5px; }
      .quick-actions span { display: block; font-size: 7px; color: var(--ink-muted); }
      .quick-actions button > app-icon:last-child { color: var(--ink-muted); }
      .ai-card { margin-bottom: 10px; }
      .ai-card > p { font-size: 8.5px; line-height: 1.55; color: var(--ink-muted); max-width: 720px; }
      .ai-facts { display: flex; gap: 18px; flex-wrap: wrap; font-size: 8px; color: var(--ink-muted); }
      .ai-facts strong { color: var(--ink); margin-right: 4px; }
      .admin-toolbar { display: flex; align-items: flex-end; justify-content: space-between; gap: 13px; margin-bottom: 11px; flex-wrap: wrap; }
      .admin-toolbar h2 { font-size: 21px; font-weight: 500; margin: 3px 0 0; }
      .search-box { display: flex; align-items: center; gap: 5px; height: 33px; border: 1px solid var(--line-strong); border-radius: 7px; background: var(--surface); padding: 0 9px; color: var(--ink-muted); }
      .search-box input { border: 0; outline: 0; background: none; width: 210px; font-size: 8px; color: var(--ink); }
      .table-sub { display: block; font-size: 7px; color: var(--ink-muted); margin-top: 1px; }
      .select.mini { min-height: 27px; padding: 4px 20px 4px 6px; font-size: 7.5px; width: 90px; background-position: calc(100% - 10px) 11px, calc(100% - 7px) 11px; }
      .input.mini { min-height: 29px; padding: 4px 7px; font-size: 8.5px; width: 200px; }
      .icon-btn.danger { color: var(--red); }
      .icon-btn.danger:hover { background: var(--red-soft); }
      .create-panel { background: var(--surface-2); border: 1px solid var(--line); border-radius: 9px; padding: 14px; margin-bottom: 13px; }
      .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 11px; }
      .form-grid.four { grid-template-columns: repeat(4, 1fr); }
      .span-2 { grid-column: span 2; }
      .span-4 { grid-column: span 4; }
      .manage-panel { background: var(--surface); border: 1px solid var(--line); border-radius: 11px; padding: 19px; margin-top: 14px; }
      .manage-panel h2 { font-size: 22px; font-weight: 500; margin: 3px 0 0; }
      .manage-forms { display: grid; grid-template-columns: .8fr 1.2fr; gap: 12px; margin: 13px 0; }
      .mini-form { background: var(--surface-2); border-radius: 7px; padding: 10px; }
      .mini-form .label { margin-bottom: 6px; }
      .form-row { display: flex; gap: 6px; margin-bottom: 6px; }
      .form-row .select, .form-row .input { min-height: 32px; font-size: 8px; }
      .reference-layout { display: grid; grid-template-columns: 330px 1fr; gap: 12px; align-items: start; }
      .segmented { display: flex; gap: 2px; background: var(--surface-2); padding: 3px; border-radius: 7px; }
      .segmented button { border: 0; background: none; padding: 6px 12px; border-radius: 5px; font-size: 8px; color: var(--ink-muted); cursor: pointer; }
      .segmented button.active { background: var(--surface); color: var(--red); font-weight: 700; }
      .vocab-admin-list, .grammar-admin-list { display: flex; flex-direction: column; max-height: 510px; overflow-y: auto; }
      .vocab-admin-row, .grammar-admin-row { display: flex; align-items: center; gap: 9px; border-bottom: 1px solid var(--line); padding: 7px 0; }
      .vocab-admin-row > .hanzi { font-size: 21px; width: 34px; }
      .vocab-admin-row div, .grammar-admin-row div { flex: 1; min-width: 0; }
      .vocab-admin-row strong, .grammar-admin-row strong { display: block; font-size: 8px; }
      .vocab-admin-row div span, .grammar-admin-row div span { display: block; font-size: 7px; color: var(--ink-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .vocab-admin-row .chip, .grammar-admin-row .chip { font-size: 6px; }
      .grammar-admin-row { align-items: flex-start; }
      .announcement-row { display: flex; align-items: flex-start; gap: 8px; padding: 9px 0; border-bottom: 1px solid var(--line); }
      .note-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--green); margin-top: 5px; flex: 0 0 auto; }
      .note-dot.off { background: var(--ink-muted); }
      .announcement-row div { flex: 1; }
      .announcement-row strong { display: block; font-size: 8.5px; }
      .announcement-row p { margin: 2px 0; font-size: 7.5px; color: var(--ink-muted); line-height: 1.5; }
      .announcement-row .icon-btn { width: 27px; height: 27px; }
      .question-admin-list { display: flex; flex-direction: column; gap: 5px; margin-top: 8px; max-height: 320px; overflow-y: auto; }
      .question-admin-row { display: flex; align-items: center; gap: 8px; padding: 7px; border: 1px solid var(--line); border-radius: 6px; }
      .question-admin-row > div { flex: 1; min-width: 0; }
      .question-admin-row strong { display: block; font-size: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .question-admin-row div span { display: block; font-size: 7px; color: var(--ink-muted); }
      .question-admin-row .chip { font-size: 6px; }
      .modal-footer-actions { display: flex; justify-content: flex-end; margin-top: 10px; }
      @media (max-width: 1100px) { .stats-grid { grid-template-columns: 1fr 1fr; } .overview-grid, .reference-layout { grid-template-columns: 1fr; } .form-grid.four { grid-template-columns: 1fr 1fr; } .span-4 { grid-column: span 2; } .manage-forms { grid-template-columns: 1fr; } }
      @media (max-width: 650px) { .stats-grid { grid-template-columns: 1fr; } .form-grid, .form-grid.four { grid-template-columns: 1fr; } .span-2, .span-4 { grid-column: span 1; } .pulse-grid { grid-template-columns: 1fr; } }
    `,
  ],
})
export class AdminPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly tab = signal<'overview' | 'users' | 'curriculum' | 'reference' | 'exams' | 'announcements'>('overview');
  readonly loading = signal(true);
  readonly stats = signal<any | null>(null);
  readonly aiStatus = signal<any | null>(null);
  readonly users = signal<any[]>([]);
  readonly userSearch = signal('');
  readonly filteredUsers = signal<any[]>([]);
  readonly courses = signal<any[]>([]);
  readonly levels = signal<Level[]>([]);
  readonly vocabulary = signal<any[]>([]);
  readonly grammar = signal<any[]>([]);
  readonly exams = signal<any[]>([]);
  readonly announcements = signal<any[]>([]);
  readonly referenceKind = signal<'vocabulary' | 'grammar'>('vocabulary');
  readonly managedCourse = signal<any | null>(null);
  readonly modules = signal<any[]>([]);
  readonly adminLessons = signal<any[]>([]);
  readonly questionExam = signal<any | null>(null);
  readonly questions = signal<any[]>([]);
  readonly questionFormOpen = signal(false);
  readonly editingLesson = signal<any | null>(null);
  readonly savingLesson = signal(false);
  lessonContentDraft = '';
  readonly courseFormOpen = signal(false);
  readonly examFormOpen = signal(false);
  readonly creatingCourse = signal(false);
  vocabSearch = '';
  vocabSearchTimer?: ReturnType<typeof setTimeout>;

  readonly tabs = [
    { key: 'overview', label: 'Overview', icon: 'chart' },
    { key: 'users', label: 'Users', icon: 'users' },
    { key: 'curriculum', label: 'Curriculum', icon: 'book-open' },
    { key: 'reference', label: 'Reference', icon: 'layers' },
    { key: 'exams', label: 'Exams', icon: 'clipboard' },
    { key: 'announcements', label: 'Announcements', icon: 'message' },
  ] as const;

  newCourse: any = { slug: '', title: '', subtitle: '', description: '', course_type: 'core', level_id: null, icon: 'book-open', accent: '#a33a34', duration_hours: 10, is_published: true };
  newModuleTitle = '';
  newLesson: any = { module_id: null, title: '', slug: '', lesson_type: 'mixed' };
  newVocab: any = { simplified: '', traditional: '', pinyin: '', hsk_level: 1, category: 'Everyday life', part_of_speech: 'noun', en: '', id: '' };
  newGrammar: any = { title: '', title_zh: '', level: 1, structure: '', explanation: '' };
  newExam: any = { slug: '', title: '', exam_type: 'HSK', framework: 'HSK 3.0', level: 1, duration_minutes: 40, total_points: 100, pass_score: 60, description: '' };
  newAnnouncement: any = { title: '', body: '', audience: 'all' };
  newQuestion: any = { section: 'Reading', question_type: 'multiple_choice', prompt: '', payload: '{"options":[]}', answer: '{"value":"A"}', explanation: '', points: 5, sort_order: 0 };

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const [stats, aiStatus, users, courses, levels, vocabulary, grammar, exams, announcements] = await Promise.all([
        firstValueFrom(this.api.get<any>('/admin/stats')),
        firstValueFrom(this.api.get<any>('/ai/status')),
        firstValueFrom(this.api.get<any[]>('/admin/users')),
        firstValueFrom(this.api.get<any[]>('/admin/courses')),
        firstValueFrom(this.api.get<Level[]>('/levels')),
        firstValueFrom(this.api.get<any[]>('/admin/vocabulary')),
        firstValueFrom(this.api.get<any[]>('/admin/grammar')),
        firstValueFrom(this.api.get<any[]>('/admin/exams')),
        firstValueFrom(this.api.get<any[]>('/admin/announcements')),
      ]);
      this.stats.set(stats);
      this.aiStatus.set(aiStatus);
      this.users.set(users);
      this.filteredUsers.set(users);
      this.courses.set(courses);
      this.levels.set(levels);
      this.vocabulary.set(vocabulary);
      this.grammar.set(grammar);
      this.exams.set(exams);
      this.announcements.set(announcements);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  inventoryPercent(value: number, target: number): number {
    return Math.min(100, Math.round((value / target) * 100));
  }

  filterUsers(): void {
    const needle = this.userSearch().toLowerCase().trim();
    this.filteredUsers.set(
      needle
        ? this.users().filter((row) => `${row.full_name} ${row.email}`.toLowerCase().includes(needle))
        : this.users()
    );
  }

  async saveUser(row: any): Promise<void> {
    try {
      await firstValueFrom(this.api.patch(`/admin/users/${row.id}`, { role: row.role, is_active: row.is_active }));
      this.toast.success('User updated.');
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  async createCourse(): Promise<void> {
    this.creatingCourse.set(true);
    try {
      await firstValueFrom(this.api.post('/admin/courses', this.newCourse));
      this.toast.success('Course created.');
      this.courseFormOpen.set(false);
      this.courses.set(await firstValueFrom(this.api.get<any[]>('/admin/courses')));
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.creatingCourse.set(false);
    }
  }

  async deleteCourse(course: any): Promise<void> {
    if (!confirm(`Delete ${course.title}? This also removes its modules and lessons.`)) return;
    try {
      await firstValueFrom(this.api.delete(`/admin/courses/${course.id}`));
      this.courses.update((items) => items.filter((item) => item.id !== course.id));
      if (this.managedCourse()?.id === course.id) this.managedCourse.set(null);
      this.toast.success('Course deleted.');
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  async manageCourse(course: any): Promise<void> {
    this.managedCourse.set(course);
    await this.refreshCourseDetail(course);
  }

  private async refreshCourseDetail(course: any): Promise<void> {
    try {
      const detail = await firstValueFrom(this.api.get<Course>(`/courses/${course.slug}`));
      this.modules.set(detail.modules ?? []);
      this.adminLessons.set(await firstValueFrom(this.api.get<any[]>('/admin/lessons', { course_id: course.id })));
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  async createModule(): Promise<void> {
    const course = this.managedCourse();
    if (!course || !this.newModuleTitle.trim()) return;
    try {
      await firstValueFrom(this.api.post('/admin/modules', { course_id: course.id, title: this.newModuleTitle, description: '', sort_order: this.modules().length }));
      this.newModuleTitle = '';
      await this.refreshCourseDetail(course);
      this.toast.success('Module added.');
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  async createLesson(): Promise<void> {
    const course = this.managedCourse();
    if (!course || !this.newLesson.module_id) return;
    try {
      await firstValueFrom(this.api.post('/admin/lessons', {
        ...this.newLesson,
        slug: this.newLesson.slug || `lesson-${Date.now()}`,
        summary: '',
        content: { objectives: [], blocks: [] },
        duration_minutes: 15,
        xp_reward: 20,
        sort_order: this.adminLessons().length,
        is_published: true,
      }));
      this.newLesson = { module_id: null, title: '', slug: '', lesson_type: 'mixed' };
      await this.refreshCourseDetail(course);
      this.toast.success('Lesson added.');
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  async saveLesson(lesson: any): Promise<void> {
    try {
      await firstValueFrom(this.api.patch(`/admin/lessons/${lesson.id}`, { title: lesson.title, is_published: lesson.is_published }));
      this.toast.success('Lesson saved.');
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  editLesson(lesson: any): void {
    this.editingLesson.set({ ...lesson });
    this.lessonContentDraft = JSON.stringify(lesson.content ?? { objectives: [], blocks: [] }, null, 2);
  }

  async saveLessonContent(): Promise<void> {
    const lesson = this.editingLesson();
    if (!lesson) return;
    let content: any;
    try {
      content = JSON.parse(this.lessonContentDraft || '{}');
    } catch {
      this.toast.error('Content is not valid JSON. Fix the syntax before saving.');
      return;
    }
    this.savingLesson.set(true);
    try {
      await firstValueFrom(this.api.patch(`/admin/lessons/${lesson.id}`, {
        title: lesson.title,
        title_zh: lesson.title_zh,
        summary: lesson.summary,
        lesson_type: lesson.lesson_type,
        duration_minutes: Number(lesson.duration_minutes),
        xp_reward: Number(lesson.xp_reward),
        is_published: lesson.is_published,
        content,
      }));
      this.toast.success('Lesson content saved.');
      this.editingLesson.set(null);
      const course = this.managedCourse();
      if (course) await this.refreshCourseDetail(course);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.savingLesson.set(false);
    }
  }

  async deleteLesson(lesson: any): Promise<void> {
    if (!confirm(`Delete lesson “${lesson.title}”?`)) return;
    try {
      await firstValueFrom(this.api.delete(`/admin/lessons/${lesson.id}`));
      const course = this.managedCourse();
      if (course) await this.refreshCourseDetail(course);
      this.toast.success('Lesson deleted.');
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  searchVocab(): void {
    clearTimeout(this.vocabSearchTimer);
    this.vocabSearchTimer = setTimeout(async () => {
      try {
        this.vocabulary.set(await firstValueFrom(this.api.get<any[]>('/admin/vocabulary', { search: this.vocabSearch })));
      } catch (error) {
        this.toast.error(errorMessage(error));
      }
    }, 280);
  }

  async createVocab(): Promise<void> {
    if (!this.newVocab.simplified || !this.newVocab.pinyin) {
      this.toast.error('Simplified Hanzi and Pinyin are required.');
      return;
    }
    try {
      await firstValueFrom(this.api.post('/admin/vocabulary', {
        simplified: this.newVocab.simplified,
        traditional: this.newVocab.traditional || this.newVocab.simplified,
        pinyin: this.newVocab.pinyin,
        meanings: { en: this.newVocab.en, id: this.newVocab.id },
        hsk_level: Number(this.newVocab.hsk_level),
        category: this.newVocab.category,
        part_of_speech: this.newVocab.part_of_speech,
        examples: [],
      }));
      this.toast.success('Vocabulary entry added.');
      this.newVocab = { simplified: '', traditional: '', pinyin: '', hsk_level: 1, category: 'Everyday life', part_of_speech: 'noun', en: '', id: '' };
      this.vocabulary.set(await firstValueFrom(this.api.get<any[]>('/admin/vocabulary')));
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  async deleteVocab(word: any): Promise<void> {
    if (!confirm(`Delete ${word.simplified}?`)) return;
    try {
      await firstValueFrom(this.api.delete(`/admin/vocabulary/${word.id}`));
      this.vocabulary.update((items) => items.filter((item) => item.id !== word.id));
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  async createGrammar(): Promise<void> {
    try {
      await firstValueFrom(this.api.post('/admin/grammar', {
        ...this.newGrammar,
        examples: [],
        common_mistakes: [],
      }));
      this.toast.success('Grammar point added.');
      this.newGrammar = { title: '', title_zh: '', level: 1, structure: '', explanation: '' };
      this.grammar.set(await firstValueFrom(this.api.get<any[]>('/admin/grammar')));
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  async deleteGrammar(point: any): Promise<void> {
    try {
      await firstValueFrom(this.api.delete(`/admin/grammar/${point.id}`));
      this.grammar.update((items) => items.filter((item) => item.id !== point.id));
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  async createExam(): Promise<void> {
    try {
      await firstValueFrom(this.api.post('/admin/exams', { ...this.newExam, sections: [] }));
      this.toast.success('Examination created.');
      this.examFormOpen.set(false);
      this.exams.set(await firstValueFrom(this.api.get<any[]>('/admin/exams')));
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  async deleteExam(exam: any): Promise<void> {
    if (!confirm(`Delete ${exam.title} and its questions?`)) return;
    try {
      await firstValueFrom(this.api.delete(`/admin/exams/${exam.id}`));
      this.exams.update((items) => items.filter((item) => item.id !== exam.id));
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  async openQuestions(exam: any): Promise<void> {
    this.questionExam.set(exam);
    this.questionFormOpen.set(false);
    await this.loadQuestions(exam.id);
  }

  private async loadQuestions(examId: number): Promise<void> {
    try {
      this.questions.set(await firstValueFrom(this.api.get<any[]>(`/admin/exams/${examId}/questions`)));
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  closeQuestions(): void {
    this.questionExam.set(null);
    this.questions.set([]);
  }

  async createQuestion(): Promise<void> {
    const exam = this.questionExam();
    if (!exam) return;
    try {
      const payload = JSON.parse(this.newQuestion.payload || '{}');
      const answer = JSON.parse(this.newQuestion.answer || '{}');
      await firstValueFrom(this.api.post(`/admin/exams/${exam.id}/questions`, {
        section: this.newQuestion.section,
        question_type: this.newQuestion.question_type,
        prompt: this.newQuestion.prompt,
        payload,
        answer,
        explanation: this.newQuestion.explanation,
        points: Number(this.newQuestion.points),
        sort_order: Number(this.newQuestion.sort_order),
      }));
      this.toast.success('Question added.');
      this.questionFormOpen.set(false);
      await this.loadQuestions(exam.id);
    } catch (error: any) {
      this.toast.error(error instanceof SyntaxError ? 'Payload or answer is not valid JSON.' : errorMessage(error));
    }
  }

  async deleteQuestion(question: any): Promise<void> {
    try {
      await firstValueFrom(this.api.delete(`/admin/questions/${question.id}`));
      this.questions.update((items) => items.filter((item) => item.id !== question.id));
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  async createAnnouncement(): Promise<void> {
    if (!this.newAnnouncement.title || !this.newAnnouncement.body) {
      this.toast.error('Title and body are required.');
      return;
    }
    try {
      await firstValueFrom(this.api.post('/admin/announcements', this.newAnnouncement));
      this.newAnnouncement = { title: '', body: '', audience: 'all' };
      this.announcements.set(await firstValueFrom(this.api.get<any[]>('/admin/announcements')));
      this.toast.success('Announcement published.');
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  async toggleAnnouncement(item: any): Promise<void> {
    try {
      await firstValueFrom(this.api.patch(`/admin/announcements/${item.id}`, { is_active: !item.is_active }));
      this.announcements.update((items) => items.map((row) => (row.id === item.id ? { ...row, is_active: !row.is_active } : row)));
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  async deleteAnnouncement(item: any): Promise<void> {
    try {
      await firstValueFrom(this.api.delete(`/admin/announcements/${item.id}`));
      this.announcements.update((items) => items.filter((row) => row.id !== item.id));
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }
}
