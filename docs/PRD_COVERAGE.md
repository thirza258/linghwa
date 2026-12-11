# PRD implementation coverage

This document is intentionally blunt. The supplied PRD describes a multi-phase commercial LMS. This repository implements a **functional, production-shaped vertical slice** with broad coverage of the learning core, exam lab, AI seam, and management surfaces. It does not pretend that demo content or transcript-based speech scoring is academically or commercially complete.

## Phase 1 — Platform foundation

| Requirement | Status | Notes |
|---|---|---|
| Authentication, JWT, profiles | Implemented | Register, login, session restore, profile update, roles. |
| Curriculum and course management | Implemented | Versioned HSK 3.0/2.0 records; courses → modules → lessons; admin CRUD. |
| HSK 1–9 structure | Implemented | Foundations + HSK 1–9 levels, 20 courses, 180 generated lessons. |
| Lesson player | Implemented | Content blocks, dialogue, vocabulary, grammar, objectives, exercises. |
| Vocabulary database | Implemented | 114 curated words, HSK/category metadata, examples, dictionary search. |
| Grammar academy | Implemented | 30 references with structure, usage, avoidance, mistakes, comparisons. |
| Exercise engine | Implemented | Multiple choice, fill blank, word order, matching, listening, dictation, translation, ordering, speaking, writing, cloze, correction, tone ID. |
| Student dashboard | Implemented | Progress, streaks, XP, weekly chart, reviews, readiness, announcements. |
| Admin content authoring | Implemented | Courses, modules, lessons, vocabulary, grammar, exams/questions, announcements. |
| Alembic migrations | Not implemented | Tables are created at startup; production should add migrations. |

## Phase 2 — Language learning engine

| Requirement | Status | Notes |
|---|---|---|
| Pinyin chart and tone system | Implemented | 21 initials, 36 finals, tone contours, tone pairs, minimal pairs. |
| Pronunciation assessment | Partial | Recording/playback works; scoring compares browser speech-recognition transcript, not acoustic tones. Tone score is explicitly `null`. |
| Character academy | Implemented | Radicals, decomposition, etymology, examples, Similar-character guidance, offline stroke data, Hanzi Writer quiz. |
| Handwriting recognition | Partial | Stroke-order quiz via Hanzi Writer; no free-form handwriting-to-character recognizer. |
| Listening academy | Implemented | Drills from curriculum, slow/replay, transcripts, explanations, shadowing recorder. |
| Native speaker audio | Not implemented | Browser TTS is used and disclosed; replace with licensed recordings. |
| Reading academy | Implemented | Graded passages, pinyin/translation toggles, greedy dictionary token lookup, comprehension. |
| Writing academy | Implemented | Prompts, exam templates, drafts, local rubric or model evaluation, history. |
| Spaced repetition | Implemented | FSRS-inspired scheduler with stability, difficulty, retrievability, lapses, ratings. |
| Audio recording/playback | Implemented | MediaRecorder + HTML audio, upload validation, speaking journal. |

## Phase 3 — Examination platform

| Requirement | Status | Notes |
|---|---|---|
| HSK 1–9 mock exams | Implemented | HSK 3.0 levels 1–9, with a level-aware advanced bank for 5–9. Demo item bank, not official papers. |
| HSK 2.0 legacy support | Implemented | Separate framework and mock exams for levels 1–6. |
| HSKK | Implemented | Beginner/intermediate/advanced speaking mocks; provisional transcript scoring only. |
| BCT, YCT, TOCFL, CTCSOL | Implemented | Dedicated demonstration banks for each format, including traditional-character TOCFL items and CTCSOL pedagogy. |
| Exam simulator | Implemented | Full-screen, countdown, palette, flagging, autosave, auto-submit, exit confirmation, review. |
| Automatic grading | Implemented | Type-aware grading; speaking/short-answer uses text similarity and flags the limitation. |
| Answer explanations | Implemented | Every seeded question has an explanation. |
| Exam analytics | Implemented | Section scores, history, average, change, skill profile. |
| Anti-cheating / proctoring | Not implemented | Authentication and ownership checks only; no lockdown browser, proctoring, or item exposure controls. |
| Item-bank calibration | Not implemented | Items are demo-scale and not psychometrically calibrated. |

## Phase 4 — AI integration

| Requirement | Status | Notes |
|---|---|---|
| Conversational tutor | Implemented | Optional OpenAI-compatible provider; deterministic local coach fallback with level-aware prompts. |
| Grammar explainer | Implemented | Tutor modes and suggestions. |
| Vocabulary assistant | Implemented | Tutor can explain words; dictionary is separate. |
| Writing evaluator | Implemented | Model-backed when configured; deterministic rubric otherwise, with explicit labels. |
| Speaking partner | Implemented | Scenario role-play, speech recognition to text, optional recording upload. |
| Pronunciation assessment | Partial | Text alignment only, no acoustic phoneme/tone model. |
| Personalized context | Partial | The request includes HSK level and the UI shows learner context; prior mistakes/exam history are not automatically injected into every prompt. |
| Learning-path generator | Implemented | Transparent curriculum/capacity arithmetic, not opaque AI. |
| Provider cost/usage dashboard | Partial | UI shows provider status and caps; no billing/usage ledger. |
| AI content review workflow | Not implemented | No editorial approval queue for AI-generated course material. |

## Phase 5 — Advanced ecosystem

| Requirement | Status | Notes |
|---|---|---|
| Practical courses | Implemented | 10 tracks: survival, travel, business, academic, technology, work, culture, slang, news, literature. |
| Media learning | Partial | Graded texts and practical tracks; no licensed podcasts/video library. |
| Immersion mode | Not implemented | No Mandarin-only interface mode. |
| Translation/comparison lab | Implemented | Curated explanatory corpus with literal/natural/register/script comparisons. |
| Teacher dashboard | Implemented | Cohort, at-risk flags, writing review, speaking transcripts. |
| Learning groups | Not implemented | No group/class membership model. |
| Certificates | Not implemented | Achievement display only. |
| Subscription system | Partial | Plans are modelled and shown; no payment provider, entitlements, or invoicing. |
| PWA | Partial | Manifest and mobile metadata; no offline service worker. |
| Notification/reminders | Not implemented | Preferences are present in profile JSON but no delivery worker. |
| Redis/Celery/S3/pgvector/FTS/Grafana | Not implemented | PostgreSQL is used; current search is in-process/ILIKE. See production path below. |

## Cross-cutting acceptance criteria

| Criterion | Status |
|---|---|
| Lessons can be completed and progress persisted | Yes |
| Exercise validation works for supported types | Yes, covered by tests |
| Exam timer, autosave, submission, explanations work | Yes, covered by API and browser tests |
| Audio record/playback works in supported browsers | Yes; permissions/format-dependent |
| Admin can manage core content without code | Yes for courses/modules/lessons/vocabulary/grammar/exams/questions/announcements |
| Simplified and Traditional handled | Yes in DB/UI; not every display path swaps global script |
| RBAC and ownership checks | Yes |
| Input validation, upload limits, headers, basic rate limit | Yes |
| CI/CD, database backup/recovery | Not included; Docker health checks only |
| Full accessibility audit | Not performed |
| Academic review of all content | Not performed; required before publication |

## Recommended next steps to production

1. Add Alembic migrations and content import/versioning jobs.
2. Replace browser speech with licensed native audio and an acoustic pronunciation model; store recordings behind signed URLs.
3. Add a calibrated, reviewed item bank per specification with blueprint and exposure controls.
4. Introduce Redis/Celery for AI, audio processing, analytics, reminders, and rate limiting; move uploads to S3/MinIO.
5. Add PostgreSQL FTS/pgvector and a dedicated search index.
6. Add subscription/payment integration and entitlement enforcement.
7. Add audit logging, anti-cheating/proctoring, backup/restore drills, Prometheus/Grafana, and CI/CD.
8. Complete an accessibility audit, security review, academic review, and editorial workflow for AI-generated content.
