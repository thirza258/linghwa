from __future__ import annotations

import re
import unicodedata

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import cast, or_, select, String
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_optional_user
from ..models import (
    ChineseCharacter,
    GrammarPoint,
    Radical,
    ReadingPassage,
    User,
    Vocabulary,
    VocabularyReview,
    WritingPrompt,
)
from ..schemas import (
    CharacterOut,
    GrammarOut,
    ReadingPassageOut,
    VocabularyOut,
    WritingPromptOut,
)

router = APIRouter(tags=["reference"])

PINYIN_TONES = str.maketrans(
    "āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü",
    "aaaaeeeeiiiioooouuuuvvvvv",
)


def pinyin_key(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", value.lower())
    normalized = "".join(c for c in normalized if not unicodedata.combining(c))
    return normalized.translate(PINYIN_TONES).replace("u:", "v")


def _vocab_payload(vocab: Vocabulary, review: VocabularyReview | None = None) -> dict:
    return {
        **VocabularyOut.model_validate(vocab).model_dump(),
        "review_state": review.state if review else None,
        "due_at": review.due_at if review else None,
    }


@router.get("/vocabulary")
def list_vocabulary(
    level: int | None = None,
    category: str | None = None,
    search: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=30, ge=1, le=100),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = select(Vocabulary)
    if level is not None:
        query = query.where(Vocabulary.hsk_level == level)
    if category and category != "all":
        query = query.where(Vocabulary.category == category)
    if search:
        needle = f"%{search.strip()}%"
        query = query.where(
            or_(
                Vocabulary.simplified.ilike(needle),
                Vocabulary.traditional.ilike(needle),
                Vocabulary.pinyin.ilike(needle),
                cast(Vocabulary.meanings, String).ilike(needle),
            )
        )
    all_items = list(db.scalars(query.order_by(Vocabulary.hsk_level, Vocabulary.frequency_rank)))
    total = len(all_items)
    start = (page - 1) * page_size
    items = all_items[start : start + page_size]
    ids = [item.id for item in items]
    reviews = (
        {
            row.vocabulary_id: row
            for row in db.scalars(
                select(VocabularyReview).where(
                    VocabularyReview.user_id == user.id,
                    VocabularyReview.vocabulary_id.in_(ids),
                )
            )
        }
        if user is not None
        else {}
    )
    return {
        "items": [_vocab_payload(item, reviews.get(item.id)) for item in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": max(1, (total + page_size - 1) // page_size),
    }


@router.get("/vocabulary/categories")
def vocabulary_categories(db: Session = Depends(get_db)):
    counts: dict[str, int] = {}
    for vocab in db.scalars(select(Vocabulary)):
        counts[vocab.category] = counts.get(vocab.category, 0) + 1
    return [{"name": name, "count": count} for name, count in sorted(counts.items())]


@router.get("/vocabulary/{vocabulary_id}", response_model=VocabularyOut)
def get_vocabulary(
    vocabulary_id: int,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    vocab = db.get(Vocabulary, vocabulary_id)
    if not vocab:
        raise HTTPException(status_code=404, detail="Vocabulary entry not found")
    review = (
        db.scalar(
            select(VocabularyReview).where(
                VocabularyReview.user_id == user.id,
                VocabularyReview.vocabulary_id == vocabulary_id,
            )
        )
        if user is not None
        else None
    )
    payload = _vocab_payload(vocab, review)
    return payload


@router.get("/dictionary")
def dictionary(
    q: str = Query(min_length=1, max_length=80),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    needle = q.strip()
    lowered = needle.lower()
    key = pinyin_key(needle)
    vocab_matches = []
    for vocab in db.scalars(select(Vocabulary).order_by(Vocabulary.hsk_level, Vocabulary.frequency_rank)):
        meanings = " ".join(str(value) for value in (vocab.meanings or {}).values()).lower()
        if (
            needle in vocab.simplified
            or needle in vocab.traditional
            or lowered in vocab.pinyin.lower()
            or key in pinyin_key(vocab.pinyin)
            or lowered in meanings
        ):
            vocab_matches.append(vocab)
        if len(vocab_matches) >= 20:
            break
    char_matches = list(
        db.scalars(
            select(ChineseCharacter)
            .where(
                or_(
                    ChineseCharacter.character.contains(needle),
                    ChineseCharacter.pinyin.ilike(f"%{lowered}%"),
                    ChineseCharacter.meaning_en.ilike(f"%{lowered}%"),
                )
            )
            .order_by(ChineseCharacter.hsk_level)
            .limit(12)
        )
    )
    grammar_matches = list(
        db.scalars(
            select(GrammarPoint)
            .where(
                or_(
                    GrammarPoint.title.ilike(f"%{needle}%"),
                    GrammarPoint.title_zh.contains(needle),
                    GrammarPoint.structure.ilike(f"%{needle}%"),
                )
            )
            .limit(8)
        )
    )
    review_ids = (
        {
            row.vocabulary_id: row
            for row in db.scalars(
                select(VocabularyReview).where(
                    VocabularyReview.user_id == user.id,
                    VocabularyReview.vocabulary_id.in_([v.id for v in vocab_matches]),
                )
            )
        }
        if user is not None
        else {}
    )
    return {
        "query": needle,
        "vocabulary": [_vocab_payload(v, review_ids.get(v.id)) for v in vocab_matches],
        "characters": [CharacterOut.model_validate(c).model_dump() for c in char_matches],
        "grammar": [GrammarOut.model_validate(g).model_dump() for g in grammar_matches],
    }


@router.get("/characters")
def list_characters(
    level: int | None = None,
    search: str | None = None,
    limit: int = Query(default=100, ge=1, le=300),
    db: Session = Depends(get_db),
):
    query = select(ChineseCharacter)
    if level is not None:
        query = query.where(ChineseCharacter.hsk_level == level)
    if search:
        needle = f"%{search.strip()}%"
        query = query.where(
            or_(
                ChineseCharacter.character.contains(search.strip()),
                ChineseCharacter.pinyin.ilike(needle),
                ChineseCharacter.meaning_en.ilike(needle),
                ChineseCharacter.radical.contains(search.strip()),
            )
        )
    return list(db.scalars(query.order_by(ChineseCharacter.hsk_level, ChineseCharacter.stroke_count).limit(limit)))


@router.get("/characters/{character}", response_model=CharacterOut)
def get_character(character: str, db: Session = Depends(get_db)):
    row = db.scalar(select(ChineseCharacter).where(ChineseCharacter.character == character))
    if not row:
        raise HTTPException(status_code=404, detail="Character not found")
    return row


@router.get("/radicals")
def list_radicals(db: Session = Depends(get_db)):
    return list(db.scalars(select(Radical).order_by(Radical.stroke_count)))


@router.get("/grammar")
def list_grammar(
    level: int | None = None,
    search: str | None = None,
    db: Session = Depends(get_db),
):
    query = select(GrammarPoint)
    if level is not None:
        query = query.where(GrammarPoint.level == level)
    if search:
        needle = f"%{search.strip()}%"
        query = query.where(
            or_(
                GrammarPoint.title.ilike(needle),
                GrammarPoint.title_zh.contains(search.strip()),
                GrammarPoint.structure.ilike(needle),
                GrammarPoint.explanation.ilike(needle),
            )
        )
    return list(db.scalars(query.order_by(GrammarPoint.level, GrammarPoint.sort_order)))


@router.get("/grammar/{grammar_id}", response_model=GrammarOut)
def get_grammar(grammar_id: int, db: Session = Depends(get_db)):
    point = db.get(GrammarPoint, grammar_id)
    if not point:
        raise HTTPException(status_code=404, detail="Grammar point not found")
    return point


@router.get("/reading")
def list_reading(level: int | None = None, category: str | None = None, db: Session = Depends(get_db)):
    query = select(ReadingPassage)
    if level is not None:
        query = query.where(ReadingPassage.level == level)
    if category and category != "all":
        query = query.where(ReadingPassage.category == category)
    return list(db.scalars(query.order_by(ReadingPassage.level, ReadingPassage.sort_order)))


@router.get("/reading/{passage_id}", response_model=ReadingPassageOut)
def get_reading(passage_id: int, db: Session = Depends(get_db)):
    passage = db.get(ReadingPassage, passage_id)
    if not passage:
        raise HTTPException(status_code=404, detail="Reading passage not found")
    return passage


@router.get("/writing/prompts", response_model=list[WritingPromptOut])
def writing_prompts(level: int | None = None, db: Session = Depends(get_db)):
    query = select(WritingPrompt)
    if level is not None:
        query = query.where(WritingPrompt.level == level)
    return list(db.scalars(query.order_by(WritingPrompt.level, WritingPrompt.sort_order)))


@router.get("/pronunciation/curriculum")
def pronunciation_curriculum():
    initials = [
        {"sound": "b", "example": "bā", "hanzi": "八", "note": "unaspirated p"},
        {"sound": "p", "example": "pā", "hanzi": "趴", "note": "aspirated p"},
        {"sound": "m", "example": "mā", "hanzi": "妈", "note": "nasal"},
        {"sound": "f", "example": "fā", "hanzi": "发", "note": "labiodental"},
        {"sound": "d", "example": "dā", "hanzi": "搭", "note": "unaspirated t"},
        {"sound": "t", "example": "tā", "hanzi": "他", "note": "aspirated t"},
        {"sound": "n", "example": "nā", "hanzi": "拿", "note": "nasal"},
        {"sound": "l", "example": "lā", "hanzi": "拉", "note": "lateral"},
        {"sound": "g", "example": "gā", "hanzi": "嘎", "note": "unaspirated k"},
        {"sound": "k", "example": "kā", "hanzi": "咖", "note": "aspirated k"},
        {"sound": "h", "example": "hā", "hanzi": "哈", "note": "velar fricative"},
        {"sound": "j", "example": "jī", "hanzi": "鸡", "note": "palatal"},
        {"sound": "q", "example": "qī", "hanzi": "七", "note": "aspirated palatal"},
        {"sound": "x", "example": "xī", "hanzi": "西", "note": "palatal fricative"},
        {"sound": "zh", "example": "zhī", "hanzi": "知", "note": "retroflex"},
        {"sound": "ch", "example": "chī", "hanzi": "吃", "note": "aspirated retroflex"},
        {"sound": "sh", "example": "shī", "hanzi": "诗", "note": "retroflex fricative"},
        {"sound": "r", "example": "rì", "hanzi": "日", "note": "retroflex approximant"},
        {"sound": "z", "example": "zī", "hanzi": "资", "note": "unaspirated affricate"},
        {"sound": "c", "example": "cī", "hanzi": "疵", "note": "aspirated affricate"},
        {"sound": "s", "example": "sī", "hanzi": "思", "note": "alveolar fricative"},
    ]
    finals = [
        {"sound": "a", "type": "simple"}, {"sound": "o", "type": "simple"},
        {"sound": "e", "type": "simple"}, {"sound": "i", "type": "simple"},
        {"sound": "u", "type": "simple"}, {"sound": "ü", "type": "simple"},
        {"sound": "ai", "type": "compound"}, {"sound": "ei", "type": "compound"},
        {"sound": "ao", "type": "compound"}, {"sound": "ou", "type": "compound"},
        {"sound": "an", "type": "nasal"}, {"sound": "en", "type": "nasal"},
        {"sound": "ang", "type": "nasal"}, {"sound": "eng", "type": "nasal"},
        {"sound": "ong", "type": "nasal"}, {"sound": "ia", "type": "compound"},
        {"sound": "ie", "type": "compound"}, {"sound": "iao", "type": "compound"},
        {"sound": "iu", "type": "compound"}, {"sound": "ian", "type": "nasal"},
        {"sound": "in", "type": "nasal"}, {"sound": "iang", "type": "nasal"},
        {"sound": "ing", "type": "nasal"}, {"sound": "iong", "type": "nasal"},
        {"sound": "ua", "type": "compound"}, {"sound": "uo", "type": "compound"},
        {"sound": "uai", "type": "compound"}, {"sound": "ui", "type": "compound"},
        {"sound": "uan", "type": "nasal"}, {"sound": "un", "type": "nasal"},
        {"sound": "uang", "type": "nasal"}, {"sound": "ueng", "type": "nasal"},
        {"sound": "üe", "type": "compound"}, {"sound": "üan", "type": "nasal"},
        {"sound": "ün", "type": "nasal"}, {"sound": "er", "type": "special"},
    ]
    tone_pairs = [
        {"pair": "māma", "hanzi": "妈妈", "meaning": "mother", "pattern": "1-1"},
        {"pair": "máfan", "hanzi": "麻烦", "meaning": "trouble", "pattern": "2-1"},
        {"pair": "nǐ hǎo", "hanzi": "你好", "meaning": "hello", "pattern": "3-3"},
        {"pair": "zàijiàn", "hanzi": "再见", "meaning": "goodbye", "pattern": "4-4"},
        {"pair": "xuéxí", "hanzi": "学习", "meaning": "study", "pattern": "2-2"},
        {"pair": "xièxie", "hanzi": "谢谢", "meaning": "thank you", "pattern": "4-neutral"},
        {"pair": "duìbuqǐ", "hanzi": "对不起", "meaning": "sorry", "pattern": "4-neutral-3"},
        {"pair": "yìqǐ", "hanzi": "一起", "meaning": "together", "pattern": "4-3 (tone sandhi)"},
    ]
    minimal_pairs = [
        {"a": "妈", "b": "马", "pinyin_a": "mā", "pinyin_b": "mǎ", "focus": "tone 1 vs 3"},
        {"a": "是", "b": "四", "pinyin_a": "shì", "pinyin_b": "sì", "focus": "retroflex vs alveolar"},
        {"a": "吃", "b": "词", "pinyin_a": "chī", "pinyin_b": "cí", "focus": "retroflex vs affricate"},
        {"a": "书", "b": "虚", "pinyin_a": "shū", "pinyin_b": "xū", "focus": "retroflex vs palatal"},
        {"a": "来", "b": "赖", "pinyin_a": "lái", "pinyin_b": "lài", "focus": "tone 2 vs 4"},
        {"a": "爸", "b": "怕", "pinyin_a": "bà", "pinyin_b": "pà", "focus": "aspiration b/p"},
    ]
    return {
        "initials": initials,
        "finals": finals,
        "tone_pairs": tone_pairs,
        "minimal_pairs": minimal_pairs,
        "tones": [
            {"tone": 1, "name": "High level", "mark": "ˉ", "example": "mā", "meaning": "mother", "hanzi": "妈"},
            {"tone": 2, "name": "Rising", "mark": "ˊ", "example": "má", "meaning": "hemp", "hanzi": "麻"},
            {"tone": 3, "name": "Low dipping", "mark": "ˇ", "example": "mǎ", "meaning": "horse", "hanzi": "马"},
            {"tone": 4, "name": "Falling", "mark": "ˋ", "example": "mà", "meaning": "to scold", "hanzi": "骂"},
            {"tone": 5, "name": "Neutral", "mark": "·", "example": "ma", "meaning": "question particle", "hanzi": "吗"},
        ],
        "disclaimer": "Browser speech synthesis is used for demo audio. Replace with licensed native-speaker recordings in production.",
    }