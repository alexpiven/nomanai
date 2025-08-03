import React, { useState } from 'react';
import { Wand2, RotateCcw, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { AnalysisResult } from '../types';
import { aiService, AITextRewriteResponse } from '../services/aiService';

interface TextRewritePanelProps {
  analysisResult: AnalysisResult | null;
  currentText: string;
  onTextRewrite: (rewrittenText: string, changes: AITextRewriteResponse['changes']) => void;
  onRestore: () => void;
  hasChanges: boolean;
}

const TextRewritePanel: React.FC<TextRewritePanelProps> = ({
  analysisResult,
  currentText,
  onTextRewrite,
  onRestore,
  hasChanges
}) => {
  const [isRewriting, setIsRewriting] = useState(false);
  const [rewriteResult, setRewriteResult] = useState<AITextRewriteResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRewriteText = async () => {
    // Убираем проверку - пользователь может изменить текст даже без анализа
    if (!currentText || currentText.trim().length < 10) {
      setError('Введите текст для переработки (минимум 10 символов)');
      return;
    }

    setIsRewriting(true);
    setError(null);
    setRewriteResult(null);

    try {
      // Очищаем currentText от HTML-кода перед отправкой в ИИ
      const cleanCurrentText = currentText.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
      
      console.log('TextRewritePanel - Отправка в ИИ:', {
        originalText: currentText.substring(0, 100) + '...',
        cleanText: cleanCurrentText.substring(0, 100) + '...',
        manipulationsCount: analysisResult?.manipulations.length || 0
      });
      
      const result = await aiService.rewriteText({
        originalText: cleanCurrentText,
        manipulations: analysisResult?.manipulations || [],
        preserveContext: true
      });

      setRewriteResult(result);
      
      // Очищаем rewrittenText от HTML-кода перед передачей
      const cleanRewrittenText = result.rewrittenText.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
      
      console.log('TextRewritePanel - Переработка:', {
        originalText: result.rewrittenText,
        cleanText: cleanRewrittenText,
        changesCount: result.changes.length
      });
      
      onTextRewrite(cleanRewrittenText, result.changes);
    } catch (err) {
      setError('Ошибка при переписывании текста. Попробуйте еще раз.');
      console.error('Ошибка переписывания:', err);
    } finally {
      setIsRewriting(false);
    }
  };

  const handleRestore = () => {
    onRestore();
    setRewriteResult(null);
    setError(null);
  };

  // Убираем проверку analysisResult - панель должна показываться всегда
  const manipulationCount = analysisResult?.manipulations.length || 0;

  return (
    <div className="space-y-4">
      {/* Кнопка отмены */}
      {hasChanges && (
        <div className="flex justify-end">
          <button
            onClick={handleRestore}
            className="flex items-center space-x-2 px-3 py-1 bg-orange-100 text-orange-700 text-sm rounded-lg hover:bg-orange-200 transition-colors duration-200"
            title="Вернуть исходный текст и результаты анализа"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Отменить изменения</span>
          </button>
        </div>
      )}



        {/* Кнопка переработки */}
        <div className="mb-4">
          <button
            onClick={handleRewriteText}
            disabled={isRewriting || currentText.trim().length < 10}
            className={`w-full flex items-center justify-center space-x-2 px-4 py-3 rounded-lg font-medium transition-all duration-200 ${
              isRewriting || currentText.trim().length < 10
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-purple-600 hover:bg-purple-700 text-white hover:shadow-lg'
            }`}
          >
            {isRewriting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Переработка текста... ~10-15 сек</span>
              </>
            ) : (
              <>
                <Wand2 className="w-5 h-5" />
                <span>Переработать текст ИИ</span>
              </>
            )}
          </button>
        </div>

        {/* Ошибка */}
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-red-600" />
              <span className="text-sm text-red-700">{error}</span>
            </div>
          </div>
        )}

        {/* Результат переработки */}
        {rewriteResult && (
          <div className="space-y-4">
            {/* Сводка изменений */}
            <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-center space-x-2 mb-2">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span className="text-sm font-medium text-green-800">
                  Текст успешно переработан
                </span>
              </div>
              <p className="text-xs text-green-700">
                {rewriteResult.summary}
              </p>
            </div>

            {/* Детали изменений */}
            {rewriteResult.changes.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2">
                  Внесенные изменения:
                </h4>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {rewriteResult.changes.map((change, index) => (
                    <div key={index} className="p-2 bg-gray-50 rounded border border-gray-200">
                      <div className="text-xs text-gray-600 mb-1">
                        {change.manipulationType}
                      </div>
                      <div className="text-xs space-y-1">
                        <div className="text-red-600">
                          <strong>Было:</strong> "{change.original}"
                        </div>
                        <div className="text-green-600">
                          <strong>Стало:</strong> "{change.replacement}"
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Инструкция */}
        <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-xs text-blue-700">
            💡 ИИ переработает весь текст, убрав все найденные манипуляции, но сохранив основную суть и контекст. 
            При отмене изменений будут восстановлены исходный текст и результаты анализа.
          </p>
        </div>
      </div>
    );
};

export default TextRewritePanel; 