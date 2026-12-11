import json

from sqlalchemy import select

from app.database import SessionLocal
from app.models import Exercise, Question


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert client.get("/api/docs").status_code == 200
    assert client.get("/api/openapi.json").status_code == 200


def test_login_and_dashboard(client, demo_headers):
    me = client.get("/api/auth/me", headers=demo_headers)
    assert me.status_code == 200
    assert me.json()["email"] == "demo@mandarin.academy"

    dashboard = client.get("/api/dashboard", headers=demo_headers)
    assert dashboard.status_code == 200
    body = dashboard.json()
    assert body["stats"]["xp"] > 0
    assert len(body["weekly"]) == 7
    assert body["continue_learning"] is not None
    assert body["challenge"]["focus_word"] is not None


def test_curriculum_and_exercise_submission(client, demo_headers):
    courses = client.get("/api/courses", headers=demo_headers)
    assert courses.status_code == 200
    assert len(courses.json()) >= 20

    course = client.get("/api/courses/hsk-2-core", headers=demo_headers)
    assert course.status_code == 200
    lesson_stub = course.json()["modules"][0]["lessons"][0]
    lesson = client.get(f"/api/lessons/{lesson_stub['id']}", headers=demo_headers)
    assert lesson.status_code == 200
    assert lesson.json()["exercises"]
    exercise_id = lesson.json()["exercises"][0]["id"]

    db = SessionLocal()
    try:
        answer = db.scalar(select(Exercise.answer).where(Exercise.id == exercise_id))
    finally:
        db.close()
    response = client.post(
        f"/api/exercises/{exercise_id}/submit",
        headers=demo_headers,
        json={"response": answer, "time_spent_seconds": 5},
    )
    assert response.status_code == 200
    assert response.json()["correct"] is True
    assert "explanation" in response.json()


def test_review_queue_and_rating(client, demo_headers):
    queue = client.get("/api/reviews/queue?limit=5", headers=demo_headers)
    assert queue.status_code == 200
    items = queue.json()["items"]
    assert items
    word_id = items[0]["vocabulary"]["id"]
    response = client.post(
        "/api/reviews",
        headers=demo_headers,
        json={"vocabulary_id": word_id, "rating": 3, "response_ms": 1200},
    )
    assert response.status_code == 200
    assert response.json()["xp_earned"] == 6
    assert response.json()["next_due_at"]


def test_exam_lifecycle(client, demo_headers):
    exams = client.get("/api/exams", headers=demo_headers)
    assert exams.status_code == 200
    exam_summary = next(item for item in exams.json() if item["slug"] == "hsk2-mock")
    exam = client.get("/api/exams/hsk2-mock", headers=demo_headers)
    assert exam.status_code == 200
    questions = exam.json()["questions"]
    assert len(questions) == 10

    start = client.post(f"/api/exams/{exam_summary['id']}/start", headers=demo_headers)
    assert start.status_code == 200
    attempt_id = start.json()["attempt_id"]

    db = SessionLocal()
    try:
        answers = {
            qid: answer
            for qid, answer in db.execute(
                select(Question.id, Question.answer).where(Question.exam_id == exam_summary["id"])
            ).all()
        }
    finally:
        db.close()

    for index, question in enumerate(questions[:3]):
        saved = client.patch(
            f"/api/attempts/{attempt_id}/answers",
            headers=demo_headers,
            json={
                "question_id": question["id"],
                "response": answers[question["id"]],
                "flagged": index == 1,
                "time_spent_seconds": 9,
            },
        )
        assert saved.status_code == 200

    submitted = client.post(f"/api/attempts/{attempt_id}/submit", headers=demo_headers, json={"answers": []})
    assert submitted.status_code == 200
    body = submitted.json()
    assert body["status"] == "submitted"
    assert body["score"] is not None
    assert body["section_scores"]
    assert body["answers"][0]["explanation"]


def test_writing_and_ai_local_feedback(client, demo_headers):
    writing = client.post(
        "/api/writing/submissions",
        headers=demo_headers,
        json={
            "prompt": "Write about your weekend.",
            "content": "上个周末我和朋友去了公园。因为天气很好，所以我们很开心。",
            "level": 2,
        },
    )
    assert writing.status_code == 200
    assert writing.json()["score"] is not None
    assert writing.json()["provider"].startswith("local")

    chat = client.post(
        "/api/ai/chat",
        headers=demo_headers,
        json={"message": "我觉得学习中文很有意思。", "level": 2, "mode": "conversation"},
    )
    assert chat.status_code == 200
    assert chat.json()["conversation_id"]
    assert chat.json()["reply"]


def test_registration_and_authorization(client, admin_headers):
    response = client.post(
        "/api/auth/register",
        json={
            "full_name": "Test Learner",
            "email": "pytest-learner@example.com",
            "password": "SecurePass123!",
            "target_level": 2,
            "target_script": "traditional",
            "native_language": "id",
        },
    )
    assert response.status_code == 201
    headers = {"Authorization": f"Bearer {response.json()['access_token']}"}
    queue = client.get("/api/reviews/queue?limit=3", headers=headers)
    assert queue.status_code == 200
    assert len(queue.json()["items"]) == 3

    forbidden = client.get("/api/admin/stats", headers=headers)
    assert forbidden.status_code == 403

    stats = client.get("/api/admin/stats", headers=admin_headers)
    assert stats.status_code == 200
    assert stats.json()["courses"] > 0


def test_admin_content_crud(client, admin_headers):
    vocab = client.post(
        "/api/admin/vocabulary",
        headers=admin_headers,
        json={
            "simplified": "测试词",
            "traditional": "測試詞",
            "pinyin": "cèshìcí",
            "meanings": {"en": "test word", "id": "kata uji"},
            "hsk_level": 2,
            "category": "Academic",
            "part_of_speech": "noun",
            "examples": [{"zh": "这是一个测试词。", "en": "This is a test word."}],
        },
    )
    assert vocab.status_code == 201, vocab.text
    vocab_id = vocab.json()["id"]
    assert client.delete(f"/api/admin/vocabulary/{vocab_id}", headers=admin_headers).status_code == 204

    announcement = client.post(
        "/api/admin/announcements",
        headers=admin_headers,
        json={"title": "Pytest note", "body": "Temporary announcement.", "audience": "all"},
    )
    assert announcement.status_code == 201
    announcement_id = announcement.json()["id"]
    assert client.delete(f"/api/admin/announcements/{announcement_id}", headers=admin_headers).status_code == 204
