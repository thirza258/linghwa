from sqlalchemy import select

from app.database import SessionLocal
from app.models import Exercise, Question


def test_guest_can_browse_curriculum_and_reference(client):
    assert client.get("/api/levels").status_code == 200
    assert client.get("/api/courses").status_code == 200
    course = client.get("/api/courses/hsk-2-core")
    assert course.status_code == 200
    assert course.json()["enrolled"] is False
    lesson_id = course.json()["modules"][0]["lessons"][0]["id"]
    assert client.get(f"/api/lessons/{lesson_id}").status_code == 200
    assert client.get("/api/vocabulary").status_code == 200
    assert client.get("/api/dictionary?q=学").status_code == 200
    assert client.get("/api/characters").status_code == 200
    assert client.get("/api/grammar").status_code == 200
    assert client.get("/api/reading").status_code == 200
    assert client.get("/api/writing/prompts").status_code == 200
    assert client.get("/api/listening/drills").status_code == 200
    assert client.get("/api/pronunciation/curriculum").status_code == 200


def test_guest_can_submit_exercise_without_xp(client):
    course = client.get("/api/courses/hsk-2-core").json()
    lesson_id = course["modules"][0]["lessons"][0]["id"]
    lesson = client.get(f"/api/lessons/{lesson_id}").json()
    exercise_id = lesson["exercises"][0]["id"]
    db = SessionLocal()
    try:
        answer = db.scalar(select(Exercise.answer).where(Exercise.id == exercise_id))
    finally:
        db.close()
    response = client.post(
        f"/api/exercises/{exercise_id}/submit",
        json={"response": answer, "time_spent_seconds": 3},
    )
    assert response.status_code == 200
    assert response.json()["correct"] is True
    assert response.json()["xp_earned"] == 0


def test_guest_can_take_and_grade_exam(client):
    exams = client.get("/api/exams")
    assert exams.status_code == 200
    assert len(exams.json()) >= 20
    exam = client.get("/api/exams/hsk1-mock")
    assert exam.status_code == 200
    questions = exam.json()["questions"]
    assert questions
    db = SessionLocal()
    try:
        answers = {
            qid: value
            for qid, value in db.execute(
                select(Question.id, Question.answer).where(
                    Question.exam_id == exam.json()["id"]
                )
            ).all()
        }
    finally:
        db.close()
    payload = {
        "answers": [
            {
                "question_id": question["id"],
                "response": answers[question["id"]],
                "flagged": False,
                "time_spent_seconds": 4,
            }
            for question in questions
        ]
    }
    graded = client.post(f"/api/exams/{exam.json()['id']}/grade", json=payload)
    assert graded.status_code == 200
    result = graded.json()
    assert result["status"] == "submitted"
    assert result["score"] == 100
    assert result["section_scores"]["Listening"]["percent"] == 100
    assert result["answers"][0]["explanation"]


def test_guest_can_use_reviews_ai_and_writing(client):
    queue = client.get("/api/reviews/queue?limit=3")
    assert queue.status_code == 200
    items = queue.json()["items"]
    assert len(items) == 3
    rating = client.post(
        "/api/reviews",
        json={"vocabulary_id": items[0]["vocabulary"]["id"], "rating": 3},
    )
    assert rating.status_code == 200
    assert rating.json()["xp_earned"] == 0
    assert rating.json()["guest"] is True

    chat = client.post(
        "/api/ai/chat",
        json={"message": "你好，我想练习中文。", "level": 1, "mode": "conversation"},
    )
    assert chat.status_code == 200
    assert chat.json()["conversation_id"] == 0
    assert len(chat.json()["messages"]) == 2

    writing = client.post(
        "/api/writing/submissions",
        json={"prompt": "Introduce yourself", "content": "你好，我叫小明。我是学生。", "level": 1},
    )
    assert writing.status_code == 200
    assert writing.json()["guest"] is True
    assert writing.json()["score"] is not None

    plan = client.post(
        "/api/learning-path/generate",
        json={"current_level": 0, "target_level": 2, "weeks": 8, "minutes_per_day": 20},
    )
    assert plan.status_code == 200
    assert plan.json()["current_level"] == 0


def test_guest_cannot_save_personal_state(client):
    assert client.get("/api/dashboard").status_code == 401
    assert client.get("/api/ai/conversations").status_code == 401
    assert client.get("/api/writing/submissions").status_code == 401
    assert client.get("/api/attempts").status_code == 401
    assert client.post("/api/courses/1/enroll").status_code == 401
    course = client.get("/api/courses/hsk-1-core").json()
    lesson_id = course["modules"][0]["lessons"][0]["id"]
    assert client.post(f"/api/lessons/{lesson_id}/complete", json={}).status_code == 401
