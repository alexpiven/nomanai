import axios from 'axios';
import { 
  AnalysisResult, 
  Manipulation, 
  UserRating, 
  RatingRequest, 
  RatingResponse
} from '../types';

// Создание axios инстанса
const apiClient = axios.create({
  baseURL: '', // Используем относительные пути для работы через proxy
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Интерфейсы для API (реальный формат от backend)
interface AnalysisRequest {
  text: string;
  language?: string;
  user_id?: string;
  model_preference?: string;  // fast, accurate, ultra_fast
}

interface ApiManipulation {
  id: string;
  text: string;
  start: number;
  end: number;
  score: number;
  type: string;
  explanation: string;
  suggestions: string[];
  confidence: number;
}

interface ApiAnalysisResponse {
  manipulations: ApiManipulation[];
  total_score: number;
  suggestions: string[];
  processing_time: number;
}

interface RecommendationResponse {
  manipulation_type: string;
  suggestions: string[];
}

// Функция для преобразования типа манипуляции
function normalizeManipulationType(apiType: string): string {
  return apiType; // Теперь используем оригинальные типы
}

// Функция для преобразования API ответа в формат frontend
function transformApiResponse(apiResponse: ApiAnalysisResponse): AnalysisResult {
  return {
    manipulations: apiResponse.manipulations.map(apiManipulation => ({
      id: apiManipulation.id,
      text: apiManipulation.text,
      start: apiManipulation.start,
      end: apiManipulation.end,
      type: normalizeManipulationType(apiManipulation.type) as any,
      confidence: apiManipulation.confidence, // Оставляем как десятичную дробь
      explanation: apiManipulation.explanation,
      suggestions: apiManipulation.suggestions
    })),
    total_score: apiResponse.total_score,
    suggestions: apiResponse.suggestions,
    processing_time: apiResponse.processing_time
  };
}

// Сервис для работы с API
export const textAnalysisService = {
  // Анализ текста
  async analyzeText(text: string, language: string = 'ru', user_id?: string, model_preference: string = 'fast'): Promise<AnalysisResult> {
    try {
      const response = await apiClient.post<ApiAnalysisResponse>('/api/analyze', {
        text,
        language,
        user_id,
        model_preference,
      });
      
      return transformApiResponse(response.data);
    } catch (error) {
      console.error('Ошибка анализа текста:', error);
      throw new Error('Не удалось проанализировать текст');
    }
  },

  // Получение рекомендаций для типа манипуляции
  async getRecommendations(manipulationType: string): Promise<string[]> {
    try {
      const response = await apiClient.get<RecommendationResponse>(
        `/api/recommendations/${manipulationType}`
      );
      
      return response.data.suggestions;
    } catch (error) {
      console.error('Ошибка получения рекомендаций:', error);
      return [];
    }
  },

  // Проверка состояния API
  async healthCheck(): Promise<boolean> {
    try {
      await apiClient.get('/api/health');
      return true;
    } catch (error) {
      console.error('API недоступен:', error);
      return false;
    }
  },

  // Получение доступных моделей
  async getAvailableModels(): Promise<any> {
    try {
      const response = await apiClient.get('/api/ai/models');
      return response.data;
    } catch (error) {
      console.error('Ошибка получения моделей:', error);
      return {
        models: {
          fast: "gpt-3.5-turbo",
          accurate: "gpt-4",
          ultra_fast: "gpt-3.5-turbo-16k"
        },
        default: "fast"
      };
    }
  },
};

// Сервис для работы с оценками
export const ratingService = {
  // Сохранение оценки
  async saveRating(ratingRequest: RatingRequest): Promise<RatingResponse> {
    try {
      const response = await apiClient.post<RatingResponse>('/api/ratings/', ratingRequest);
      return response.data;
    } catch (error) {
      console.error('Ошибка сохранения оценки:', error);
      throw new Error('Не удалось сохранить оценку');
    }
  },



  // Получение истории оценок пользователя
  async getUserHistory(userId: string, limit: number = 20): Promise<UserRating[]> {
    try {
      const response = await apiClient.get<UserRating[]>(`/api/ratings/history/${userId}?limit=${limit}`);
      return response.data;
    } catch (error) {
      console.error('Ошибка получения истории:', error);
      throw new Error('Не удалось получить историю оценок');
    }
  },

  // Получение конкретной оценки
  async getRating(ratingId: string): Promise<UserRating> {
    try {
      const response = await apiClient.get<UserRating>(`/api/ratings/${ratingId}`);
      return response.data;
    } catch (error) {
      console.error('Ошибка получения оценки:', error);
      throw new Error('Не удалось получить оценку');
    }
  },

  // Обновление оценки
  async updateRating(ratingId: string, newRating: number): Promise<RatingResponse> {
    try {
      const response = await apiClient.put<RatingResponse>(`/api/ratings/${ratingId}?new_rating=${newRating}`);
      return response.data;
    } catch (error) {
      console.error('Ошибка обновления оценки:', error);
      throw new Error('Не удалось обновить оценку');
    }
  },

  // Удаление оценки
  async deleteRating(ratingId: string): Promise<RatingResponse> {
    try {
      const response = await apiClient.delete<RatingResponse>(`/api/ratings/${ratingId}`);
      return response.data;
    } catch (error) {
      console.error('Ошибка удаления оценки:', error);
      throw new Error('Не удалось удалить оценку');
    }
  },



  // Получение похожих манипуляций
  async getSimilarManipulations(manipulationType: string, text: string, limit: number = 5): Promise<UserRating[]> {
    try {
      const response = await apiClient.get<UserRating[]>(
        `/api/ratings/similar/${manipulationType}?text=${encodeURIComponent(text)}&limit=${limit}`
      );
      return response.data;
    } catch (error) {
      console.error('Ошибка получения похожих манипуляций:', error);
      throw new Error('Не удалось получить похожие манипуляции');
    }
  },
};

 