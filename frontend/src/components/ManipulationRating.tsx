import React, { useState, useEffect } from 'react';
import { Manipulation, RatingRequest, RatingResponse } from '../types';
import { ratingService } from '../services/api';

interface ManipulationRatingProps {
  manipulation: Manipulation;
  text: string;
  userId: string;
  onRatingSaved?: (rating: number) => void;
  onClose?: () => void;
}

const ManipulationRating: React.FC<ManipulationRatingProps> = ({
  manipulation,
  text,
  userId,
  onRatingSaved,
  onClose
}) => {
  const [rating, setRating] = useState<number>(5);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<string>('');
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleRatingChange = (newRating: number) => {
    setRating(newRating);
  };

  const handleSubmit = async () => {
    if (!userId) {
      setMessage('Ошибка: ID пользователя не найден');
      return;
    }

    setIsSubmitting(true);
    setMessage('');

    try {
      // Генерируем хеш текста
      const textHash = await generateTextHash(text);

      const ratingRequest: RatingRequest = {
        user_id: userId,
        manipulation_id: manipulation.id,
        rating: rating,
        text_hash: textHash,
        manipulation_text: manipulation.text,
        manipulation_type: manipulation.type,
        original_confidence: manipulation.confidence
      };

      const response: RatingResponse = await ratingService.saveRating(ratingRequest);

      if (response.success) {
        setMessage('Оценка успешно сохранена! Спасибо за обратную связь.');
        setIsSubmitted(true);
        onRatingSaved?.(rating);
        
        // Автоматически закрываем через 2 секунды
        setTimeout(() => {
          onClose?.();
        }, 2000);
      } else {
        setMessage(`Ошибка: ${response.message}`);
      }
    } catch (error) {
      setMessage(`Ошибка сохранения оценки: ${error instanceof Error ? error.message : 'Неизвестная ошибка'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const generateTextHash = async (text: string): Promise<string> => {
    // Простая реализация хеша в браузере
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  const getRatingDescription = (rating: number): string => {
    switch (rating) {
      case 1: return 'Полностью не согласен';
      case 2: return 'Сильно не согласен';
      case 3: return 'Не согласен';
      case 4: return 'Скорее не согласен';
      case 5: return 'Нейтрально';
      case 6: return 'Скорее согласен';
      case 7: return 'Согласен';
      case 8: return 'Сильно согласен';
      case 9: return 'Полностью согласен';
      case 10: return 'Абсолютно согласен';
      default: return '';
    }
  };

  const getManipulationTypeName = (type: string): string => {
    switch (type) {
      case 'emotional_manipulation': return 'Эмоциональная манипуляция';
      case 'logical_manipulation': return 'Логическая манипуляция';
      case 'social_manipulation': return 'Социальная манипуляция';
      case 'language_manipulation': return 'Языковая манипуляция';
      default: return type;
    }
  };

  if (isSubmitted) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
          <div className="text-center">
            <div className="text-green-500 text-6xl mb-4">✓</div>
            <h3 className="text-lg font-semibold mb-2">Спасибо!</h3>
            <p className="text-gray-600">{message}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 max-w-lg w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start mb-4">
          <h3 className="text-lg font-semibold">Оцените точность анализа</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl"
          >
            ×
          </button>
        </div>

        <div className="mb-4">
          <div className="bg-gray-50 p-3 rounded mb-3">
            <p className="text-sm text-gray-600 mb-1">
              <strong>Тип:</strong> {getManipulationTypeName(manipulation.type)}
            </p>
            <p className="text-sm text-gray-600 mb-1">
              <strong>Уверенность системы:</strong> {Math.round(manipulation.confidence * 100)}%
            </p>
            <p className="text-sm font-medium">
              <strong>Найденный текст:</strong>
            </p>
            <p className="text-sm bg-yellow-100 p-2 rounded mt-1">
              "{manipulation.text}"
            </p>
          </div>

          <div className="mb-4">
            <p className="text-sm text-gray-700 mb-2">
              <strong>Объяснение:</strong>
            </p>
            <p className="text-sm text-gray-600 bg-blue-50 p-2 rounded">
              {manipulation.explanation}
            </p>
          </div>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Насколько точно система определила манипуляцию? (1-10)
          </label>
          
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-gray-500">1 - Полностью неверно</span>
            <span className="text-xs text-gray-500">10 - Абсолютно верно</span>
          </div>

          <div className="flex items-center space-x-2 mb-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) => (
              <button
                key={value}
                onClick={() => handleRatingChange(value)}
                className={`w-8 h-8 rounded-full text-sm font-medium transition-colors ${
                  rating >= value
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                }`}
              >
                {value}
              </button>
            ))}
          </div>

          <div className="text-center">
            <span className="text-lg font-semibold text-blue-600">
              {rating} - {getRatingDescription(rating)}
            </span>
          </div>
        </div>

        {message && (
          <div className={`p-3 rounded mb-4 text-sm ${
            message.includes('Ошибка') 
              ? 'bg-red-100 text-red-700' 
              : 'bg-green-100 text-green-700'
          }`}>
            {message}
          </div>
        )}

        <div className="flex justify-end space-x-3">
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-gray-600 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50"
          >
            Отмена
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Сохранение...' : 'Сохранить оценку'}
          </button>
        </div>

        <div className="mt-4 text-xs text-gray-500">
          <p>Ваша оценка поможет улучшить точность анализа для будущих запросов.</p>
          <p>Система будет учитывать ваши предпочтения при анализе похожих манипуляций.</p>
        </div>
      </div>
    </div>
  );
};

export default ManipulationRating; 