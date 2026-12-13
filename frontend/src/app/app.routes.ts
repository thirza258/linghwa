import { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard, staffGuard } from './core/guards';
import { LocaleGuard } from './core/locale.guard';

const appRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/landing/landing.page').then((m) => m.LandingPage),
    title: 'Mandarin Academy — Learn Chinese, Master Exams',
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
    title: 'Sign in · Mandarin Academy',
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage),
    title: 'Create account · Mandarin Academy',
  },
  {
    path: 'exams/:slug/take/:attemptId',
    loadComponent: () =>
      import('./features/exams/exam-session.page').then((m) => m.ExamSessionPage),
    title: 'Examination in progress · Mandarin Academy',
  },
  {
    path: '',
    loadComponent: () => import('./features/shell/shell.component').then((m) => m.ShellComponent),
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
        title: 'Dashboard · Mandarin Academy',
      },
      {
        path: 'paths',
        loadComponent: () => import('./features/paths/paths.page').then((m) => m.PathsPage),
        title: 'Learning paths · Mandarin Academy',
      },
      {
        path: 'courses',
        loadComponent: () => import('./features/courses/courses.page').then((m) => m.CoursesPage),
        title: 'Courses · Mandarin Academy',
      },
      {
        path: 'courses/:slug',
        loadComponent: () =>
          import('./features/courses/course-detail.page').then((m) => m.CourseDetailPage),
        title: 'Course · Mandarin Academy',
      },
      {
        path: 'lessons/:id',
        loadComponent: () => import('./features/lesson/lesson.page').then((m) => m.LessonPage),
        title: 'Lesson · Mandarin Academy',
      },
      {
        path: 'vocabulary',
        loadComponent: () =>
          import('./features/vocabulary/vocabulary.page').then((m) => m.VocabularyPage),
        title: 'Vocabulary · Mandarin Academy',
      },
      {
        path: 'dictionary',
        loadComponent: () =>
          import('./features/dictionary/dictionary.page').then((m) => m.DictionaryPage),
        title: 'Dictionary · Mandarin Academy',
      },
      {
        path: 'grammar',
        loadComponent: () => import('./features/grammar/grammar.page').then((m) => m.GrammarPage),
        title: 'Grammar academy · Mandarin Academy',
      },
      {
        path: 'grammar/:id',
        loadComponent: () =>
          import('./features/grammar/grammar-detail.page').then((m) => m.GrammarDetailPage),
        title: 'Grammar point · Mandarin Academy',
      },
      {
        path: 'characters',
        loadComponent: () =>
          import('./features/characters/characters.page').then((m) => m.CharactersPage),
        title: 'Character academy · Mandarin Academy',
      },
      {
        path: 'characters/:character',
        loadComponent: () =>
          import('./features/characters/character-detail.page').then((m) => m.CharacterDetailPage),
        title: 'Character · Mandarin Academy',
      },
      {
        path: 'pronunciation',
        loadComponent: () =>
          import('./features/pronunciation/pronunciation.page').then((m) => m.PronunciationPage),
        title: 'Pronunciation academy · Mandarin Academy',
      },
      {
        path: 'listening',
        loadComponent: () =>
          import('./features/listening/listening.page').then((m) => m.ListeningPage),
        title: 'Listening academy · Mandarin Academy',
      },
      {
        path: 'speaking',
        loadComponent: () =>
          import('./features/speaking/speaking.page').then((m) => m.SpeakingPage),
        title: 'Speaking academy · Mandarin Academy',
      },
      {
        path: 'reading',
        loadComponent: () => import('./features/reading/reading.page').then((m) => m.ReadingPage),
        title: 'Reading academy · Mandarin Academy',
      },
      {
        path: 'writing',
        loadComponent: () => import('./features/writing/writing.page').then((m) => m.WritingPage),
        title: 'Writing academy · Mandarin Academy',
      },
      {
        path: 'tutor',
        loadComponent: () => import('./features/tutor/tutor.page').then((m) => m.TutorPage),
        title: 'AI Mandarin tutor · Mandarin Academy',
      },
      {
        path: 'translation',
        loadComponent: () =>
          import('./features/translation/translation.page').then((m) => m.TranslationPage),
        title: 'Translation lab · Mandarin Academy',
      },
      {
        path: 'exams',
        loadComponent: () => import('./features/exams/exams.page').then((m) => m.ExamsPage),
        title: 'Exam lab · Mandarin Academy',
      },
      {
        path: 'exams/:slug',
        loadComponent: () =>
          import('./features/exams/exam-detail.page').then((m) => m.ExamDetailPage),
        title: 'Examination briefing · Mandarin Academy',
      },
      {
        path: 'progress',
        canActivate: [authGuard],
        loadComponent: () => import('./features/progress/progress.page').then((m) => m.ProgressPage),
        title: 'My progress · Mandarin Academy',
      },
      {
        path: 'leaderboard',
        loadComponent: () =>
          import('./features/leaderboard/leaderboard.page').then((m) => m.LeaderboardPage),
        title: 'Leaderboard · Mandarin Academy',
      },
      {
        path: 'settings',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/settings/settings.page').then((m) => m.SettingsPage),
        title: 'Settings · Mandarin Academy',
      },
      {
        path: 'teacher',
        canActivate: [staffGuard],
        loadComponent: () => import('./features/teacher/teacher.page').then((m) => m.TeacherPage),
        title: 'Teacher studio · Mandarin Academy',
      },
      {
        path: 'admin',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/admin/admin.page').then((m) => m.AdminPage),
        title: 'Admin · Mandarin Academy',
      },
    ],
  },
  {
    path: '**',
    loadComponent: () => import('./features/not-found.page').then((m) => m.NotFoundPage),
    title: 'Page not found · Mandarin Academy',
  },
];

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [LocaleGuard],
  },
  {
    path: ':locale',
    canActivate: [LocaleGuard],
    children: appRoutes,
  },
];
