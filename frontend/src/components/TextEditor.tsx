import React, { useState, useEffect, useCallback } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { AnalysisResult, Manipulation } from '../types';
import { textAnalysisService } from '../services/api';
import EditableTextHighlight from './EditableTextHighlight';
import ManipulationLegend, { FilterState } from './ManipulationLegend';
import ManipulationRating from './ManipulationRating';
import ModelSelector from './ModelSelector';
import { CheckCircle, AlertCircle, Zap, Loader2, RotateCcw } from 'lucide-react';
import { getConfidenceLevelById } from '../utils/colorUtils';

interface TextEditorProps {
  onAnalysisStart?: () => void;
  onAnalysisComplete: (result: AnalysisResult | null) => void;
  selectedManipulation: Manipulation | null;
  onManipulationSelect: (manipulation: Manipulation | null) => void;
  onTextChange?: (text: string) => void;
  onApplyReplacement?: (originalText: string, replacementText: string) => void;
  initialText?: string;
  userId?: string;
  analysisResult?: AnalysisResult | null; // Добавляем пропс для синхронизации
}

const TextEditor: React.FC<TextEditorProps> = ({
  onAnalysisStart,
  onAnalysisComplete,
  selectedManipulation,
  onManipulationSelect,
  onTextChange,
  onApplyReplacement,
  initialText = '',
  userId,
  analysisResult: externalAnalysisResult
}) => {
  const [text, setText] = useState(initialText);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // DEBUG: Логирование состояния text
  console.log('🔍 TextEditor - text state:', {
    text: text.substring(0, 200) + '...',
    hasHTML: text.includes('<span') || text.includes('cursor-pointer'),
    textLength: text.length
  });
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisStartTime, setAnalysisStartTime] = useState<number | null>(null);
  const [estimatedTime, setEstimatedTime] = useState<string>('');
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [analysisTimeout, setAnalysisTimeout] = useState<ReturnType<typeof setTimeout> | null>(null);
  const [apiStatus, setApiStatus] = useState<'connected' | 'disconnected' | 'checking'>('checking');
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [ratingManipulation, setRatingManipulation] = useState<Manipulation | null>(null);
  const [filters, setFilters] = useState<FilterState>({
    confidenceLevels: [],
    manipulationTypes: []
  });
  // const [textHistory, setTextHistory] = useState<string[]>([]);
  const [hasChanges, setHasChanges] = useState(false);
  const [selectedModel, setSelectedModel] = useState('fast');
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Симуляция прогресса анализа
  useEffect(() => {
    let progressInterval: NodeJS.Timeout;
    
    if (isAnalyzing) {
      setAnalysisProgress(0);
      setAnalysisStartTime(Date.now());
      
      progressInterval = setInterval(() => {
        setAnalysisProgress(prev => {
          if (prev >= 90) return prev; // Останавливаемся на 90% до получения результата
          return prev + Math.random() * 15;
        });
      }, 500);
    } else {
      setAnalysisProgress(0);
      setAnalysisStartTime(null);
      setEstimatedTime('');
    }

    return () => {
      if (progressInterval) {
        clearInterval(progressInterval);
      }
    };
  }, [isAnalyzing]);

  // Расчет примерного времени ожидания
  useEffect(() => {
    if (analysisStartTime && isAnalyzing) {
      const elapsed = (Date.now() - analysisStartTime) / 1000;
      const estimated = Math.max(3, Math.min(15, elapsed * 1.5)); // 3-15 секунд
      setEstimatedTime(`${Math.round(estimated)} сек`);
    }
  }, [analysisStartTime, isAnalyzing]);

  // Обновляем текст при изменении initialText
  useEffect(() => {
    const cleanInitialText = initialText.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    
    if (cleanInitialText !== text.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim()) {
      // ИСПРАВЛЕНИЕ: Устанавливаем ЧИСТЫЙ текст в локальный state
      setText(cleanInitialText);
      
      if (onTextChange) {
        onTextChange(cleanInitialText);
      }
      
      console.log('TextEditor - Обновление initialText:', {
        originalInitialText: initialText.substring(0, 100) + '...',
        cleanInitialText: cleanInitialText.substring(0, 100) + '...',
        hadHTML: initialText !== cleanInitialText
      });
      
      // Убираем автоматический анализ - теперь только по кнопке
      setHasChanges(false);
    }
  }, [initialText]);

  // Проверка статуса API при загрузке
  useEffect(() => {
    checkApiStatus();
  }, []);

  // Синхронизируем analysisResult с пропсами
  useEffect(() => {
    if (externalAnalysisResult !== analysisResult) {
      setAnalysisResult(externalAnalysisResult || null);
    }
  }, [externalAnalysisResult, analysisResult]);

  const checkApiStatus = async () => {
    setApiStatus('checking');
    try {
      const isHealthy = await textAnalysisService.healthCheck();
      setApiStatus(isHealthy ? 'connected' : 'disconnected');
    } catch (error) {
      setApiStatus('disconnected');
    }
  };

  // Функция для анализа текста с задержкой (как в документации)
  const analyzeTextWithDelay = useCallback((text: string) => {
    if (analysisTimeout) {
      clearTimeout(analysisTimeout);
    }

    const timeout = setTimeout(async () => {
      if (text.trim().length < 10) {
        setAnalysisResult(null);
        onAnalysisComplete(null);
        setIsAnalyzing(false);
        return;
      }

      setIsAnalyzing(true);
      setAnalysisError(null);

      try {
        let result: AnalysisResult;
        
        if (apiStatus === 'connected') {
          result = await textAnalysisService.analyzeText(text, 'ru', userId, selectedModel);
        } else {
          // Демо-режим с задержкой
          await new Promise(resolve => setTimeout(resolve, 2000));
          result = {
            manipulations: [],
            total_score: 0,
            suggestions: ['Демо-режим: анализ недоступен'],
            processing_time: 2.0
          };
        }

        setAnalysisResult(result);
        onAnalysisComplete(result);
        setAnalysisProgress(100);
        
        // Небольшая задержка перед сбросом состояния
        setTimeout(() => {
          setIsAnalyzing(false);
        }, 500);
        
      } catch (error) {
        console.error('Ошибка анализа:', error);
        setAnalysisResult(null);
        onAnalysisComplete(null);
        setAnalysisError('Не удалось проанализировать текст');
        setIsAnalyzing(false);
      }
    }, 1000);

    setAnalysisTimeout(timeout);
  }, [analysisTimeout, apiStatus, userId, onAnalysisComplete, selectedModel]);

  const handleTextChange = (content: string) => {
    // Блокируем редактирование во время анализа
    if (isAnalyzing) {
      return;
    }

    const cleanText = content.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    
    // ИСПРАВЛЕНИЕ: Устанавливаем ЧИСТЫЙ текст в локальный state
    setText(cleanText);
    
    if (onTextChange) {
      onTextChange(cleanText);
    }
    
    console.log('TextEditor - Изменение текста:', {
      originalContent: content.substring(0, 100) + '...',
      cleanText: cleanText.substring(0, 100) + '...',
      hadHTML: content !== cleanText
    });
    
    // Убираем автоматический анализ - теперь только по кнопке
    setHasChanges(true);
  };

  const handleManipulationClick = (manipulation: Manipulation) => {
    onManipulationSelect(manipulation);
  };

  const handleRateManipulation = (manipulation: Manipulation) => {
    setRatingManipulation(manipulation);
    setShowRatingModal(true);
  };

  const handleRatingSaved = (rating: number) => {
    console.log('Оценка сохранена:', rating);
    setShowRatingModal(false);
    setRatingManipulation(null);
  };

  const handleCloseRatingModal = () => {
    setShowRatingModal(false);
    setRatingManipulation(null);
  };

  const handleFilterChange = (newFilters: FilterState) => {
    setFilters(newFilters);
  };

  // Функция для фильтрации манипуляций
  const getFilteredManipulations = () => {
    if (!analysisResult) return [];
    
    return analysisResult.manipulations.filter(manipulation => {
      // Фильтр по уровню уверенности
      if (filters.confidenceLevels.length > 0) {
        const shouldInclude = filters.confidenceLevels.some(level => {
          const { min, max } = getConfidenceLevelById(level);
          return manipulation.confidence >= min && manipulation.confidence < max;
        });
        if (!shouldInclude) return false;
      }

      // Фильтр по типу манипуляции
      if (filters.manipulationTypes.length > 0) {
        if (!filters.manipulationTypes.includes(manipulation.type)) {
          return false;
        }
      }

      return true;
    });
  };

  // Обработчик применения замены - используем пропс из App.tsx
  const handleApplyReplacement = (originalText: string, replacementText: string) => {
    if (onApplyReplacement) {
      onApplyReplacement(originalText, replacementText);
    }
  };

  const handleTextRewrite = (rewrittenText: string, changes: any[]) => {
    console.log('Переработка текста:', { rewrittenText, changesCount: changes.length });
    
    // Очищаем rewrittenText от HTML-кода
    const cleanRewrittenText = rewrittenText.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    
    console.log('Очищенный текст:', { 
      original: rewrittenText, 
      cleaned: cleanRewrittenText,
      wasChanged: cleanRewrittenText !== rewrittenText 
    });
    
    // ИСПРАВЛЕНИЕ: Устанавливаем ЧИСТЫЙ текст в локальный state
    setText(cleanRewrittenText);
    
    if (onTextChange) {
      onTextChange(cleanRewrittenText);
    }
    
    // Сбрасываем анализ, так как текст полностью переписан
    setAnalysisResult(null);
    
    // Помечаем, что есть изменения для повторного анализа
    setHasChanges(true);
  };

  const handleRestore = () => {
    // Здесь можно добавить логику для отмены изменений
    setHasChanges(false);
    console.log('Изменения отменены');
  };

  const handleRetryAnalysis = () => {
    const cleanText = text.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    if (cleanText.length >= 10) {
      analyzeTextWithDelay(cleanText);
    }
  };

  // Функция для ручного анализа по кнопке
  const handleManualAnalysis = () => {
    const cleanText = text.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    if (cleanText.length >= 10) {
      // Уведомляем родительский компонент о начале анализа
      if (onAnalysisStart) {
        onAnalysisStart();
      }
      analyzeTextWithDelay(cleanText);
      setHasChanges(false);
    }
  };

  const quillModules = {
    toolbar: false,
  };

  const quillFormats = [
    'bold', 'italic', 'underline',
    'list', 'bullet'
  ];

  useEffect(() => {
    return () => {
      if (analysisTimeout) {
        clearTimeout(analysisTimeout);
      }
    };
  }, [analysisTimeout]);

  return (
    <div className="flex-1 flex flex-col card-modern overflow-hidden transition-colors duration-200">
      {/* Заголовок редактора */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50 transition-colors duration-200">
        <div className="flex items-center space-x-3 min-w-0 flex-1">
          <div className="p-1.5 bg-blue-100 rounded-lg flex-shrink-0">
            <Zap className="w-5 h-5 text-blue-600" />
          </div>
                      <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold text-gray-800 truncate">Текстовый анализатор</h2>
            </div>
        </div>
        
        <div className="flex items-center space-x-3 flex-shrink-0 ml-6">
          {/* Выбор модели */}
          <ModelSelector
            selectedModel={selectedModel}
            onModelChange={setSelectedModel}
          />
          
          {/* Кнопка анализа */}
          <button
            onClick={handleManualAnalysis}
            disabled={isAnalyzing || text.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length < 10}
            className={`flex items-center space-x-2 px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
              isAnalyzing || text.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length < 10
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : hasChanges
                ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm hover:shadow-md'
                : 'bg-green-600 hover:bg-green-700 text-white shadow-sm hover:shadow-md'
            }`}
            title={
              isAnalyzing ? 'Анализ в процессе...' :
              text.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length < 10 ? 'Введите минимум 10 символов' :
              hasChanges ? 'Анализировать изменения' : 'Повторить анализ'
            }
          >
            {isAnalyzing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Zap className="w-4 h-4" />
            )}
            <span>
              {hasChanges ? 'Анализировать' : 'Повторить'}
            </span>
          </button>
          
          {/* Индикатор анализа */}
          <div className="flex items-center space-x-2">
            {isAnalyzing ? (
              <div className="flex items-center space-x-1.5 px-2 py-1.5 bg-yellow-50 rounded-lg border border-yellow-200">
                <Loader2 className="w-3.5 h-3.5 text-yellow-600 animate-spin" />
                <span className="text-xs font-medium text-yellow-700 whitespace-nowrap">
                  Анализ ~{estimatedTime}
                </span>
              </div>
            ) : analysisResult && (
              <div className="flex items-center space-x-1.5 px-2 py-1.5 bg-green-50 rounded-lg border border-green-200">
                <CheckCircle className="w-3.5 h-3.5 text-green-600" />
                <span className="text-xs font-medium text-green-700 whitespace-nowrap">
                  Готово
                </span>
              </div>
            )}
          </div>

          {/* Статус API */}
          <div className="flex items-center space-x-1.5 px-2 py-1.5 bg-gray-50 rounded-lg border border-gray-200">
            <div className={`w-1.5 h-1.5 rounded-full ${
              apiStatus === 'connected' ? 'bg-green-500' :
              apiStatus === 'disconnected' ? 'bg-red-500' :
              'bg-yellow-500 animate-pulse'
            }`}></div>
            <span className="text-xs font-medium text-gray-700 whitespace-nowrap">
              {apiStatus === 'connected' ? 'API' :
               apiStatus === 'disconnected' ? 'Демо' :
               'Проверка...'}
            </span>
          </div>
        </div>
      </div>

      {/* Прогресс-бар анализа */}
      {isAnalyzing && (
        <div className="px-4 py-2 bg-yellow-50 border-b border-yellow-200">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-yellow-800">
              Прогресс анализа
            </span>
            <span className="text-xs text-yellow-600">
              {Math.round(analysisProgress)}%
            </span>
          </div>
          <div className="w-full bg-yellow-200 rounded-full h-1.5">
            <div 
              className="bg-yellow-600 h-1.5 rounded-full transition-all duration-300 ease-out"
              style={{ width: `${analysisProgress}%` }}
            ></div>
          </div>
          <p className="text-xs text-yellow-600 mt-1">
            Время ожидания: ~{estimatedTime}
          </p>
        </div>
      )}

      {/* Ошибка анализа */}
      {analysisError && !isAnalyzing && (
        <div className="px-4 py-2 bg-red-50 border-b border-red-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-red-600" />
              <span className="text-sm text-red-700">
                {analysisError}
              </span>
            </div>
            <button
              onClick={handleRetryAnalysis}
              className="flex items-center space-x-1 px-2 py-1 text-xs bg-red-100 hover:bg-red-200 text-red-700 rounded transition-colors duration-200"
              title="Повторить анализ"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Повторить</span>
            </button>
          </div>
        </div>
      )}

      {/* Основная область с редактором и результатами */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* Область редактирования */}
        <div className={`flex-1 bg-white min-h-0 ${isAnalyzing ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="p-6 h-full">
            <div className="editor-container h-full">
              {analysisResult && analysisResult.manipulations.length > 0 ? (
                // Показываем подсвеченный текст
                <div className="quill h-full">
                  <div className="ql-container h-full">
                    <EditableTextHighlight
                      text={text}
                      manipulations={analysisResult.manipulations}
                      onTextChange={handleTextChange}
                      onManipulationClick={handleManipulationClick}
                      selectedManipulation={selectedManipulation}
                      onRateManipulation={handleRateManipulation}
                      filters={filters}
                      userId={userId}
                    />
                  </div>
                </div>
              ) : (
                // Показываем обычный редактор
                <div className="h-full">
                  <ReactQuill
                    theme="snow"
                    value={text}
                    onChange={handleTextChange}
                    modules={quillModules}
                    formats={quillFormats}
                    placeholder={isAnalyzing ? "Анализ в процессе... Редактирование временно недоступно" : "Начните писать текст для анализа на манипуляции..."}
                    className="h-full"
                    readOnly={isAnalyzing}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
        
        {/* Легенда и фильтры */}
        {analysisResult && (
          <div className="flex-shrink-0">
            <ManipulationLegend
              onFilterChange={handleFilterChange}
              totalManipulations={analysisResult.manipulations.length}
              manipulations={analysisResult.manipulations}
            />
          </div>
        )}
      </div>

      {/* Модальные окна для системы оценок */}
      {showRatingModal && ratingManipulation && userId && (
        <ManipulationRating
          manipulation={ratingManipulation}
          text={text}
          userId={userId}
          onRatingSaved={handleRatingSaved}
          onClose={handleCloseRatingModal}
        />
      )}
    </div>
  );
};

export default TextEditor; 