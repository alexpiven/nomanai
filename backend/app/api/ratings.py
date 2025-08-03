from fastapi import APIRouter, HTTPException, Depends
from typing import List, Optional
import hashlib
import uuid

from app.models.analysis import (
    RatingRequest, 
    RatingResponse, 
    UserRating
)
from app.services.rating_service import RatingService

router = APIRouter(prefix="/api/ratings", tags=["ratings"])

# Создаем экземпляр сервиса оценок (в продакшене это должно быть через dependency injection)
rating_service = RatingService()

@router.post("/", response_model=RatingResponse)
async def save_rating(rating_request: RatingRequest):
    """Сохранение оценки пользователя"""
    try:
        # Генерируем хеш текста, если не передан
        if not rating_request.text_hash:
            rating_request.text_hash = hashlib.md5(
                rating_request.manipulation_text.encode('utf-8')
            ).hexdigest()
        
        response = rating_service.save_rating(rating_request)
        
        if not response.success:
            raise HTTPException(status_code=400, detail=response.message)
        
        return response
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка сохранения оценки: {str(e)}")

@router.get("/history/{user_id}", response_model=List[UserRating])
async def get_user_history(user_id: str, limit: int = 20):
    """Получение истории оценок пользователя"""
    try:
        if limit > 100:  # Ограничиваем количество записей
            limit = 100
        
        history = rating_service.get_user_rating_history(user_id, limit)
        return history
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка получения истории: {str(e)}")

@router.get("/{rating_id}", response_model=UserRating)
async def get_rating(rating_id: str):
    """Получение конкретной оценки по ID"""
    try:
        rating = rating_service.get_rating_by_id(rating_id)
        
        if not rating:
            raise HTTPException(status_code=404, detail="Оценка не найдена")
        
        return rating
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка получения оценки: {str(e)}")

@router.put("/{rating_id}", response_model=RatingResponse)
async def update_rating(rating_id: str, new_rating: int):
    """Обновление существующей оценки"""
    try:
        if new_rating < 1 or new_rating > 10:
            raise HTTPException(status_code=400, detail="Оценка должна быть от 1 до 10")
        
        response = rating_service.update_rating(rating_id, new_rating)
        
        if not response.success:
            raise HTTPException(status_code=400, detail=response.message)
        
        return response
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка обновления оценки: {str(e)}")

@router.delete("/{rating_id}", response_model=RatingResponse)
async def delete_rating(rating_id: str):
    """Удаление оценки"""
    try:
        response = rating_service.delete_rating(rating_id)
        
        if not response.success:
            raise HTTPException(status_code=400, detail=response.message)
        
        return response
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка удаления оценки: {str(e)}")



@router.get("/similar/{manipulation_type}")
async def get_similar_manipulations(
    manipulation_type: str, 
    text: str, 
    limit: int = 5
):
    """Получение похожих манипуляций для учета опыта"""
    try:
        from app.models.analysis import ManipulationType
        
        try:
            manip_type = ManipulationType(manipulation_type)
        except ValueError:
            raise HTTPException(status_code=400, detail="Неверный тип манипуляции")
        
        if limit > 20:  # Ограничиваем количество записей
            limit = 20
        
        similar = rating_service.get_similar_manipulations(text, manip_type, limit)
        return similar
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка получения похожих манипуляций: {str(e)}") 