import { Manipulation } from '../types';

export interface AIReplacementRequest {
  originalText: string;
  manipulation: Manipulation;
  context: string;
}

export interface AIReplacementResponse {
  replacement: string;
  explanation: string;
  confidence: number;
}

export interface AITextRewriteRequest {
  originalText: string;
  manipulations: Manipulation[];
  preserveContext: boolean;
}

export interface AITextRewriteResponse {
  rewrittenText: string;
  changes: Array<{
    original: string;
    replacement: string;
    manipulationType: string;
  }>;
  summary: string;
}

class AIService {
  private baseUrl = ''; // Используем относительные пути для работы через proxy

  /**
   * Получить предложение замены для конкретной манипуляции
   */
  async getReplacementSuggestion(request: AIReplacementRequest): Promise<AIReplacementResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/api/ai/replace`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          original_text: request.originalText,
          manipulation: {
            text: request.manipulation.text,
            type: request.manipulation.type,
            confidence: request.manipulation.confidence,
            explanation: request.manipulation.explanation
          },
          context: request.context
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return {
        replacement: data.replacement,
        explanation: data.explanation,
        confidence: data.confidence
      };
    } catch (error) {
      console.error('Ошибка при получении предложения замены:', error);
      throw new Error('Не удалось получить предложение замены от ИИ сервиса');
    }
  }

  /**
   * Получить несколько вариантов замен для манипуляции
   */
  async getMultipleReplacements(request: AIReplacementRequest, count: number = 3): Promise<AIReplacementResponse[]> {
    try {
      console.log('aiService - Отправка запроса:', {
        url: `${this.baseUrl}/api/ai/replace-multiple`,
        request: {
          original_text: request.originalText,
          manipulation: request.manipulation,
          context: request.context,
          count: count
        }
      });

      const response = await fetch(`${this.baseUrl}/api/ai/replace-multiple`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          original_text: request.originalText,
          manipulation: {
            text: request.manipulation.text,
            type: request.manipulation.type,
            confidence: request.manipulation.confidence,
            explanation: request.manipulation.explanation
          },
          context: request.context,
          count: count
        }),
      });

      console.log('aiService - Ответ сервера:', {
        status: response.status,
        ok: response.ok,
        statusText: response.statusText
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('aiService - Ошибка HTTP:', errorText);
        throw new Error(`HTTP error! status: ${response.status} - ${errorText}`);
      }

      const data = await response.json();
      console.log('aiService - Полученные данные:', data);

      return data.replacements.map((item: any) => ({
        replacement: item.replacement,
        explanation: item.explanation,
        confidence: item.confidence
      }));
    } catch (error) {
      console.error('aiService - Ошибка при получении множественных замен:', error);
      throw new Error('Не удалось получить предложения замен от ИИ сервиса');
    }
  }

  /**
   * Полностью переписать текст, убрав все манипуляции
   */
  async rewriteText(request: AITextRewriteRequest): Promise<AITextRewriteResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/api/ai/rewrite`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          original_text: request.originalText,
          manipulations: request.manipulations.map(m => ({
            text: m.text,
            type: m.type,
            confidence: m.confidence,
            explanation: m.explanation
          })),
          preserve_context: request.preserveContext
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      // Очищаем rewritten_text от HTML-кода
      const cleanRewrittenText = data.rewritten_text.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
      
      console.log('aiService - Переработка текста:', {
        originalText: data.rewritten_text,
        cleanText: cleanRewrittenText,
        changesCount: data.changes.length
      });
      
      return {
        rewrittenText: cleanRewrittenText,
        changes: data.changes,
        summary: data.summary
      };
    } catch (error) {
      console.error('Ошибка при переписывании текста:', error);
      throw new Error('Не удалось переработать текст через ИИ сервис');
    }
  }



  /**
   * Проверить статус ИИ сервиса
   */
  async checkAIStatus(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/api/ai/health`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      return response.ok;
    } catch (error) {
      console.error('ИИ сервис недоступен:', error);
      return false;
    }
  }
}

export const aiService = new AIService(); 