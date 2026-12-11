from datetime import datetime, timezone

from app.models import VocabularyReview
from app.services import grade_response, schedule_review, text_similarity


def test_all_exercise_graders():
    assert grade_response("multiple_choice", {}, {"value": "B"}, {"value": "B"})[0]
    assert not grade_response("multiple_choice", {}, {"value": "B"}, {"value": "A"})[0]

    correct, score = grade_response(
        "fill_blank", {"sentence": "我___学生。"}, {"values": ["是"]}, {"values": ["是"]}
    )
    assert correct and score == 1.0

    assert grade_response(
        "word_order", {}, {"order": ["我", "是", "学生"]}, {"order": ["我", "是", "学生"]}
    )[0]
    assert grade_response(
        "matching", {}, {"pairs": {"我": "wǒ", "你": "nǐ"}}, {"pairs": {"我": "wǒ", "你": "nǐ"}}
    )[0]
    assert grade_response(
        "dictation", {}, {"accepted": ["我是学生"]}, {"text": "我是学生。"}
    )[0]
    assert grade_response(
        "translation", {}, {"accepted": ["I am a student."]}, {"text": "I am a student"}
    )[0]
    assert grade_response(
        "character_writing", {"character": "学"}, {"character": "学"}, {"completed": True}
    )[0]
    assert grade_response(
        "speaking", {"target_text": "你好吗"}, {"text": "你好吗"}, {"transcript": "你好吗"}
    )[0]
    assert not grade_response("unknown_type", {}, {}, {})[0]


def test_fsrs_review_intervals_grow():
    review = VocabularyReview(state="new", stability=0, difficulty=5, reps=0, lapses=0)
    review = schedule_review(review, 3)
    first_interval = (review.due_at - datetime.now(timezone.utc)).total_seconds()
    assert review.state in {"review", "learning"}
    assert first_interval > 0
    first_stability = review.stability
    review.last_reviewed_at = datetime.now(timezone.utc)
    review = schedule_review(review, 3)
    assert review.stability > first_stability
    assert review.reps == 2

    before_lapses = review.lapses
    review.last_reviewed_at = datetime.now(timezone.utc)
    review = schedule_review(review, 1)
    assert review.state == "relearning"
    assert review.lapses == before_lapses + 1


def test_text_similarity_handles_punctuation():
    assert text_similarity("我是学生。", "我 是 学生") > 0.9
    assert text_similarity("", "你好") == 0


def test_exam_bank_covers_required_frameworks(client, demo_headers):
    exams = client.get("/api/exams", headers=demo_headers).json()
    frameworks = {(exam["exam_type"], exam["framework"], exam["level"]) for exam in exams}
    for level in range(1, 10):
        assert ("HSK", "HSK 3.0", level) in frameworks
    for level in range(1, 7):
        assert ("HSK", "HSK 2.0", level) in frameworks
    for level in (1, 3, 5):
        assert ("HSKK", "HSKK", level) in frameworks
    assert ("TOCFL", "TOCFL", 1) in frameworks
    assert ("BCT", "BCT", 2) in frameworks
    assert ("YCT", "YCT", 1) in frameworks
    assert ("CTCSOL", "CTCSOL", 5) in frameworks

    hsk9 = client.get("/api/exams/hsk9-mock", headers=demo_headers)
    assert hsk9.status_code == 200
    assert hsk9.json()["framework"] == "HSK 3.0"
    assert hsk9.json()["level"] == 9
    assert len(hsk9.json()["questions"]) == 10

    legacy = client.get("/api/exams/hsk3-legacy-mock", headers=demo_headers)
    assert legacy.status_code == 200
    assert legacy.json()["framework"] == "HSK 2.0"


def test_translation_comparison_lab(client, demo_headers):
    examples = client.get("/api/translation/examples", headers=demo_headers)
    assert examples.status_code == 200
    assert len(examples.json()) >= 6

    exact = client.post(
        "/api/translation/compare",
        headers=demo_headers,
        json={"text": "你吃了吗？"},
    )
    assert exact.status_code == 200
    assert exact.json()["en_natural"]
    assert exact.json()["literal_note"]

    missing = client.post(
        "/api/translation/compare",
        headers=demo_headers,
        json={"text": "zzzz qqqq"},
    )
    assert missing.status_code == 404
