from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..deps import get_current_user, get_optional_user
from ..models import AIConversation, ExamAttempt, LearningProgress, User, VocabularyReview
from ..schemas import ChatIn, ChatOut
from ..services import ai_chat

router = APIRouter(prefix="/ai", tags=["ai tutor"])


def _conversation_summary(conversation: AIConversation) -> dict:
    last = conversation.messages[-1]["content"] if conversation.messages else ""
    return {
        "id": conversation.id,
        "title": conversation.title,
        "mode": conversation.mode,
        "level": conversation.level,
        "updated_at": conversation.updated_at,
        "preview": last[:140],
        "message_count": len(conversation.messages or []),
    }


@router.get("/status")
def tutor_status():
    has_model_key = bool(settings.configured_ai_api_key)
    if settings.openrouter_api_key.strip():
        model = (
            "shuffled free models"
            if settings.openrouter_shuffle_free_models
            else settings.openrouter_model.strip() or "openrouter/free"
        )
    else:
        model = settings.openai_model if settings.openai_api_key.strip() else None
    return {
        "provider": settings.configured_ai_provider,
        "model": model if has_model_key else None,
        "cost_control": "Set OPENROUTER_API_KEY to enable shuffled free models. Requests are capped to the last 16 turns.",
        "disclaimer": "AI feedback is supplementary. Official course content is reviewed separately before publication.",
    }


@router.get("/conversations")
def list_conversations(
    limit: int = 50, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    conversations = list(
        db.scalars(
            select(AIConversation)
            .where(AIConversation.user_id == user.id)
            .order_by(AIConversation.updated_at.desc())
            .limit(limit)
        )
    )
    return [_conversation_summary(item) for item in conversations]


@router.post("/conversations")
def create_conversation(
    payload: dict | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    body = payload or {}
    conversation = AIConversation(
        user_id=user.id,
        title=str(body.get("title") or "New conversation")[:180],
        mode=str(body.get("mode") or "conversation"),
        level=max(0, min(9, int(body.get("level", 1)))),
        messages=[],
    )
    db.add(conversation)
    db.commit()
    db.refresh(conversation)
    return _conversation_summary(conversation)


@router.get("/conversations/{conversation_id}")
def get_conversation(
    conversation_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversation = db.get(AIConversation, conversation_id)
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")
    if conversation.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not allowed")
    return {
        **_conversation_summary(conversation),
        "messages": conversation.messages or [],
    }


@router.delete("/conversations/{conversation_id}", status_code=204)
def delete_conversation(
    conversation_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversation = db.get(AIConversation, conversation_id)
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")
    if conversation.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not allowed")
    db.delete(conversation)
    db.commit()
    return None


@router.post("/chat", response_model=ChatOut)
async def chat(
    payload: ChatIn,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    if user is None:
        history = [
            {"role": item.get("role", "user"), "content": str(item.get("content", ""))}
            for item in payload.history[-12:]
            if item.get("role") in {"user", "assistant"} and str(item.get("content", "")).strip()
        ]
        history.append({"role": "user", "content": payload.message})
        context = (
            f"Guest learner; current level HSK {payload.level}; no saved learning history. "
            f"Mode: {payload.mode}. Keep the response useful without assuming prior progress."
        )
        reply, feedback, provider = await ai_chat(history, payload.level, payload.mode, context)
        history.append(
            {
                "role": "assistant",
                "content": reply,
                "feedback": feedback,
                "provider": provider,
                "at": datetime.now(timezone.utc).isoformat(),
            }
        )
        return {
            "conversation_id": 0,
            "reply": reply,
            "feedback": feedback,
            "messages": history,
            "provider": provider,
        }
    if payload.conversation_id:
        conversation = db.get(AIConversation, payload.conversation_id)
        if not conversation:
            raise HTTPException(status_code=404, detail="Conversation not found")
        if conversation.user_id != user.id:
            raise HTTPException(status_code=403, detail="Not allowed")
    else:
        conversation = AIConversation(
            user_id=user.id,
            title=payload.message.strip()[:60] or "New conversation",
            mode=payload.mode,
            level=payload.level,
            messages=[],
        )
        db.add(conversation)
        db.flush()

    history = list(conversation.messages or [])
    history.append({"role": "user", "content": payload.message})

    completed_lessons = db.scalar(
        select(func.count(LearningProgress.id)).where(
            LearningProgress.user_id == user.id, LearningProgress.status == "completed"
        )
    ) or 0
    due_reviews = db.scalar(
        select(func.count(VocabularyReview.id)).where(
            VocabularyReview.user_id == user.id,
            VocabularyReview.due_at <= datetime.now(timezone.utc),
        )
    ) or 0
    submitted_attempts = list(
        db.scalars(
            select(ExamAttempt).where(
                ExamAttempt.user_id == user.id, ExamAttempt.status == "submitted"
            )
        )
    )
    exam_average = (
        round(sum(attempt.score or 0 for attempt in submitted_attempts) / len(submitted_attempts), 1)
        if submitted_attempts
        else None
    )
    target_level = user.profile.target_level if user.profile else None
    context = (
        f"Current level HSK {payload.level}; target HSK {target_level}; "
        f"{completed_lessons} lessons completed; {due_reviews} vocabulary cards due; "
        f"mock exam average: {exam_average if exam_average is not None else 'no submitted mocks'}; "
        f"mode: {payload.mode}. Adapt vocabulary and task complexity to this evidence."
    )
    reply, feedback, provider = await ai_chat(history, payload.level, payload.mode, context)
    history.append(
        {
            "role": "assistant",
            "content": reply,
            "feedback": feedback,
            "provider": provider,
            "at": datetime.now(timezone.utc).isoformat(),
        }
    )
    conversation.messages = history[-40:]
    conversation.level = payload.level
    conversation.mode = payload.mode
    if conversation.title in {"New conversation", ""}:
        conversation.title = payload.message.strip()[:60]
    conversation.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {
        "conversation_id": conversation.id,
        "reply": reply,
        "feedback": feedback,
        "messages": conversation.messages,
        "provider": provider,
    }


@router.get("/scenarios")
def speaking_scenarios():
    return [
        {
            "id": "restaurant",
            "title": "Ordering food in Chengdu",
            "level": 2,
            "setting": "A small local restaurant at lunchtime. The server speaks quickly but kindly.",
            "opening": "欢迎光临！您几位？想吃点什么？",
            "goals": ["Ask for a table for two", "Order a dish and a drink", "Ask whether a dish is spicy"],
        },
        {
            "id": "hotel",
            "title": "Checking into a hotel",
            "level": 2,
            "setting": "Reception desk in Hangzhou. Your booking is under a colleague's name.",
            "opening": "您好，请问您有预订吗？",
            "goals": ["Give your name", "Ask for Wi-Fi", "Ask about breakfast time"],
        },
        {
            "id": "interview",
            "title": "A job interview in Shanghai",
            "level": 4,
            "setting": "A product team interview conducted mostly in Mandarin.",
            "opening": "请先简单介绍一下你自己。",
            "goals": ["Summarise your experience", "Explain a strength", "Ask one thoughtful question"],
        },
        {
            "id": "directions",
            "title": "Finding the metro",
            "level": 1,
            "setting": "A busy street corner. You have a map but cannot read the street sign.",
            "opening": "你好，需要帮忙吗？",
            "goals": ["Say where you want to go", "Ask how far it is", "Thank the person"],
        },
        {
            "id": "presentation",
            "title": "Presenting a quarterly result",
            "level": 5,
            "setting": "A formal meeting with senior stakeholders. Precision and register matter.",
            "opening": "下面请介绍本季度的主要进展。",
            "goals": ["State the headline result", "Explain one risk", "Invite a question"],
        },
    ]
