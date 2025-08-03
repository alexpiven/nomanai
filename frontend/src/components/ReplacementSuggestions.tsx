import React, { useState, useEffect } from 'react';
import { RefreshCw, Check, ArrowRight, Lightbulb, Loader2, AlertCircle, RotateCcw } from 'lucide-react';
import { Manipulation } from '../types';
import { aiService, AIReplacementResponse } from '../services/aiService';

interface ReplacementSuggestionsProps {
  selectedManipulation: Manipulation | null;
  onApplyReplacement: (originalText: string, replacementText: string) => void;
  onNextSuggestion: () => void;
  currentText: string;
}

const ReplacementSuggestions: React.FC<ReplacementSuggestionsProps> = ({
  selectedManipulation,
  onApplyReplacement,
  onNextSuggestion,
  currentText
}) => {
  const [currentSuggestionIndex, setCurrentSuggestionIndex] = useState(0);
  const [aiSuggestions, setAiSuggestions] = useState<AIReplacementResponse[]>([]);
  const [isLoadingAI, setIsLoadingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Сбрасываем ИИ-предложения при смене манипуляции
  useEffect(() => {
    if (selectedManipulation) {
      setAiSuggestions([]);
      setAiError(null);
      setCurrentSuggestionIndex(0);
    }
  }, [selectedManipulation]);

  const loadAISuggestions = async () => {
    if (!selectedManipulation) return;

    setIsLoadingAI(true);
    setAiError(null);
    setCurrentSuggestionIndex(0);

    try {
      // Очищаем currentText от HTML-кода перед отправкой в ИИ
      const cleanCurrentText = currentText.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
      
      console.log('ReplacementSuggestions - Отправка в ИИ:', {
        originalText: currentText.substring(0, 100) + '...',
        cleanText: cleanCurrentText.substring(0, 100) + '...',
        manipulationText: selectedManipulation.text
      });
      
      const suggestions = await aiService.getMultipleReplacements({
        originalText: cleanCurrentText,
        manipulation: selectedManipulation,
        context: cleanCurrentText
      }, 5);

      setAiSuggestions(suggestions);
    } catch (error) {
      console.error('Ошибка загрузки ИИ-предложений:', error);
      setAiError('Не удалось загрузить ИИ-предложения');
      // Используем fallback предложения
      setAiSuggestions([]);
    } finally {
      setIsLoadingAI(false);
    }
  };

  const handleRetry = () => {
    loadAISuggestions();
  };

  if (!selectedManipulation) {
    return (
      <div className="p-4 text-center">
        <div className="text-gray-400 text-4xl mb-4">💡</div>
        <h3 className="text-lg font-medium text-gray-700 mb-2">
          Предложения замен
        </h3>
        <p className="text-sm text-gray-500">
          Выберите манипуляцию в тексте для получения предложений по её замене
        </p>
      </div>
    );
  }

  // Получаем предложения замен
  const getSuggestions = () => {
    // Используем только ИИ-предложения
    if (aiSuggestions.length > 0) {
      return aiSuggestions.map(s => s.replacement);
    }
    
    // Если нет ИИ-предложений, возвращаем пустой массив
    return [];
  };

  const suggestions = getSuggestions();
  const currentSuggestion = suggestions[currentSuggestionIndex] || '';

  const handleApplyReplacement = () => {
    if (currentSuggestion) {
      // Очищаем предложение от HTML-кода перед передачей
      const cleanSuggestion = currentSuggestion.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
      
      console.log('ReplacementSuggestions - Замена:', {
        originalText: selectedManipulation.text,
        replacementText: currentSuggestion,
        cleanSuggestion: cleanSuggestion,
        manipulationType: selectedManipulation.type,
        confidence: selectedManipulation.confidence
      });
      
      // Используем оригинальный текст манипуляции без дополнительной очистки
      // selectedManipulation.text уже содержит чистый текст
      onApplyReplacement(selectedManipulation.text, cleanSuggestion);
    }
  };

  const handleNextSuggestion = () => {
    if (suggestions.length > 0) {
      const nextIndex = (currentSuggestionIndex + 1) % suggestions.length;
      setCurrentSuggestionIndex(nextIndex);
      onNextSuggestion();
    }
  };

  const getCurrentSuggestionInfo = () => {
    if (aiSuggestions.length > 0 && aiSuggestions[currentSuggestionIndex]) {
      return {
        explanation: aiSuggestions[currentSuggestionIndex].explanation,
        confidence: aiSuggestions[currentSuggestionIndex].confidence,
        isAI: true
      };
    }
    return {
      explanation: 'Ожидание предложений от ИИ...',
      confidence: 0.0,
      isAI: false
    };
  };

  const suggestionInfo = getCurrentSuggestionInfo();

  return (
    <div className="p-4 border-t border-gray-200">
      <div className="flex items-center space-x-2 mb-4">
        <Lightbulb className="w-5 h-5 text-yellow-600" />
        <h3 className="text-lg font-semibold text-gray-800">
          Предложение замены
        </h3>
      </div>

      {/* Выбранная манипуляция */}
      <div className="mb-4">
        <h4 className="text-sm font-medium text-gray-700 mb-2">
          Найденная манипуляция:
        </h4>
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-800 font-medium">
            "{selectedManipulation.text}"
          </p>
          <p className="text-xs text-red-600 mt-1">
            {selectedManipulation.type} • {Math.round(selectedManipulation.confidence * 100)}% уверенность
          </p>
        </div>
      </div>

      {/* Кнопка загрузки ИИ-предложений */}
      {!isLoadingAI && !aiError && suggestions.length === 0 && (
        <div className="mb-4">
          <button
            onClick={loadAISuggestions}
            disabled={isLoadingAI}
            className="w-full flex items-center justify-center space-x-2 px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-all duration-200 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
            title="Получить ИИ-предложения по замене"
          >
            <Lightbulb className="w-4 h-4" />
            <span>Получить ИИ-предложения</span>
          </button>
        </div>
      )}

      {/* Индикатор загрузки ИИ */}
      {isLoadingAI && (
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-center space-x-2">
            <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />
            <span className="text-sm text-blue-700">
              Загрузка ИИ-предложений... ~5-10 сек
            </span>
          </div>
        </div>
      )}

      {/* Ошибка ИИ */}
      {aiError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-red-600" />
              <span className="text-sm text-red-700">
                {aiError}
              </span>
            </div>
            <button
              onClick={handleRetry}
              disabled={isLoadingAI}
              className="flex items-center space-x-1 px-2 py-1 text-xs bg-red-100 hover:bg-red-200 text-red-700 rounded transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Повторить запрос"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Повторить</span>
            </button>
          </div>
        </div>
      )}

      {/* Предложение замены - показываем только если есть ИИ-предложения */}
      {!isLoadingAI && !aiError && suggestions.length > 0 && (
        <div className="mb-4">
          <h4 className="text-sm font-medium text-gray-700 mb-2">
            Предлагаемая замена:
          </h4>
          <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-green-800 font-medium">
                "{currentSuggestion}"
              </p>
              {suggestionInfo.isAI && (
                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
                  ИИ
                </span>
              )}
            </div>
            <div className="flex items-center justify-between">
              <p className="text-xs text-green-600">
                Вариант {currentSuggestionIndex + 1} из {suggestions.length}
              </p>
              <p className="text-xs text-green-600">
                Уверенность: {Math.round(suggestionInfo.confidence * 100)}%
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Кнопки действий - показываем только если есть предложения */}
      {!isLoadingAI && !aiError && suggestions.length > 0 && (
        <div className="flex space-x-2">
          <button
            onClick={handleApplyReplacement}
            className="flex-1 flex items-center justify-center space-x-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-all duration-200 hover:shadow-lg"
          >
            <Check className="w-4 h-4" />
            <span>Применить</span>
          </button>
          
          {suggestions.length > 1 && (
            <button
              onClick={handleNextSuggestion}
              className="flex items-center justify-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-all duration-200 hover:shadow-lg"
              title="Следующий вариант"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Еще вариант</span>
            </button>
          )}
        </div>
      )}

      {/* Объяснение улучшения - показываем только если есть ИИ-предложения */}
      {!isLoadingAI && !aiError && suggestions.length > 0 && (
        <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <h4 className="text-sm font-medium text-blue-800 mb-2">
            Почему это лучше:
          </h4>
          <p className="text-xs text-blue-700">
            {suggestionInfo.explanation}
          </p>
        </div>
      )}

      {/* Дополнительные рекомендации */}
      {selectedManipulation.suggestions && selectedManipulation.suggestions.length > 0 && (
        <div className="mt-4">
          <h4 className="text-sm font-medium text-gray-700 mb-2">
            Дополнительные рекомендации:
          </h4>
          <div className="space-y-2">
            {selectedManipulation.suggestions.slice(0, 2).map((suggestion, index) => (
              <div key={index} className="p-2 bg-gray-50 rounded border border-gray-200">
                <p className="text-xs text-gray-700">
                  {suggestion}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ReplacementSuggestions; 