/*
 * Mandarin Academy agent discovery manifest.
 *
 * This is not a formal crawler standard. It is a small, public, machine-readable
 * description of the site for agents that discover root-level manifests.
 * It exposes no credentials, private learner data, or internal endpoints.
 */
(function (root) {
  'use strict';

  var configuredOrigin = 'https://linghwa.nevatal.id';
  var liveOrigin =
    typeof window !== 'undefined' && window.location && window.location.origin
      ? window.location.origin
      : configuredOrigin;

  var manifest = {
    schema: 'mandarin-academy/agent-manifest@1',
    name: 'Mandarin Academy',
    description:
      'Curriculum-first Mandarin learning platform: HSK 1–9, pronunciation, characters, vocabulary, grammar, listening, speaking, reading, writing, and mock examinations.',
    type: 'education',
    canonical: liveOrigin + '/',
    version: '1.0.0',
    updated: '2026-12-12',
    languages: ['en', 'zh-Hans', 'zh-Hant', 'id'],
    discovery: {
      sitemap: liveOrigin + '/sitemap.xml',
      robots: liveOrigin + '/robots.txt',
      llms: liveOrigin + '/llms.txt'
    },
    api: {
      documentation: liveOrigin + '/api/docs',
      openapi: liveOrigin + '/api/openapi.json',
      health: liveOrigin + '/api/health'
    },
    publicRoutes: ['/', '/login', '/register'],
    capabilities: [
      'HSK Foundations and HSK 1–9 curriculum',
      'Pinyin, tones, character stroke order, and handwriting quizzes',
      'Vocabulary with spaced repetition',
      'Grammar, listening, speaking, reading, writing, and translation practice',
      'Timed mock examinations with server-side grading and analytics',
      'AI tutor with optional OpenAI-compatible provider'
    ],
    authentication: {
      type: 'JWT bearer',
      login: liveOrigin + '/api/auth/login',
      registration: liveOrigin + '/api/auth/register'
    },
    publicPolicy: {
      indexing: 'Public landing, login, and registration pages are indexable. Authenticated learning routes are not.',
      examContent: 'Demonstration item bank; not official HSK, HSKK, BCT, YCT, TOCFL, or CTCSOL material.',
      aiContent: 'AI feedback is supplementary and is not reviewed official curriculum.'
    }
  };

  if (typeof window !== 'undefined') {
    window.MandarinAcademyAgent = Object.freeze(manifest);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = manifest;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
