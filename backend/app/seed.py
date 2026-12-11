from __future__ import annotations

import random
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from .content import (
    CHARACTERS,
    EXAM_SPECS,
    GRAMMAR,
    LESSON_TITLES,
    LEVELS,
    PRACTICAL_COURSES,
    RADICALS,
    READING_PASSAGES,
    VOCABULARY,
    WRITING_PROMPTS,
    exam_questions,
)
from .models import (
    AIConversation,
    Achievement,
    Announcement,
    ChineseCharacter,
    Course,
    CurriculumVersion,
    Enrollment,
    ExamAttempt,
    Examination,
    Exercise,
    GrammarPoint,
    LearningProgress,
    Lesson,
    Module,
    ProficiencyLevel,
    Question,
    Radical,
    ReadingPassage,
    StudentProfile,
    StudyEvent,
    User,
    UserAchievement,
    Vocabulary,
    VocabularyReview,
    WritingPrompt,
    WritingSubmission,
)
from .security import hash_password


def _dialogue(level: int) -> list[dict[str, str]]:
    if level <= 1:
        return [
            {"speaker": "A", "zh": "你好！你叫什么名字？", "pinyin": "Nǐ hǎo! Nǐ jiào shénme míngzi?", "en": "Hello! What is your name?"},
            {"speaker": "B", "zh": "我叫林安。你呢？", "pinyin": "Wǒ jiào Lín Ān. Nǐ ne?", "en": "My name is Lin An. And you?"},
            {"speaker": "A", "zh": "我叫王明。很高兴认识你。", "pinyin": "Wǒ jiào Wáng Míng. Hěn gāoxìng rènshi nǐ.", "en": "I am Wang Ming. Nice to meet you."},
        ]
    if level <= 3:
        return [
            {"speaker": "A", "zh": "你周末有什么计划？", "pinyin": "Nǐ zhōumò yǒu shénme jìhuà?", "en": "What are your plans for the weekend?"},
            {"speaker": "B", "zh": "我想去杭州旅行，听说西湖很美。", "pinyin": "Wǒ xiǎng qù Hángzhōu lǚxíng, tīngshuō Xīhú hěn měi.", "en": "I want to travel to Hangzhou; I hear West Lake is beautiful."},
            {"speaker": "A", "zh": "我也去过，虽然人很多，但是很值得。", "pinyin": "Wǒ yě qù guo, suīrán rén hěn duō, dànshì hěn zhídé.", "en": "I have been too. Although it is crowded, it is worth it."},
        ]
    if level <= 5:
        return [
            {"speaker": "A", "zh": "这份报告指出了市场竞争的新趋势。", "pinyin": "Zhè fèn bàogào zhǐchū le shìchǎng jìngzhēng de xīn qūshì.", "en": "This report identifies a new trend in market competition."},
            {"speaker": "B", "zh": "然而，数据仍然不足，因此结论需要谨慎。", "pinyin": "Rán'ér, shùjù réngrán bùzú, yīncǐ jiélùn xūyào jǐnshèn.", "en": "However, the data is still insufficient, so the conclusion must be cautious."},
            {"speaker": "A", "zh": "我们可以先做一个小规模试验，再决定是否推广。", "pinyin": "Wǒmen kěyǐ xiān zuò yí gè xiǎo guīmó shìyàn, zài juédìng shìfǒu tuīguǎng.", "en": "We can run a small-scale trial first, then decide whether to scale up."},
        ]
    return [
        {"speaker": "A", "zh": "这项研究之所以受到关注，是因为它重新界定了问题的范围。", "pinyin": "Zhè xiàng yánjiū zhī suǒyǐ shòudào guānzhù, shì yīnwèi tā chóngxīn jièdìng le wèntí de fànwéi.", "en": "This research draws attention because it redefines the scope of the question."},
        {"speaker": "B", "zh": "换言之，真正的贡献不在于结论，而在于方法论上的转向。", "pinyin": "Huànyán zhī, zhēnzhèng de gòngxiàn bú zàiyú jiélùn, ér zàiyú fāngfǎlùn shang de zhuǎnxiàng.", "en": "In other words, the real contribution lies not in the conclusion but in the methodological shift."},
        {"speaker": "A", "zh": "倘若后续研究能够验证这一点，其影响将超出本领域。", "pinyin": "Tǎngruò hòuxù yánjiū nénggòu yànzhèng zhè yì diǎn, qí yǐngxiǎng jiāng chāochū běn lǐngyù.", "en": "If follow-up research can verify this, its impact will extend beyond this field."},
    ]


def _lesson_content(level: int, title: str, lesson_type: str, vocab: list[Vocabulary]) -> dict:
    items = [
        {"zh": item.simplified, "pinyin": item.pinyin, "en": item.meanings.get("en", "")}
        for item in vocab[:4]
    ]
    objectives = [
        f"Use the core language of “{title}” in a short exchange.",
        "Recognise the target vocabulary in Hanzi and Pinyin.",
        "Produce one accurate sentence with the featured pattern.",
    ]
    if level >= 4:
        objectives.append("Distinguish formal register from conversational alternatives.")
    return {
        "objectives": objectives,
        "blocks": [
            {
                "type": "text",
                "title": "Why this lesson matters",
                "body": (
                    f"“{title}” builds a reusable communicative routine rather than a list of isolated words. "
                    "Read the dialogue once for meaning, then again for tone and rhythm."
                ),
            },
            {
                "type": "dialogue",
                "title": "Listen, shadow, then read",
                "lines": _dialogue(level),
            },
            {
                "type": "vocabulary",
                "title": "Core vocabulary",
                "items": items,
            },
            {
                "type": "grammar",
                "title": "Pattern to notice",
                "formula": "Subject + time + verb + object" if level < 3 else "Concession + 但是/然而 + qualification",
                "body": (
                    "Chinese word order is topic-first. Put the time expression before the verb, and place 也/都 after the subject."
                    if level < 3
                    else "At this level, connect clauses explicitly and signal the relationship between ideas. Keep the main claim visible before adding qualification."
                ),
            },
            {
                "type": "tip",
                "title": "Coach's note",
                "body": (
                    "Say the dialogue out loud at 70% speed. Mark every tone before you increase speed."
                    if level <= 2
                    else "Record one answer, listen back, and rewrite it more concisely. Naturalness usually comes from fewer words, not more."
                ),
            },
        ],
        "practice_prompt": (
            "Record a 30-second answer using at least two target words and the featured pattern."
            if lesson_type in {"speaking", "mixed"}
            else "Complete the exercises, then summarise the lesson in three Chinese sentences."
        ),
    }


def _shuffled_options(correct: str, distractors: list[str], seed: int) -> tuple[list[dict[str, str]], str]:
    rng = random.Random(seed)
    options = [correct, *distractors[:3]]
    rng.shuffle(options)
    keys = ["A", "B", "C", "D"]
    rendered = [{"key": key, "text": value} for key, value in zip(keys, options)]
    answer_key = next(item["key"] for item in rendered if item["text"] == correct)
    return rendered, answer_key


def _make_exercises(lesson: Lesson, level: int, index: int, level_vocab: list[Vocabulary]) -> list[Exercise]:
    if not level_vocab:
        return []
    rng = random.Random(lesson.id * 97 + index)
    v1 = level_vocab[index % len(level_vocab)]
    v2 = level_vocab[(index + 2) % len(level_vocab)]
    v3 = level_vocab[(index + 4) % len(level_vocab)]
    correct_meaning = str(v1.meanings.get("en", v1.pinyin))
    pool = [str(v.meanings.get("en", v.pinyin)) for v in level_vocab if v.id != v1.id]
    rng.shuffle(pool)
    options, answer_key = _shuffled_options(correct_meaning, pool, lesson.id + index)
    exercises = [
        Exercise(
            lesson_id=lesson.id,
            exercise_type="multiple_choice",
            prompt=f"“{v1.simplified}” ({v1.pinyin}) 是什么意思？",
            instructions="Choose the best English meaning.",
            payload={"options": options},
            answer={"value": answer_key},
            explanation=f"{v1.simplified} ({v1.pinyin}) means “{correct_meaning}”.",
            difficulty=min(5, max(1, level)),
            xp_reward=10,
            sort_order=1,
        )
    ]

    example = v1.examples[0]["zh"] if v1.examples else f"我喜欢{v1.simplified}。"
    if v1.simplified in example:
        sentence = example.replace(v1.simplified, "＿＿", 1)
        exercises.append(
            Exercise(
                lesson_id=lesson.id,
                exercise_type="fill_blank",
                prompt=sentence,
                instructions="Fill in the missing word.",
                payload={"sentence": sentence, "hint": f"{v1.pinyin} · {correct_meaning}"},
                answer={"values": [v1.simplified]},
                explanation=f"The complete sentence is: {example}",
                difficulty=min(5, max(1, level)),
                xp_reward=10,
                sort_order=2,
            )
        )
    else:
        exercises.append(
            Exercise(
                lesson_id=lesson.id,
                exercise_type="listening",
                prompt="听录音，选择你听到的词语。",
                instructions="The browser will read the Mandarin sentence aloud.",
                payload={
                    "audio_text": example,
                    "options": [
                        {"key": "A", "text": v1.simplified},
                        {"key": "B", "text": v2.simplified},
                        {"key": "C", "text": v3.simplified},
                        {"key": "D", "text": v1.traditional},
                    ],
                },
                answer={"value": "A"},
                explanation=f"The recording says: {example}",
                difficulty=min(5, max(1, level)),
                xp_reward=10,
                sort_order=2,
            )
        )

    if index % 3 == 0:
        pairs = {v1.simplified: v1.pinyin, v2.simplified: v2.pinyin, v3.simplified: v3.pinyin}
        exercises.append(
            Exercise(
                lesson_id=lesson.id,
                exercise_type="matching",
                prompt="Match each Hanzi with its Pinyin.",
                instructions="Select a Hanzi, then its Pinyin.",
                payload={
                    "left": list(pairs.keys()),
                    "right": list(pairs.values()),
                },
                answer={"pairs": pairs},
                explanation="Matching reinforces the sound-form link before meaning.",
                difficulty=min(5, max(1, level)),
                xp_reward=12,
                sort_order=3,
            )
        )
    elif index % 3 == 1:
        orders = [
            ["我", "每天", "学习", "中文"],
            ["他", "是", "我的", "朋友"],
            ["我们", "周末", "去", "杭州"],
            ["她", "喜欢", "喝", "中国茶"],
            ["虽然", "很", "累", "但是", "很", "开心"],
        ]
        correct_order = orders[rng.randrange(len(orders))]
        tokens = correct_order.copy()
        rng.shuffle(tokens)
        exercises.append(
            Exercise(
                lesson_id=lesson.id,
                exercise_type="word_order",
                prompt="Arrange the words into a correct Chinese sentence.",
                instructions="Tap the words in order.",
                payload={"tokens": tokens},
                answer={"order": correct_order},
                explanation=f"Correct order: {''.join(correct_order)}",
                difficulty=min(5, max(1, level)),
                xp_reward=12,
                sort_order=3,
            )
        )
    else:
        exercises.append(
            Exercise(
                lesson_id=lesson.id,
                exercise_type="listening",
                prompt="听句子，选择正确的英文意思。",
                instructions="Listen twice before answering.",
                payload={
                    "audio_text": example,
                    "options": _shuffled_options(correct_meaning, pool, lesson.id * 3)[0],
                },
                answer={"value": _shuffled_options(correct_meaning, pool, lesson.id * 3)[1]},
                explanation=f"The audio says: {example}",
                difficulty=min(5, max(1, level)),
                xp_reward=10,
                sort_order=3,
            )
        )
    return exercises


def seed_database(db: Session) -> None:
    if db.scalar(select(Course.id).limit(1)):
        return

    # Curriculum versions -----------------------------------------------------
    hsk30 = CurriculumVersion(
        name="HSK 3.0 (2021)",
        framework="HSK 3.0",
        description="Nine-level standards with integrated listening, speaking, reading, writing, and translation.",
    )
    hsk20 = CurriculumVersion(
        name="HSK 2.0 (legacy)",
        framework="HSK 2.0",
        description="Legacy six-level HSK framework retained for candidates taking older specifications.",
    )
    db.add_all([hsk30, hsk20])
    db.flush()

    levels: dict[int, ProficiencyLevel] = {}
    for meta in LEVELS:
        level = ProficiencyLevel(
            curriculum_id=hsk30.id,
            code=meta["code"],
            name=meta["name"],
            level_number=meta["level"],
            description=meta["description"],
            vocabulary_target=meta["vocabulary_target"],
            character_target=meta["character_target"],
            accent=meta["accent"],
        )
        db.add(level)
        levels[meta["level"]] = level
    db.flush()

    # Reference content -------------------------------------------------------
    vocab_rows: list[Vocabulary] = []
    for index, item in enumerate(VOCABULARY):
        vocab = Vocabulary(
            simplified=item["simplified"],
            traditional=item["traditional"],
            pinyin=item["pinyin"],
            meanings=item["meanings"],
            hsk_level=item["hsk_level"],
            category=item["category"],
            part_of_speech=item["part_of_speech"],
            measure_word=item["measure_word"],
            synonyms=[],
            antonyms=[],
            collocations=[],
            examples=item["examples"],
            frequency_rank=index + 1,
        )
        db.add(vocab)
        vocab_rows.append(vocab)
    db.flush()

    for radical in RADICALS:
        db.add(Radical(**radical))
    for char in CHARACTERS:
        db.add(ChineseCharacter(**char))
    for index, grammar in enumerate(GRAMMAR):
        db.add(GrammarPoint(**grammar, sort_order=index))
    for index, passage in enumerate(READING_PASSAGES):
        db.add(ReadingPassage(**passage, sort_order=index))
    for prompt in WRITING_PROMPTS:
        db.add(WritingPrompt(**prompt))

    # Core HSK ladder ---------------------------------------------------------
    for meta in LEVELS:
        level_number = meta["level"]
        course = Course(
            slug=f"hsk-{level_number}-core" if level_number else "foundations-core",
            title="Foundations Core" if level_number == 0 else f"HSK {level_number} Core Track",
            subtitle=meta["name"],
            description=meta["description"],
            course_type="core",
            level_id=levels[level_number].id,
            curriculum_id=hsk30.id,
            icon="book-open",
            accent=meta["accent"],
            duration_hours=8 + level_number * 2.5,
            tags=["HSK 3.0", "Core", "All skills"],
            sort_order=level_number,
        )
        db.add(course)
        db.flush()

        titles = LESSON_TITLES[level_number]
        module_specs = [
            ("Foundations", titles[0:4]),
            ("Interaction", titles[4:8]),
            ("Mastery & Assessment", titles[8:12]),
        ]
        lesson_index = 0
        for module_index, (module_title, module_lessons) in enumerate(module_specs):
            module = Module(
                course_id=course.id,
                title=module_title,
                description=f"{module_title} for {meta['name']}.",
                sort_order=module_index,
                is_assessment=module_index == 2,
            )
            db.add(module)
            db.flush()
            for title in module_lessons:
                lesson_type = ["mixed", "vocabulary", "grammar", "listening", "reading", "writing", "speaking"][lesson_index % 7]
                level_vocab = [v for v in vocab_rows if abs(v.hsk_level - min(level_number, 6)) <= 1]
                if not level_vocab:
                    level_vocab = vocab_rows
                lesson = Lesson(
                    module_id=module.id,
                    slug=f"{course.slug}-{lesson_index + 1}",
                    title=title,
                    title_zh=f"{'第' + str(lesson_index + 1) + '课' if level_number < 6 else '第' + str(lesson_index + 1) + '讲'}",
                    lesson_type=lesson_type,
                    summary=f"A {meta['name']} lesson on {title.lower()} with vocabulary, guided practice, and feedback.",
                    content=_lesson_content(level_number, title, lesson_type, level_vocab),
                    duration_minutes=12 + level_number,
                    xp_reward=15 + level_number * 3,
                    sort_order=lesson_index,
                    prerequisite_ids=[],
                )
                db.add(lesson)
                db.flush()
                db.add_all(_make_exercises(lesson, level_number, lesson_index, level_vocab))
                lesson_index += 1
        course.lesson_count = lesson_index

    # Practical courses -------------------------------------------------------
    for order, spec in enumerate(PRACTICAL_COURSES):
        course = Course(
            slug=spec["slug"],
            title=spec["title"],
            subtitle=spec["subtitle"],
            description=(
                f"{spec['subtitle']} This practical track combines listening, speaking, reading, and applied tasks "
                "with a checkpoint assessment."
            ),
            course_type="practical",
            level_id=levels[spec["level"]].id,
            curriculum_id=hsk30.id,
            icon=spec["icon"],
            accent=spec["accent"],
            duration_hours=6.0,
            tags=spec["tags"],
            sort_order=20 + order,
        )
        db.add(course)
        db.flush()
        for module_index, module_title in enumerate(["Practical Foundations", "Applied Communication"]):
            module = Module(
                course_id=course.id,
                title=module_title,
                description=f"{module_title} for {spec['title']}.",
                sort_order=module_index,
                is_assessment=module_index == 1,
            )
            db.add(module)
            db.flush()
            chunk = spec["lessons"][module_index * 3 : module_index * 3 + 3]
            for lesson_index, title in enumerate(chunk):
                level_vocab = [v for v in vocab_rows if abs(v.hsk_level - min(spec["level"], 6)) <= 1] or vocab_rows
                lesson = Lesson(
                    module_id=module.id,
                    slug=f"{course.slug}-{module_index * 3 + lesson_index + 1}",
                    title=title,
                    title_zh="实践课",
                    lesson_type=["speaking", "listening", "reading", "writing", "mixed"][(module_index * 3 + lesson_index) % 5],
                    summary=f"Practical {spec['title']} lesson: {title}.",
                    content=_lesson_content(spec["level"], title, "mixed", level_vocab),
                    duration_minutes=15,
                    xp_reward=20,
                    sort_order=module_index * 3 + lesson_index,
                )
                db.add(lesson)
                db.flush()
                db.add_all(_make_exercises(lesson, spec["level"], module_index * 3 + lesson_index, level_vocab))
        course.lesson_count = 6

    # Achievements & announcements -------------------------------------------
    achievements = [
        ("first-step", "First Step", "Complete your first lesson.", "footprints", 25, {"type": "lessons", "value": 1}),
        ("ten-lessons", "Ten Lessons Strong", "Complete ten lessons.", "layers", 80, {"type": "lessons", "value": 10}),
        ("week-streak", "Seven-Day Rhythm", "Study for seven days in a row.", "flame", 100, {"type": "streak", "value": 7}),
        ("xp-1000", "Thousand XP", "Earn 1,000 XP.", "sparkles", 150, {"type": "xp", "value": 1000}),
        ("first-exam", "Exam Navigator", "Pass your first mock examination.", "clipboard", 80, {"type": "exams", "value": 1}),
        ("reviewer", "Memory Architect", "Start a spaced-repetition review.", "repeat", 30, {"type": "reviews", "value": 1}),
        ("vocab-50", "Fifty Words", "Review fifty vocabulary cards.", "book", 120, {"type": "reviews", "value": 50}),
        ("scholar", "Mandarin Scholar", "Earn 5,000 XP.", "graduation", 300, {"type": "xp", "value": 5000}),
    ]
    achievement_rows: list[Achievement] = []
    for code, title, description, icon, xp, criteria in achievements:
        row = Achievement(code=code, title=title, description=description, icon=icon, xp_reward=xp, criteria=criteria)
        db.add(row)
        achievement_rows.append(row)
    db.add_all(
        [
            Announcement(
                title="HSK 3.0 curriculum is now live",
                body="The full HSK 1–9 ladder, HSK 2.0 legacy exams, and TOCFL preparation are available from the Exam Lab.",
                audience="all",
            ),
            Announcement(
                title="Weekly speaking circle",
                body="Join the Saturday speaking circle at 10:00 UTC. Bring one 60-second story and one question.",
                audience="students",
            ),
        ]
    )

    # Examinations ------------------------------------------------------------
    for spec in EXAM_SPECS:
        questions_data = exam_questions(spec["level"], spec["framework"])
        sections = []
        for question in questions_data:
            if not any(section["name"] == question["section"] for section in sections):
                sections.append({"name": question["section"], "question_count": 0, "points": 0})
            target = next(section for section in sections if section["name"] == question["section"])
            target["question_count"] += 1
            target["points"] += 10
        exam = Examination(
            slug=spec["slug"],
            title=spec["title"],
            exam_type=spec["exam_type"],
            framework=spec["framework"],
            level=spec["level"],
            description=spec["description"],
            duration_minutes=spec["duration"],
            total_points=100,
            pass_score=60,
            sections=sections,
        )
        db.add(exam)
        db.flush()
        for index, question in enumerate(questions_data):
            db.add(
                Question(
                    exam_id=exam.id,
                    section=question["section"],
                    question_type=question["question_type"],
                    prompt=question["prompt"],
                    payload=question["payload"],
                    answer=question["answer"],
                    explanation=question["explanation"],
                    points=10,
                    sort_order=index,
                )
            )

    # Users -------------------------------------------------------------------
    demo = User(
        email="demo@mandarin.academy",
        password_hash=hash_password("Mandarin123!"),
        full_name="Ariana Lee",
        role="student",
        avatar_color="#a33a34",
        xp=1240,
        streak_count=7,
        last_study_date=(datetime.now(timezone.utc).date()),
        daily_goal_minutes=20,
    )
    admin = User(
        email="admin@mandarin.academy",
        password_hash=hash_password("Admin123!"),
        full_name="Academy Admin",
        role="admin",
        avatar_color="#2e2c33",
        xp=4200,
        streak_count=14,
    )
    teacher = User(
        email="teacher@mandarin.academy",
        password_hash=hash_password("Teacher123!"),
        full_name="Wang Laoshi",
        role="teacher",
        avatar_color="#315e79",
        xp=2600,
        streak_count=9,
    )
    db.add_all([demo, admin, teacher])
    db.flush()

    cohort = [
        ("mei@mandarin.academy", "Mei Tan", 2150, 12, 3, 4, "#7c6b3f"),
        ("daniel@mandarin.academy", "Daniel Park", 1680, 9, 2, 4, "#315e79"),
        ("sofia@mandarin.academy", "Sofia Rahman", 1120, 6, 2, 3, "#8e4b3a"),
        ("lucas@mandarin.academy", "Lucas Chen", 860, 4, 1, 3, "#3f7a6d"),
        ("nadia@mandarin.academy", "Nadia Petrova", 540, 3, 1, 2, "#5a446f"),
    ]
    students: list[User] = []
    for email, name, xp, streak, current, target, color in cohort:
        row = User(
            email=email,
            password_hash=hash_password("Mandarin123!"),
            full_name=name,
            role="student",
            avatar_color=color,
            xp=xp,
            streak_count=streak,
        )
        db.add(row)
        students.append(row)
    db.flush()
    for (email, name, xp, streak, current, target, color), row in zip(cohort, students):
        db.add(
            StudentProfile(
                user_id=row.id,
                current_level=current,
                target_level=target,
                native_language="en",
                target_script="simplified",
                exam_date=datetime.now(timezone.utc).date() + timedelta(days=30 + current * 12),
                weekly_minutes=120,
            )
        )
    db.add_all(
        [
            StudentProfile(
                user_id=demo.id,
                current_level=2,
                target_level=4,
                native_language="en",
                target_script="simplified",
                exam_date=datetime.now(timezone.utc).date() + timedelta(days=45),
                weekly_minutes=150,
                bio="Learning Mandarin for a product role in Shanghai.",
                preferences={"immersion_mode": False, "daily_reminder": True},
            ),
            StudentProfile(user_id=admin.id, current_level=6, target_level=9),
            StudentProfile(user_id=teacher.id, current_level=6, target_level=9),
        ]
    )

    hsk2_course = db.scalar(select(Course).where(Course.slug == "hsk-2-core"))
    hsk1_course = db.scalar(select(Course).where(Course.slug == "hsk-1-core"))
    if hsk2_course and hsk1_course:
        db.add_all(
            [
                Enrollment(user_id=demo.id, course_id=hsk2_course.id),
                Enrollment(user_id=demo.id, course_id=hsk1_course.id),
            ]
        )
        hsk2_lessons = list(
            db.scalars(
                select(Lesson)
                .join(Module)
                .where(Module.course_id == hsk2_course.id)
                .order_by(Lesson.sort_order)
            )
        )
        for index, lesson in enumerate(hsk2_lessons[:5]):
            db.add(
                LearningProgress(
                    user_id=demo.id,
                    lesson_id=lesson.id,
                    status="completed" if index < 3 else "in_progress",
                    progress_percent=100 if index < 3 else 40,
                    time_spent_seconds=900,
                    completed_at=datetime.now(timezone.utc) - timedelta(days=6 - index),
                )
            )
        if hsk2_lessons:
            demo.last_study_date = datetime.now(timezone.utc).date()

    # Study events for the dashboard's weekly chart ---------------------------
    now = datetime.now(timezone.utc)
    for days_ago, minutes, event_type in [
        (6, 22, "lesson"),
        (5, 18, "review"),
        (4, 31, "lesson"),
        (3, 0, "exam"),
        (2, 26, "review"),
        (1, 24, "lesson"),
        (0, 16, "review"),
    ]:
        db.add(
            StudyEvent(
                user_id=demo.id,
                event_type=event_type,
                minutes=minutes,
                xp=minutes * 2 if minutes else 60,
                detail={"seed": True},
                created_at=now - timedelta(days=days_ago),
            )
        )

    # Spaced-repetition starter cards ----------------------------------------
    review_words = [v for v in vocab_rows if v.hsk_level in (1, 2)][:12]
    for index, word in enumerate(review_words):
        due = now - timedelta(hours=2) if index < 5 else now + timedelta(days=index)
        db.add(
            VocabularyReview(
                user_id=demo.id,
                vocabulary_id=word.id,
                state="review",
                stability=2.5 + index * 0.2,
                difficulty=5.0,
                reps=2,
                due_at=due,
                last_reviewed_at=now - timedelta(days=1),
            )
        )

    # A completed sample exam attempt ----------------------------------------
    hsk1_exam = db.scalar(select(Examination).where(Examination.slug == "hsk1-mock"))
    if hsk1_exam:
        db.add(
            ExamAttempt(
                user_id=demo.id,
                exam_id=hsk1_exam.id,
                started_at=now - timedelta(days=3, minutes=42),
                submitted_at=now - timedelta(days=3),
                status="submitted",
                score=82,
                section_scores={"Listening": {"earned": 44, "total": 50, "percent": 88}, "Reading": {"earned": 24, "total": 30, "percent": 80}, "Writing": {"earned": 14, "total": 20, "percent": 70}},
                time_spent_seconds=2420,
            )
        )

    db.add(
        WritingSubmission(
            user_id=demo.id,
            prompt="Write a short message about your weekend.",
            content="上个周末我和朋友去了杭州。我们坐火车去的，天气很好。我们看了西湖，也吃了好吃的中国菜。虽然有一点累，但是很开心。",
            word_count=52,
            score=86,
            feedback={
                "grammar": "Clear use of 了 and 虽然…但是….",
                "vocabulary": "Good range for HSK 2; consider 景色 instead of repeating 很好.",
                "summary": "A natural, well-organised message.",
            },
            status="reviewed",
            reviewed_by=teacher.id,
        )
    )
    db.add(
        AIConversation(
            user_id=demo.id,
            title="Practice: weekend plans",
            mode="conversation",
            level=2,
            messages=[
                {"role": "assistant", "content": "你好！你周末想做什么？", "feedback": None},
                {"role": "user", "content": "我周末想去公园跑步。", "feedback": None},
                {
                    "role": "assistant",
                    "content": "很好！公园里空气很好。你可以说：我周末想去公园跑步，因为天气很好。",
                    "feedback": {"grammar": "Add a reason with 因为 for a fuller answer."},
                },
            ],
        )
    )

    for achievement in achievement_rows[:4]:
        db.add(UserAchievement(user_id=demo.id, achievement_id=achievement.id))
    db.commit()