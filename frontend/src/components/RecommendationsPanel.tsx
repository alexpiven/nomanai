import React, { useState } from 'react';
import { Manipulation, AnalysisResult } from '../types';
import { MANIPULATION_TYPES } from '../services/manipulationDetector';
import ReplacementSuggestions from './ReplacementSuggestions';
import TextRewritePanel from './TextRewritePanel';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { 
  getOverallScoreColor, 
  getConfidenceColor, 
  getConfidenceLabel, 
  getConfidenceIcon 
} from '../utils/colorUtils';

interface RecommendationsPanelProps {
  analysisResult: AnalysisResult | null;
  selectedManipulation: Manipulation | null;
  onManipulationSelect: (manipulation: Manipulation | null) => void;
  onApplyReplacement?: (originalText: string, replacementText: string) => void;
  onTextRewrite?: (rewrittenText: string, changes: any[]) => void;
  onRestore?: () => void;
  currentText?: string;
  hasChanges?: boolean;
  onToggleCollapse?: () => void;
  isCollapsed?: boolean;
  // Новые пропсы для отчета об изменениях
  lastChanges?: any[];
  originalText?: string;
}

const RecommendationsPanel: React.FC<RecommendationsPanelProps> = ({
  analysisResult,
  selectedManipulation,
  onManipulationSelect,
  onApplyReplacement,
  onTextRewrite,
  onRestore,
  currentText = '',
  hasChanges = false,
  onToggleCollapse,
  isCollapsed = false,
  lastChanges = [],
  originalText = ''
}) => {
  const getOverallScoreLabel = (score: number) => {
    if (score < 30) return 'Низкий';
    if (score < 60) return 'Средний';
    if (score < 80) return 'Высокий';
    return 'Критический';
  };

  const handleNextSuggestion = () => {
    // Простое уведомление о смене предложения
    console.log('Переключение на следующее предложение');
  };

  // Состояния для сворачивания разделов
  const [isTextRewriteCollapsed, setIsTextRewriteCollapsed] = useState(false);
  const [isDetailAnalysisCollapsed, setIsDetailAnalysisCollapsed] = useState(false);
  const [isReplacementCollapsed, setIsReplacementCollapsed] = useState(false);
  const [isChangesReportCollapsed, setIsChangesReportCollapsed] = useState(false);

  // Компонент сворачиваемого раздела
  const CollapsibleSection = ({ 
    title, 
    isCollapsed, 
    onToggle, 
    children, 
    icon 
  }: {
    title: string;
    isCollapsed: boolean;
    onToggle: () => void;
    children: React.ReactNode;
    icon?: React.ReactNode;
  }) => (
    <div className="border-b border-gray-200 last:border-b-0">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors duration-200"
      >
        <div className="flex items-center space-x-2">
          {icon}
          <h3 className="text-md font-semibold text-gray-800">{title}</h3>
        </div>
        {isCollapsed ? (
          <ChevronRight className="w-5 h-5 text-gray-500" />
        ) : (
          <ChevronDown className="w-5 h-5 text-gray-500" />
        )}
      </button>
      {!isCollapsed && (
        <div className="px-4 pb-4">
          {children}
        </div>
      )}
    </div>
  );

  return (
    <div className="w-full h-full card-modern border-l border-gray-200 flex flex-col rounded-l-lg transition-colors duration-200 min-h-[calc(100vh-180px)]">
      {/* Заголовок панели */}
      <div className="p-4 border-b border-gray-200 flex-shrink-0">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-2 min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-gray-800 truncate">Результаты проверки</h2>
            {analysisResult && (
              <span className={`text-sm font-bold px-2 py-0.5 rounded-full ${getOverallScoreColor(analysisResult.total_score * 100)}`}>
                {Math.round(analysisResult.total_score * 100)}/100
              </span>
            )}
          </div>
          {onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              className="p-1 hover:bg-gray-100 rounded transition-colors duration-200 flex-shrink-0"
              title="Скрыть панель"
            >
              <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}
        </div>
        {analysisResult && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-600">Уровень манипулятивности:</span>
            <span className={`text-xs font-medium ${getOverallScoreColor(analysisResult.total_score * 100)} truncate`}>
              {getOverallScoreLabel(analysisResult.total_score * 100)}
            </span>
          </div>
        )}
        
        {/* Информация об исправленных манипуляциях */}
        {hasChanges && analysisResult && (
          <div className="mt-2 p-2 bg-green-50 border border-green-200 rounded-lg">
            <div className="flex items-center space-x-2">
              <span className="text-green-600 text-sm">✅</span>
              <span className="text-xs text-green-700">
                {analysisResult.manipulations.length === 0 
                  ? 'Все манипуляции устранены!'
                  : `Некоторые манипуляции были исправлены. Осталось: ${analysisResult.manipulations.length}`
                }
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100">
        {!analysisResult && !hasChanges ? (
          // Начальное состояние - только когда нет анализа И нет изменений
          <div className="p-4 text-center">
            <div className="text-gray-400 text-4xl mb-4">📄</div>
            <h3 className="text-lg font-medium text-gray-700 mb-2">
              Готов к анализу
            </h3>
            <p className="text-sm text-gray-500">
              Введите текст в редакторе для выявления потенциальных манипулятивных элементов
            </p>
          </div>
        ) : (
          // Основной контент с сворачиваемыми разделами
          <div className="flex flex-col">
            {/* Раздел ИИ-переработка текста */}
            <CollapsibleSection
              title="ИИ-переработка текста"
              isCollapsed={isTextRewriteCollapsed}
              onToggle={() => setIsTextRewriteCollapsed(!isTextRewriteCollapsed)}
              icon={<span className="text-purple-600">🪄</span>}
            >
              <TextRewritePanel
                analysisResult={analysisResult}
                currentText={currentText}
                onTextRewrite={onTextRewrite || (() => {})}
                onRestore={onRestore || (() => {})}
                hasChanges={hasChanges}
              />
            </CollapsibleSection>

            {/* Раздел отчета об изменениях - показываем только если есть изменения */}
            {(() => {
              console.log('🔍 RecommendationsPanel - Проверка отчета:', {
                hasChanges,
                lastChangesLength: lastChanges?.length,
                lastChanges: lastChanges,
                shouldShow: hasChanges && lastChanges && lastChanges.length > 0
              });
              return hasChanges && lastChanges && lastChanges.length > 0;
            })() && (
              <CollapsibleSection
                title="Отчет об изменениях"
                isCollapsed={isChangesReportCollapsed}
                onToggle={() => setIsChangesReportCollapsed(!isChangesReportCollapsed)}
                icon={<span className="text-orange-600">📊</span>}
              >
                <div className="space-y-4">
                  {/* Сводка изменений */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Сводка изменений</h4>
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-blue-800">
                          Внесено изменений: {lastChanges.length}
                        </span>
                        <span className="text-xs text-blue-600 bg-blue-100 px-2 py-1 rounded">
                          {new Date().toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-xs text-blue-700">
                        Текст был переработан ИИ для устранения манипулятивных элементов. 
                        При отмене изменений будут восстановлены исходный текст и результаты анализа.
                      </p>
                    </div>
                  </div>

                  {/* Детали изменений */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Детали изменений</h4>
                    <div className="space-y-3">
                      {lastChanges.map((change, index) => (
                        <div key={index} className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
                          <div className="flex items-start justify-between mb-2">
                            <span className="text-xs font-medium text-gray-600 bg-gray-100 px-2 py-1 rounded">
                              Изменение #{index + 1}
                            </span>
                                                         {change.manipulationType && (
                               <span className="text-xs text-orange-600 bg-orange-100 px-2 py-1 rounded">
                                 {change.manipulationType}
                               </span>
                             )}
                          </div>
                          
                          {change.original && (
                            <div className="mb-2">
                              <p className="text-xs text-gray-500 mb-1">Было:</p>
                              <p className="text-sm text-red-700 bg-red-50 p-2 rounded border-l-2 border-red-300">
                                "{change.original}"
                              </p>
                            </div>
                          )}
                          
                          {change.replacement && (
                            <div>
                              <p className="text-xs text-gray-500 mb-1">Стало:</p>
                              <p className="text-sm text-green-700 bg-green-50 p-2 rounded border-l-2 border-green-300">
                                "{change.replacement}"
                              </p>
                            </div>
                          )}
                          
                                                     {change.manipulationType && (
                             <div className="mt-2">
                               <p className="text-xs text-gray-500 mb-1">Тип манипуляции:</p>
                               <p className="text-xs text-gray-700 bg-white p-2 rounded border">
                                 {change.manipulationType}
                               </p>
                             </div>
                           )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Кнопка отмены */}
                  <div>
                    <button
                      onClick={onRestore}
                      className="w-full bg-red-500 hover:bg-red-600 text-white font-medium py-2 px-4 rounded-lg transition-colors duration-200 flex items-center justify-center space-x-2"
                    >
                      <span>↶</span>
                      <span>Отменить изменения</span>
                    </button>
                    <p className="text-xs text-gray-500 mt-2 text-center">
                      Вернуть исходный текст и результаты анализа
                    </p>
                  </div>
                </div>
              </CollapsibleSection>
            )}

            {/* Раздел детального анализа - при выбранной манипуляции */}
            {selectedManipulation && (
              <CollapsibleSection
                title="Подробный разбор"
                isCollapsed={isDetailAnalysisCollapsed}
                onToggle={() => setIsDetailAnalysisCollapsed(!isDetailAnalysisCollapsed)}
                icon={<span className="text-blue-600">🔍</span>}
              >
                <div className="space-y-4">
                  {/* Выделенная фраза */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Анализируемый фрагмент</h4>
                    <div className="p-3 bg-gray-100 rounded-lg">
                      <p className="text-gray-800 font-medium">"{selectedManipulation.text}"</p>
                      <p className="text-xs text-gray-500 mt-1">
                        Позиция: {selectedManipulation.start}-{selectedManipulation.end}
                      </p>
                    </div>
                  </div>

                  {/* Тип манипуляции */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Категория воздействия</h4>
                    <div className="p-3 bg-gray-50 rounded-lg">
                      <div className="font-medium text-gray-800">
                        {MANIPULATION_TYPES[selectedManipulation.type]?.name || 'Неизвестный тип'}
                      </div>
                      <div className="text-sm text-gray-600 mt-1">
                        {MANIPULATION_TYPES[selectedManipulation.type]?.description || 'Описание недоступно'}
                      </div>
                    </div>
                  </div>

                  {/* Уверенность */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Уверенность</h4>
                    <div className="flex items-center space-x-2">
                      <div className="flex-1 bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(Math.round(selectedManipulation.confidence * 100), 100)}%` }}
                        ></div>
                      </div>
                      <span className="text-sm font-medium text-gray-700">
                        {Math.min(Math.round(selectedManipulation.confidence * 100), 100)}%
                      </span>
                    </div>
                  </div>

                  {/* Объяснение */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Анализ манипулятивного воздействия</h4>
                    <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <p className="text-sm text-yellow-800">{selectedManipulation.explanation}</p>
                    </div>
                  </div>

                  {/* Как исправить */}
                  {selectedManipulation.suggestions && selectedManipulation.suggestions.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-700 mb-2">Рекомендации по улучшению</h4>
                      <div className="space-y-2">
                        {selectedManipulation.suggestions.map((suggestion, index) => (
                          <div key={index} className="p-3 bg-green-50 border border-green-200 rounded-lg">
                            <p className="text-sm text-green-800">{suggestion}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CollapsibleSection>
            )}

            {/* Раздел предложений замен - при выбранной манипуляции */}
            {selectedManipulation && (
              <CollapsibleSection
                title="Предложения замен"
                isCollapsed={isReplacementCollapsed}
                onToggle={() => setIsReplacementCollapsed(!isReplacementCollapsed)}
                icon={<span className="text-green-600">💡</span>}
              >
                <ReplacementSuggestions
                  selectedManipulation={selectedManipulation}
                  onApplyReplacement={onApplyReplacement || (() => {})}
                  onNextSuggestion={handleNextSuggestion}
                  currentText={currentText}
                />
              </CollapsibleSection>
            )}

            {/* Инструкция когда нет выбранной манипуляции */}
            {!selectedManipulation && (
              <div className="p-4">
                <div className="text-center py-4">
                  <div className="text-blue-600 text-2xl mb-2">📝</div>
                  <h3 className="text-sm font-semibold text-gray-800 mb-1">
                    {analysisResult && analysisResult.manipulations.length > 0 
                      ? 'Выберите манипуляцию для исправления' 
                      : 'Все манипуляции исправлены!'
                    }
                  </h3>
                  <p className="text-xs text-gray-600">
                    {analysisResult && analysisResult.manipulations.length > 0 
                      ? 'Кликните на подсвеченный текст в редакторе для получения предложений по замене'
                      : 'Текст очищен от манипулятивных элементов'
                    }
                  </p>
                  {analysisResult && analysisResult.manipulations.length > 0 && (
                    <div className="mt-3 p-2 bg-blue-50 border border-blue-200 rounded-lg">
                      <p className="text-xs text-blue-700">
                        Осталось исправить: <strong>{analysisResult.manipulations.length}</strong> манипуляций
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default RecommendationsPanel; 