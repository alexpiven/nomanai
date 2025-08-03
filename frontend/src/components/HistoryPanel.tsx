import React, { useState, useEffect } from 'react';
import { Clock, RotateCcw, Eye, EyeOff, Trash2 } from 'lucide-react';
import { AnalysisResult } from '../types';

interface HistoryItem {
  id: string;
  timestamp: Date;
  text: string;
  analysisResult: AnalysisResult | null;
  wordCount: number;
  charCount: number;
}

interface HistoryPanelProps {
  isOpen: boolean;
  onClose: () => void;
  currentText: string;
  currentAnalysis: AnalysisResult | null;
  onRestore: (text: string, analysis: AnalysisResult | null) => void;
}

const HistoryPanel: React.FC<HistoryPanelProps> = ({
  isOpen,
  onClose,
  currentText,
  currentAnalysis,
  onRestore
}) => {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showDetails, setShowDetails] = useState(false);

  // Загрузка истории из localStorage
  useEffect(() => {
    const savedHistory = localStorage.getItem('textAnalysisHistory');
    if (savedHistory) {
      try {
        const parsed = JSON.parse(savedHistory);
        setHistory(parsed.map((item: any) => ({
          ...item,
          timestamp: new Date(item.timestamp)
        })));
      } catch (error) {
        console.error('Ошибка загрузки истории:', error);
      }
    }
  }, []);

  // Сохранение текущего состояния в историю
  useEffect(() => {
    // Очищаем currentText от HTML-кода перед сохранением в историю
    const cleanCurrentText = currentText.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    
    if (cleanCurrentText.length > 0) {
      const newItem: HistoryItem = {
        id: Date.now().toString(),
        timestamp: new Date(),
        text: cleanCurrentText,
        analysisResult: currentAnalysis,
        wordCount: cleanCurrentText.split(/\s+/).filter(word => word.length > 0).length,
        charCount: cleanCurrentText.length
      };

      setHistory(prev => {
        const updated = [newItem, ...prev.slice(0, 9)]; // Храним только последние 10 записей
        localStorage.setItem('textAnalysisHistory', JSON.stringify(updated));
        return updated;
      });
    }
  }, [currentText, currentAnalysis]);

  const handleRestore = (item: HistoryItem) => {
    onRestore(item.text, item.analysisResult);
    onClose();
  };

  const handleClearHistory = () => {
    if (window.confirm('Вы уверены, что хотите очистить всю историю?')) {
      setHistory([]);
      localStorage.removeItem('textAnalysisHistory');
    }
  };

  const formatTimestamp = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Только что';
    if (minutes < 60) return `${minutes} мин назад`;
    if (hours < 24) return `${hours} ч назад`;
    if (days < 7) return `${days} дн назад`;
    return date.toLocaleDateString('ru-RU');
  };

  const getScoreColor = (score: number) => {
    if (score < 30) return 'text-green-600';
    if (score < 60) return 'text-yellow-600';
    if (score < 80) return 'text-orange-600';
    return 'text-red-600';
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full mx-4 max-h-[90vh] overflow-hidden border border-gray-200">
        {/* Заголовок */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Clock className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-800">Архив проверок</h2>
              <p className="text-sm text-gray-600">История ваших анализов</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setShowDetails(!showDetails)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              title={showDetails ? 'Скрыть детали' : 'Показать детали'}
            >
              {showDetails ? <EyeOff className="w-5 h-5 text-gray-500" /> : <Eye className="w-5 h-5 text-gray-500" />}
            </button>
            <button
              onClick={handleClearHistory}
              className="p-2 hover:bg-red-100 rounded-lg transition-colors"
              title="Очистить историю"
            >
              <Trash2 className="w-5 h-5 text-red-500" />
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <svg className="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Содержимое */}
        <div className="p-6 overflow-y-auto max-h-[70vh] bg-white">
          {history.length === 0 ? (
            <div className="text-center py-12">
              <Clock className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-700 mb-2">Архив пуст</h3>
              <p className="text-sm text-gray-500">
                Здесь появятся результаты ваших проверок
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {history.map((item, index) => (
                <div
                  key={item.id}
                  className={`p-4 rounded-lg border transition-all duration-200 hover:shadow-md ${
                    index === 0 ? 'border-blue-200 bg-blue-50' : 'border-gray-200 hover:border-gray-300 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-3 mb-2">
                        <span className="text-sm font-medium text-gray-600 whitespace-nowrap">
                          {formatTimestamp(item.timestamp)}
                        </span>
                        {index === 0 && (
                          <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full whitespace-nowrap">
                            Текущий
                          </span>
                        )}
                      </div>

                      <div className="flex items-center flex-wrap gap-4 text-sm text-gray-500 mb-2">
                        <span className="whitespace-nowrap">{item.wordCount} слов</span>
                        <span className="whitespace-nowrap">{item.charCount} символов</span>
                        {item.analysisResult && (
                          <span className={`font-medium whitespace-nowrap ${getScoreColor(Math.round(item.analysisResult.total_score * 100))}`}>
                            {Math.round(item.analysisResult.total_score * 100)}% манипуляций
                          </span>
                        )}
                      </div>

                      <div className="text-gray-800 mb-3">
                        {showDetails ? (
                          <div className="bg-white p-3 rounded border border-gray-200 text-sm max-h-32 overflow-y-auto">
                            {item.text}
                          </div>
                        ) : (
                          <p className="text-sm text-gray-700 leading-relaxed">
                            {item.text.substring(0, 150)}
                            {item.text.length > 150 && '...'}
                          </p>
                        )}
                      </div>

                      {showDetails && item.analysisResult && (
                        <div className="bg-gray-50 p-3 rounded border border-gray-200 text-sm">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-medium text-gray-800">Уровень манипуляций:</span>
                            <span className={`font-bold ${getScoreColor(Math.round(item.analysisResult.total_score * 100))}`}>
                              {Math.round(item.analysisResult.total_score * 100)}%
                            </span>
                          </div>
                          <div className="text-gray-600">
                            Найдено {item.analysisResult.manipulations.length} манипуляций
                          </div>
                        </div>
                      )}
                    </div>

                    {index > 0 && (
                      <button
                        onClick={() => handleRestore(item)}
                        className="flex-shrink-0 p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                        title="Восстановить эту версию"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Подвал */}
        <div className="p-4 border-t border-gray-200 bg-gray-50">
          <div className="text-sm text-gray-600 text-center">
            Результаты автоматически сохраняются при анализе
          </div>
        </div>
      </div>
    </div>
  );
};

export default HistoryPanel; 