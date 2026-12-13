"""AI Decision Explanation & Conversational Assistant API endpoints."""

import json

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.security import get_current_user, rate_limit
from app.database.session import get_db
from app.models.domain import AiConversation, AiMessage, User
from app.services.ai_explainer import GeminiDecisionExplainer
from app.services.audit import record_audit_log

router = APIRouter(prefix="/ai", tags=["AI Decision Assistant"])


class ExplainRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=2000)


class ExplainResponse(BaseModel):
    answer: str
    used_gemini: bool
    model: str
    tokens_used: int = 0
    tools_called: list[str] = []
    context_summary: dict[str, object]


class ConversationCreate(BaseModel):
    title: str = Field(default="New Humanitarian Session", min_length=1, max_length=160)


class ConversationRename(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)


class ChatMessageRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)


@router.get("/status")
def get_ai_status(_: User = Depends(get_current_user)) -> dict[str, str | bool | int]:
    """Check whether Gemini API is configured without exposing credentials."""
    return GeminiDecisionExplainer().status_summary()


@router.post(
    "/explain",
    response_model=ExplainResponse,
    dependencies=[Depends(rate_limit(max_requests=20, window_seconds=60))],
)
def explain_decision(
    payload: ExplainRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ExplainResponse:
    """Generate a grounded AI explanation from verified database records."""
    result = GeminiDecisionExplainer().explain(payload.question, db)
    record_audit_log(
        db,
        action="ai.explanation_requested",
        resource_type="ai_assistant",
        user_id=current_user.id,
        details={"used_gemini": result["used_gemini"], "tokens_used": result["tokens_used"]},
    )
    db.commit()
    return ExplainResponse(**result)


@router.get("/conversations")
def list_conversations(
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[dict[str, object]]:
    """List conversations belonging strictly to the authenticated user."""
    convs = (
        db.query(AiConversation)
        .filter(AiConversation.user_id == current_user.id)
        .order_by(AiConversation.updated_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [
        {
            "id": c.id,
            "title": c.title,
            "created_at": c.created_at.isoformat(),
            "updated_at": c.updated_at.isoformat(),
        }
        for c in convs
    ]


@router.post("/conversations", status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: ConversationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, object]:
    conv = AiConversation(user_id=current_user.id, title=payload.title.strip())
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return {
        "id": conv.id,
        "title": conv.title,
        "created_at": conv.created_at.isoformat(),
        "updated_at": conv.updated_at.isoformat(),
    }


def _get_owned_conversation(db: Session, conv_id: int, user_id: int) -> AiConversation:
    conv = (
        db.query(AiConversation)
        .filter(AiConversation.id == conv_id, AiConversation.user_id == user_id)
        .first()
    )
    if conv is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    return conv


@router.patch("/conversations/{conv_id}")
def rename_conversation(
    conv_id: int,
    payload: ConversationRename,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, object]:
    conv = _get_owned_conversation(db, conv_id, current_user.id)
    conv.title = payload.title.strip()
    db.commit()
    db.refresh(conv)
    return {"id": conv.id, "title": conv.title}


@router.delete("/conversations/{conv_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    conv_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    conv = _get_owned_conversation(db, conv_id, current_user.id)
    db.delete(conv)
    db.commit()


@router.get("/conversations/{conv_id}/messages")
def list_messages(
    conv_id: int,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[dict[str, object]]:
    conv = _get_owned_conversation(db, conv_id, current_user.id)
    msgs = (
        db.query(AiMessage)
        .filter(AiMessage.conversation_id == conv.id)
        .order_by(AiMessage.id.asc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [
        {
            "id": m.id,
            "role": m.role,
            "content": m.content,
            "model_used": m.model_used,
            "used_gemini": m.used_gemini,
            "tokens_used": m.tokens_used,
            "tools_called": json.loads(m.tools_called_json),
            "created_at": m.created_at.isoformat(),
        }
        for m in msgs
    ]


@router.delete("/conversations/{conv_id}/messages", status_code=status.HTTP_204_NO_CONTENT)
def clear_conversation_messages(
    conv_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    conv = _get_owned_conversation(db, conv_id, current_user.id)
    db.query(AiMessage).filter(AiMessage.conversation_id == conv.id).delete()
    db.commit()


@router.post(
    "/conversations/{conv_id}/chat",
    dependencies=[Depends(rate_limit(max_requests=20, window_seconds=60))],
)
def send_chat_message(
    conv_id: int,
    payload: ChatMessageRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, object]:
    """Persist user message, invoke grounded Gemini assistant, and persist reply."""
    conv = _get_owned_conversation(db, conv_id, current_user.id)
    prior_msgs = (
        db.query(AiMessage)
        .filter(AiMessage.conversation_id == conv.id)
        .order_by(AiMessage.id.desc())
        .limit(6)
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in reversed(prior_msgs)]

    user_msg = AiMessage(
        conversation_id=conv.id,
        role="user",
        content=payload.message.strip(),
        used_gemini=False,
    )
    db.add(user_msg)
    db.flush()

    result = GeminiDecisionExplainer().explain(payload.message, db, history=history)
    assistant_msg = AiMessage(
        conversation_id=conv.id,
        role="assistant",
        content=result["answer"],
        model_used=result["model"],
        used_gemini=result["used_gemini"],
        tokens_used=result["tokens_used"],
        tools_called_json=json.dumps(result["tools_called"]),
    )
    db.add(assistant_msg)
    record_audit_log(
        db,
        action="ai.chat_message",
        resource_type="ai_conversation",
        resource_id=conv.id,
        user_id=current_user.id,
        details={"used_gemini": result["used_gemini"], "tokens_used": result["tokens_used"]},
    )
    db.commit()
    db.refresh(assistant_msg)

    return {
        "user_message_id": user_msg.id,
        "assistant_message": {
            "id": assistant_msg.id,
            "role": "assistant",
            "content": assistant_msg.content,
            "model_used": assistant_msg.model_used,
            "used_gemini": assistant_msg.used_gemini,
            "tokens_used": assistant_msg.tokens_used,
            "tools_called": result["tools_called"],
            "created_at": assistant_msg.created_at.isoformat(),
        },
    }


@router.post(
    "/conversations/{conv_id}/stream",
    dependencies=[Depends(rate_limit(max_requests=20, window_seconds=60))],
)
async def stream_chat_message(
    conv_id: int,
    payload: ChatMessageRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StreamingResponse:
    """Stream grounded AI response via Server-Sent Events (SSE) and persist conversation."""
    conv = _get_owned_conversation(db, conv_id, current_user.id)
    prior_msgs = (
        db.query(AiMessage)
        .filter(AiMessage.conversation_id == conv.id)
        .order_by(AiMessage.id.desc())
        .limit(6)
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in reversed(prior_msgs)]

    user_msg = AiMessage(
        conversation_id=conv.id,
        role="user",
        content=payload.message.strip(),
        used_gemini=False,
    )
    db.add(user_msg)
    db.flush()

    result = GeminiDecisionExplainer().explain(payload.message, db, history=history)
    assistant_msg = AiMessage(
        conversation_id=conv.id,
        role="assistant",
        content=result["answer"],
        model_used=result["model"],
        used_gemini=result["used_gemini"],
        tokens_used=result["tokens_used"],
        tools_called_json=json.dumps(result["tools_called"]),
    )
    db.add(assistant_msg)
    record_audit_log(
        db,
        action="ai.chat_stream",
        resource_type="ai_conversation",
        resource_id=conv.id,
        user_id=current_user.id,
        details={"used_gemini": result["used_gemini"], "tokens_used": result["tokens_used"]},
    )
    db.commit()
    db.refresh(assistant_msg)

    async def event_generator():
        words = str(assistant_msg.content).split(" ")
        chunk_size = 6
        for idx in range(0, len(words), chunk_size):
            if await request.is_disconnected():
                break
            piece = " ".join(words[idx : idx + chunk_size])
            if idx + chunk_size < len(words):
                piece += " "
            yield f"data: {json.dumps({'type': 'chunk', 'text': piece})}\n\n"
        done_payload = {
            "type": "done",
            "assistant_message": {
                "id": assistant_msg.id,
                "role": "assistant",
                "content": assistant_msg.content,
                "model_used": assistant_msg.model_used,
                "used_gemini": assistant_msg.used_gemini,
                "tokens_used": assistant_msg.tokens_used,
                "tools_called": result["tools_called"],
                "created_at": assistant_msg.created_at.isoformat(),
            },
        }
        yield f"data: {json.dumps(done_payload)}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
