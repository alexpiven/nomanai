from pydantic import BaseModel, Field
from typing import List, Optional
from enum import Enum
from datetime import datetime

class ManipulationType(str, Enum):
    """Типы манипуляций"""
    EMOTIONAL = "emotional_manipulation"
    LOGICAL = "logical_manipulation"
    SOCIAL = "social_manipulation"
    LANGUAGE = "language_manipulation"

class Manipulation(BaseModel):
    """Модель манипуляции"""
    id: str = Field(..., description="Уникальный идентификатор")
    text: str = Field(..., description="Текст манипуляции")
    start: int = Field(..., description="Начальная позиция в тексте")
    end: int = Field(..., description="Конечная позиция в тексте")
    score: float = Field(..., ge=0.0, le=1.0, description="Оценка манипуляции (0-1)")
    type: ManipulationType = Field(..., description="Тип манипуляции")
    explanation: str = Field(..., description="Объяснение манипуляции")
    suggestions: List[str] = Field(..., description="Рекомендации по исправлению")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Уверенность в классификации")

class AnalysisRequest(BaseModel):
    """Запрос на анализ текста"""
    text: str = Field(..., min_length=10, description="Текст для анализа")
    language: str = Field(default="ru", description="Язык текста")
    user_id: Optional[str] = Field(None, description="ID пользователя для учета оценок")
    fast_mode: bool = Field(default=False, description="Быстрый режим анализа (только паттерны)")
    model_preference: Optional[str] = Field(default="fast", description="Предпочтение модели: fast, accurate, ultra_fast")

class AnalysisResponse(BaseModel):
    """Ответ с результатом анализа"""
    manipulations: List[Manipulation] = Field(..., description="Найденные манипуляции")
    total_score: float = Field(..., ge=0.0, le=1.0, description="Общий счет манипуляций")
    suggestions: List[str] = Field(..., description="Общие рекомендации")
    processing_time: Optional[float] = Field(None, description="Время обработки в секундах")

class RecommendationRequest(BaseModel):
    """Запрос на получение рекомендаций"""
    manipulation_type: ManipulationType = Field(..., description="Тип манипуляции")
    context: Optional[str] = Field(None, description="Контекст для персонализации")

class RecommendationResponse(BaseModel):
    """Ответ с рекомендациями"""
    manipulation_type: ManipulationType = Field(..., description="Тип манипуляции")
    suggestions: List[str] = Field(..., description="Список рекомендаций")
    examples: List[str] = Field(..., description="Примеры исправлений")

# Новые модели для системы оценок
class UserRating(BaseModel):
    """Модель оценки пользователя"""
    id: str = Field(..., description="Уникальный идентификатор оценки")
    user_id: str = Field(..., description="ID пользователя")
    manipulation_id: str = Field(..., description="ID манипуляции")
    rating: int = Field(..., ge=1, le=10, description="Оценка от 1 до 10")
    text_hash: str = Field(..., description="Хеш анализируемого текста")
    manipulation_text: str = Field(..., description="Текст манипуляции")
    manipulation_type: ManipulationType = Field(..., description="Тип манипуляции")
    original_confidence: float = Field(..., description="Исходная уверенность системы")
    created_at: datetime = Field(default_factory=datetime.utcnow, description="Время создания оценки")

class RatingRequest(BaseModel):
    """Запрос на сохранение оценки"""
    user_id: str = Field(..., description="ID пользователя")
    manipulation_id: str = Field(..., description="ID манипуляции")
    rating: int = Field(..., ge=1, le=10, description="Оценка от 1 до 10")
    text_hash: str = Field(..., description="Хеш анализируемого текста")
    manipulation_text: str = Field(..., description="Текст манипуляции")
    manipulation_type: ManipulationType = Field(..., description="Тип манипуляции")
    original_confidence: float = Field(..., description="Исходная уверенность системы")

class RatingResponse(BaseModel):
    """Ответ на сохранение оценки"""
    success: bool = Field(..., description="Успешность операции")
    message: str = Field(..., description="Сообщение о результате")
    rating_id: Optional[str] = Field(None, description="ID созданной оценки")

 