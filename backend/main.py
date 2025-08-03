from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import List, Optional
import uvicorn
import os
from dotenv import load_dotenv

# Загрузка переменных окружения
load_dotenv()

# Импорт модулей приложения
from app.services.manipulation_detector import ManipulationDetector
from app.services.rating_service import RatingService
from app.models.analysis import AnalysisRequest, AnalysisResponse, Manipulation
from app.api.ratings import router as ratings_router
import os

app = FastAPI(
    title="Manipulation Detector API",
    description="API для детекции манипуляций в тексте",
    version="1.0.0"
)

# Настройка CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001", "http://127.0.0.1:3000", "http://127.0.0.1:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Инициализация сервисов
openai_api_key = os.getenv("OPENAI_API_KEY")
if not openai_api_key:
    raise ValueError("OPENAI_API_KEY environment variable is required")

# Создаем сервис оценок
rating_service = RatingService()

# Инициализация детектора манипуляций с сервисом оценок
manipulation_detector = ManipulationDetector(openai_api_key, rating_service)

@app.get("/")
async def root():
    """Корневой эндпоинт"""
    return {
        "message": "Manipulation Detector API",
        "version": "1.0.0",
        "status": "active"
    }

@app.post("/api/analyze", response_model=AnalysisResponse)
async def analyze_text(request: AnalysisRequest):
    """
    Анализ текста на предмет манипуляций
    
    Args:
        request: Запрос с текстом для анализа
        
    Returns:
        Результат анализа с найденными манипуляциями
    """
    try:
        if not request.text or len(request.text.strip()) < 10:
            raise HTTPException(
                status_code=400, 
                detail="Текст должен содержать минимум 10 символов"
            )
        
        # Анализ текста с учетом оценок пользователя
        result = await manipulation_detector.analyze_text(
            text=request.text,
            language=request.language,
            user_id=request.user_id,
            fast_mode=request.fast_mode
        )
        
        return result
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/recommendations/{manipulation_type}")
async def get_recommendations(manipulation_type: str):
    """
    Получение рекомендаций для конкретного типа манипуляции
    
    Args:
        manipulation_type: Тип манипуляции
        
    Returns:
        Список рекомендаций
    """
    try:
        recommendations = manipulation_detector.get_recommendations(manipulation_type)
        return {
            "manipulation_type": manipulation_type,
            "suggestions": recommendations
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/health")
async def health_check():
    """Проверка состояния API"""
    return {
        "status": "healthy",
        "timestamp": "2024-01-01T00:00:00Z"
    }

@app.post("/api/clear-cache")
async def clear_cache():
    """Очистка всего кэша и истории"""
    try:
        # Очищаем кэш в детекторе манипуляций
        manipulation_detector.clear_cache()
        
        # Очищаем историю в рейтинговом сервисе
        rating_service.clear_history()
        
        return {
            "success": True,
            "message": "Весь кэш и история очищены",
            "timestamp": "2024-01-01T00:00:00Z"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка очистки кэша: {str(e)}")

# Подключаем роуты для оценок
app.include_router(ratings_router)

# Подключаем роуты для ИИ
from app.api.ai import router as ai_router
app.include_router(ai_router)

@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    """Глобальный обработчик исключений"""
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Внутренняя ошибка сервера",
            "error": str(exc)
        }
    )

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True
    ) 