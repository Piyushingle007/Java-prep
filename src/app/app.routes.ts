import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
    title: 'Dashboard — Core Java Interview Studio',
  },
  {
    path: 'modules/:moduleSlug',
    loadComponent: () =>
      import('./features/module/module.page').then((m) => m.ModulePage),
    title: 'Module Catalog — Core Java Interview Studio',
  },
  {
    path: 'notes/:slug',
    loadComponent: () =>
      import('./features/note/note.page').then((m) => m.NotePage),
    title: 'Topic Guide — Core Java Interview Studio',
  },
  {
    path: 'meta/:slug',
    loadComponent: () =>
      import('./features/meta/meta.page').then((m) => m.MetaPage),
    title: 'Reference Guide — Core Java Interview Studio',
  },
  {
    path: 'interview',
    loadComponent: () =>
      import('./features/interview/interview.page').then((m) => m.InterviewPage),
    title: 'Interview Flashcards — Core Java Interview Studio',
  },
  {
    path: 'quiz',
    loadComponent: () =>
      import('./features/quiz/quiz.page').then((m) => m.QuizPage),
    title: 'Quiz Mode — Core Java Interview Studio',
  },
  {
    path: 'revision',
    loadComponent: () =>
      import('./features/revision/revision.page').then((m) => m.RevisionPage),
    title: 'Revision Cheat Sheet — Core Java Interview Studio',
  },
  {
    path: 'study-plan',
    loadComponent: () =>
      import('./features/study-plan/study-plan.page').then((m) => m.StudyPlanPage),
    title: 'Study Plan & Coverage — Core Java Interview Studio',
  },
  {
    path: 'examples',
    loadComponent: () =>
      import('./features/examples/examples.page').then((m) => m.ExamplesPage),
    title: 'Runnable Java Examples — Core Java Interview Studio',
  },
  {
    path: 'examples/:slug',
    loadComponent: () =>
      import('./features/examples/examples.page').then((m) => m.ExamplesPage),
    title: 'Java Example Viewer — Core Java Interview Studio',
  },
  {
    path: 'bookmarks',
    loadComponent: () =>
      import('./features/bookmarks/bookmarks.page').then((m) => m.BookmarksPage),
    title: 'Bookmarks & Weak List — Core Java Interview Studio',
  },
  {
    path: 'settings',
    loadComponent: () =>
      import('./features/settings/settings.page').then((m) => m.SettingsPage),
    title: 'Settings — Core Java Interview Studio',
  },
  {
    path: '**',
    redirectTo: '',
  },
];
