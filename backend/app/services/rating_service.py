import hashlib
import json
import uuid
from typing import Dict, List, Optional, Tuple
from datetime import datetime, timedelta
from app.models.analysis import (
    UserRating, 
    RatingRequest, 
    RatingResponse, 
    ManipulationType
)

class RatingService:
    """Сервис для работы с оценками пользователей"""
    
    def __init__(self):
        """Инициализация сервиса оценок"""
        # В памяти храним оценки (в продакшене это должна быть база данных)
        self.ratings: Dict[str, UserRating] = {}
        self.user_stats: Dict[str, Dict] = {}
        
        # Очищаем историю при инициализации
        self.clear_history()
        
    def clear_history(self):
        """Очистка всей истории оценок и статистики"""
        self.ratings.clear()
        self.user_stats.clear()
        print("История оценок очищена")
        
    def _generate_text_hash(self, text: str) -> str:
        """Генерация хеша текста для идентификации"""
        return hashlib.md5(text.encode('utf-8')).hexdigest()
    
    def _generate_rating_id(self) -> str:
        """Генерация уникального ID для оценки"""
        return str(uuid.uuid4())
    
    def save_rating(self, rating_request: RatingRequest) -> RatingResponse:
        """Сохранение оценки пользователя"""
        try:
            # Создаем новую оценку
            rating = UserRating(
                id=self._generate_rating_id(),
                user_id=rating_request.user_id,
                manipulation_id=rating_request.manipulation_id,
                rating=rating_request.rating,
                text_hash=rating_request.text_hash,
                manipulation_text=rating_request.manipulation_text,
                manipulation_type=rating_request.manipulation_type,
                original_confidence=rating_request.original_confidence,
                created_at=datetime.utcnow()
            )
            
            # Сохраняем оценку
            self.ratings[rating.id] = rating
            
            # Обновляем статистику пользователя
            self._update_user_stats(rating)
            
            return RatingResponse(
                success=True,
                message="Оценка успешно сохранена",
                rating_id=rating.id
            )
            
        except Exception as e:
            return RatingResponse(
                success=False,
                message=f"Ошибка сохранения оценки: {str(e)}",
                rating_id=None
            )
    
    def _update_user_stats(self, rating: UserRating):
        """Обновление статистики пользователя"""
        user_id = rating.user_id
        
        if user_id not in self.user_stats:
            self.user_stats[user_id] = {
                'total_ratings': 0,
                'ratings_sum': 0,
                'ratings_by_type': {},
                'confidence_adjustments': {},
                'recent_ratings': []
            }
        
        stats = self.user_stats[user_id]
        
        # Обновляем общую статистику
        stats['total_ratings'] += 1
        stats['ratings_sum'] += rating.rating
        
        # Обновляем статистику по типам
        type_key = rating.manipulation_type.value
        if type_key not in stats['ratings_by_type']:
            stats['ratings_by_type'][type_key] = {
                'count': 0,
                'sum': 0,
                'average': 0
            }
        
        type_stats = stats['ratings_by_type'][type_key]
        type_stats['count'] += 1
        type_stats['sum'] += rating.rating
        type_stats['average'] = type_stats['sum'] / type_stats['count']
        
        # Вычисляем корректировки уверенности
        self._calculate_confidence_adjustments(user_id)
        
        # Добавляем в недавние оценки (последние 50)
        stats['recent_ratings'].append({
            'rating_id': rating.id,
            'rating': rating.rating,
            'type': rating.manipulation_type.value,
            'original_confidence': rating.original_confidence,
            'created_at': rating.created_at.isoformat()
        })
        
        # Ограничиваем количество недавних оценок
        if len(stats['recent_ratings']) > 50:
            stats['recent_ratings'] = stats['recent_ratings'][-50:]
    
    def _calculate_confidence_adjustments(self, user_id: str):
        """Вычисление корректировок уверенности на основе оценок пользователя"""
        if user_id not in self.user_stats:
            return
        
        stats = self.user_stats[user_id]
        adjustments = {}
        
        for type_key, type_stats in stats['ratings_by_type'].items():
            if type_stats['count'] < 3:  # Нужно минимум 3 оценки для корректировки
                adjustments[type_key] = 1.0  # Нейтральная корректировка
                continue
            
            # Вычисляем корректировку на основе средней оценки
            average_rating = type_stats['average']
            
            # Нормализуем оценку от 1-10 к 0-1
            normalized_rating = (average_rating - 1) / 9
            
            # Вычисляем корректировку
            # Если пользователь ставит высокие оценки (8-10), значит система недооценивает
            # Если пользователь ставит низкие оценки (1-3), значит система переоценивает
            if normalized_rating > 0.7:  # Высокие оценки пользователя
                adjustment = 1.2  # Увеличиваем уверенность системы
            elif normalized_rating < 0.3:  # Низкие оценки пользователя
                adjustment = 0.8  # Уменьшаем уверенность системы
            else:  # Средние оценки
                adjustment = 1.0  # Нейтральная корректировка
            
            adjustments[type_key] = adjustment
        
        stats['confidence_adjustments'] = adjustments
    

    
    def get_confidence_adjustments(self, user_id: str) -> Dict[str, float]:
        """Получение корректировок уверенности для пользователя"""
        if user_id not in self.user_stats:
            return {}
        
        return self.user_stats[user_id].get('confidence_adjustments', {})
    
    def get_similar_manipulations(self, text: str, manipulation_type: ManipulationType, limit: int = 5) -> List[UserRating]:
        """Поиск похожих манипуляций для учета опыта пользователя"""
        text_hash = self._generate_text_hash(text)
        similar_ratings = []
        
        for rating in self.ratings.values():
            if (rating.manipulation_type == manipulation_type and 
                rating.text_hash != text_hash):
                similar_ratings.append(rating)
        
        # Сортируем по релевантности (можно улучшить алгоритм)
        similar_ratings.sort(key=lambda x: x.created_at, reverse=True)
        
        return similar_ratings[:limit]
    
    def get_user_rating_history(self, user_id: str, limit: int = 20) -> List[UserRating]:
        """Получение истории оценок пользователя"""
        user_ratings = [
            rating for rating in self.ratings.values() 
            if rating.user_id == user_id
        ]
        
        # Сортируем по дате создания
        user_ratings.sort(key=lambda x: x.created_at, reverse=True)
        
        return user_ratings[:limit]
    
    def get_rating_by_id(self, rating_id: str) -> Optional[UserRating]:
        """Получение оценки по ID"""
        return self.ratings.get(rating_id)
    
    def update_rating(self, rating_id: str, new_rating: int) -> RatingResponse:
        """Обновление существующей оценки"""
        if rating_id not in self.ratings:
            return RatingResponse(
                success=False,
                message="Оценка не найдена",
                rating_id=None
            )
        
        try:
            rating = self.ratings[rating_id]
            
            # Обновляем статистику (убираем старую оценку)
            self._remove_rating_from_stats(rating)
            
            # Обновляем оценку
            rating.rating = new_rating
            rating.created_at = datetime.utcnow()
            
            # Обновляем статистику (добавляем новую оценку)
            self._update_user_stats(rating)
            
            return RatingResponse(
                success=True,
                message="Оценка успешно обновлена",
                rating_id=rating_id
            )
            
        except Exception as e:
            return RatingResponse(
                success=False,
                message=f"Ошибка обновления оценки: {str(e)}",
                rating_id=None
            )
    
    def _remove_rating_from_stats(self, rating: UserRating):
        """Удаление оценки из статистики"""
        user_id = rating.user_id
        
        if user_id not in self.user_stats:
            return
        
        stats = self.user_stats[user_id]
        
        # Обновляем общую статистику
        stats['total_ratings'] -= 1
        stats['ratings_sum'] -= rating.rating
        
        # Обновляем статистику по типам
        type_key = rating.manipulation_type.value
        if type_key in stats['ratings_by_type']:
            type_stats = stats['ratings_by_type'][type_key]
            type_stats['count'] -= 1
            type_stats['sum'] -= rating.rating
            
            if type_stats['count'] > 0:
                type_stats['average'] = type_stats['sum'] / type_stats['count']
            else:
                del stats['ratings_by_type'][type_key]
        
        # Удаляем из недавних оценок
        stats['recent_ratings'] = [
            r for r in stats['recent_ratings'] 
            if r['rating_id'] != rating.id
        ]
    
    def delete_rating(self, rating_id: str) -> RatingResponse:
        """Удаление оценки"""
        if rating_id not in self.ratings:
            return RatingResponse(
                success=False,
                message="Оценка не найдена",
                rating_id=None
            )
        
        try:
            rating = self.ratings[rating_id]
            
            # Удаляем из статистики
            self._remove_rating_from_stats(rating)
            
            # Удаляем оценку
            del self.ratings[rating_id]
            
            return RatingResponse(
                success=True,
                message="Оценка успешно удалена",
                rating_id=rating_id
            )
            
        except Exception as e:
            return RatingResponse(
                success=False,
                message=f"Ошибка удаления оценки: {str(e)}",
                rating_id=None
            )
    
 