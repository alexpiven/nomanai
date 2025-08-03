import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import TextEditor from './components/TextEditor';
import RecommendationsPanel from './components/RecommendationsPanel';
import HistoryPanel from './components/HistoryPanel';
import HelpPanel from './components/HelpPanel';
import { AnalysisResult, Manipulation } from './types';

function App() {
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [selectedManipulation, setSelectedManipulation] = useState<Manipulation | null>(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [currentText, setCurrentText] = useState('');
  const [hasChanges, setHasChanges] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [lastChanges, setLastChanges] = useState<any[]>([]);
  const [originalText, setOriginalText] = useState('');
  const [originalAnalysis, setOriginalAnalysis] = useState<AnalysisResult | null>(null);
  
  // Генерируем уникальный ID пользователя (в продакшене это должно быть из аутентификации)
  const userId = React.useMemo(() => {
    // Проверяем, есть ли сохраненный ID в localStorage
    let savedUserId = localStorage.getItem('userId');
    if (!savedUserId) {
      // Генерируем новый ID
      savedUserId = 'user_' + Math.random().toString(36).substr(2, 9);
      localStorage.setItem('userId', savedUserId);
    }
    return savedUserId;
  }, []);

  // Автоматически сворачиваем панель во время анализа и разворачиваем после завершения
  useEffect(() => {
    if (isAnalyzing && !isSidebarCollapsed) {
      setIsSidebarCollapsed(true);
    } else if (!isAnalyzing && isSidebarCollapsed) {
      setIsSidebarCollapsed(false);
    }
  }, [isAnalyzing, isSidebarCollapsed]);

  const handleAnalysisStart = () => {
    setIsAnalyzing(true);
  };

  const handleAnalysisComplete = (result: AnalysisResult | null) => {
    setAnalysisResult(result);
    setSelectedManipulation(null); // Сбрасываем выбранную манипуляцию при новом анализе
    setIsAnalyzing(false); // Завершаем анализ
  };

  const handleManipulationSelect = (manipulation: Manipulation | null) => {
    setSelectedManipulation(manipulation);
  };

  const toggleSidebar = () => {
    setIsSidebarCollapsed(!isSidebarCollapsed);
  };

  const handleHistory = () => {
    setShowHistory(true);
  };

  const handleHelp = () => {
    setShowHelp(true);
  };

  const handleTextChange = (text: string) => {
    setCurrentText(text);
  };

  const handleRestoreFromHistory = (text: string, analysis: AnalysisResult | null) => {
    setCurrentText(text);
    setAnalysisResult(analysis);
    setSelectedManipulation(null);
  };

  const handleApplyReplacement = (originalText: string, replacementText: string) => {
    // Очищаем replacementText от HTML-кода
    const cleanReplacementText = replacementText.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    
    // Получаем чистый текст без HTML разметки
    const cleanText = currentText.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ');
    
    // Выполняем замену в чистом тексте
    const newCleanText = cleanText.replace(
      new RegExp(originalText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
      cleanReplacementText
    );
    
    console.log('App - Применена замена:', {
      originalText,
      replacementText,
      cleanReplacementText,
      cleanText: cleanText.substring(0, 100) + '...',
      newCleanText: newCleanText.substring(0, 100) + '...',
      wasChanged: newCleanText !== cleanText
    });
    
    // Устанавливаем новый чистый текст
    setCurrentText(newCleanText);
    setHasChanges(true);
    
    // Сохраняем исходный анализ для возможности отката
    if (!originalAnalysis && analysisResult) {
      setOriginalAnalysis(analysisResult);
      setOriginalText(currentText);
    }
    
    // ОБНОВЛЯЕМ АНАЛИЗ - убираем только измененную манипуляцию
    if (analysisResult && selectedManipulation) {
      console.log('🔄 Обновляем анализ - убираем измененную манипуляцию');
      
      // Создаем новый анализ без измененной манипуляции
      const updatedManipulations = analysisResult.manipulations.filter(
        manipulation => manipulation.id !== selectedManipulation.id
      );
      
      // Обновляем позиции оставшихся манипуляций
      const updatedManipulationsWithNewPositions = updatedManipulations.map(manipulation => {
        // Если манипуляция была после измененной, нужно скорректировать позиции
        if (manipulation.start && manipulation.start > selectedManipulation.start) {
          const textDiff = cleanReplacementText.length - originalText.length;
          return {
            ...manipulation,
            start: manipulation.start + textDiff,
            end: manipulation.end + textDiff
          };
        }
        return manipulation;
      });
      
      const updatedAnalysisResult = {
        ...analysisResult,
        manipulations: updatedManipulationsWithNewPositions,
        total_score: updatedManipulationsWithNewPositions.length > 0 
          ? updatedManipulationsWithNewPositions.reduce((sum, m) => sum + m.confidence, 0) / updatedManipulationsWithNewPositions.length
          : 0
      };
      
      setAnalysisResult(updatedAnalysisResult);
      setSelectedManipulation(null);
      
      console.log('✅ Анализ обновлен:', {
        removedManipulation: selectedManipulation.text,
        remainingManipulations: updatedManipulationsWithNewPositions.length,
        newTotalScore: updatedAnalysisResult.total_score
      });
    } else {
      // Если нет анализа или выбранной манипуляции, просто сбрасываем
      console.log('🧹 Сбрасываем анализ - нет контекста для обновления');
      setAnalysisResult(null);
      setSelectedManipulation(null);
    }
  };

  const handleTextRewrite = (rewrittenText: string, changes: any[]) => {
    // Очищаем rewrittenText от HTML-кода
    const cleanRewrittenText = rewrittenText.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    
    console.log('App - Текст переработан ИИ:', {
      originalText: rewrittenText.substring(0, 100) + '...',
      cleanText: cleanRewrittenText.substring(0, 100) + '...',
      changesCount: changes.length,
      wasChanged: cleanRewrittenText !== rewrittenText
    });
    
    // Сохраняем информацию об изменениях
    setOriginalText(currentText);
    setOriginalAnalysis(analysisResult); // Сохраняем исходный анализ
    setLastChanges(changes);
    
    console.log('🔍 App - Сохранение изменений:', {
      changesCount: changes.length,
      changes: changes,
      hasChanges: true,
      originalText: currentText.substring(0, 100) + '...',
      originalAnalysisSaved: !!analysisResult
    });
    
    // Устанавливаем новый чистый текст
    setCurrentText(cleanRewrittenText);
    setHasChanges(true);
    
    // ПОЛНАЯ ОЧИСТКА ПОДСВЕТКИ - текст полностью переписан
    console.log('🧹 Очищаем подсветку - текст полностью изменен');
    setAnalysisResult(null);
    setSelectedManipulation(null);
    
    // Дополнительно сбрасываем состояние анализа
    setTimeout(() => {
      console.log('✅ Подсветка полностью очищена');
    }, 100);
  };

  const handleRestore = () => {
    // Восстанавливаем исходный текст и анализ
    if (originalText) {
      setCurrentText(originalText);
      setAnalysisResult(originalAnalysis); // Восстанавливаем исходный анализ
      setHasChanges(false);
      setLastChanges([]);
      setOriginalText('');
      setOriginalAnalysis(null);
      console.log('✅ Исходный текст и анализ восстановлены:', {
        textRestored: !!originalText,
        analysisRestored: !!originalAnalysis
      });
    } else {
      console.log('❌ Нет исходного текста для восстановления');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 transition-colors duration-200 bg-pattern">
      <Header onHistory={handleHistory} onHelp={handleHelp} />
      
      <main className="w-full max-w-none px-4 py-4">
        <div className="flex gap-4 min-h-[calc(100vh-180px)] w-full max-w-full overflow-hidden">
          {/* Основная область редактора */}
          <div className={`flex-1 flex flex-col transition-all duration-300 ${
            isSidebarCollapsed ? 'mr-0' : 'mr-6'
          }`}>
            <TextEditor
              onAnalysisStart={handleAnalysisStart}
              onAnalysisComplete={handleAnalysisComplete}
              selectedManipulation={selectedManipulation}
              onManipulationSelect={handleManipulationSelect}
              onTextChange={handleTextChange}
              onApplyReplacement={handleApplyReplacement}
              initialText={currentText}
              userId={userId}
              analysisResult={analysisResult}
            />
          </div>
          
          {/* Панель рекомендаций с анимацией */}
          <div className={`transition-all duration-300 ease-in-out flex-shrink-0 ${
            isSidebarCollapsed ? 'w-0 opacity-0 overflow-hidden' : 'w-[400px] opacity-100'
          }`}>
            <RecommendationsPanel
              analysisResult={analysisResult}
              selectedManipulation={selectedManipulation}
              onManipulationSelect={handleManipulationSelect}
              onApplyReplacement={handleApplyReplacement}
              onTextRewrite={handleTextRewrite}
              onRestore={handleRestore}
              currentText={currentText}
              hasChanges={hasChanges}
              onToggleCollapse={toggleSidebar}
              isCollapsed={isSidebarCollapsed}
              lastChanges={lastChanges}
              originalText={originalText}
            />
          </div>
        </div>

        {/* Кнопка переключения панели (видна только когда панель скрыта) */}
        {isSidebarCollapsed && (
          <button
            onClick={toggleSidebar}
            className={`fixed right-4 bottom-4 p-3 rounded-full shadow-lg transition-all duration-200 hover:scale-110 z-50 ${
              isAnalyzing 
                ? 'bg-yellow-600 hover:bg-yellow-700 text-white' 
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
            title={isAnalyzing ? "Панель свернута - анализ в процессе" : "Показать панель анализа"}
          >
            {isAnalyzing ? (
              <svg className="w-6 h-6 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            )}
          </button>
        )}



        {/* Панель истории */}
        <HistoryPanel
          isOpen={showHistory}
          onClose={() => setShowHistory(false)}
          currentText={currentText}
          currentAnalysis={analysisResult}
          onRestore={handleRestoreFromHistory}
        />

        {/* Панель справки */}
        <HelpPanel
          isOpen={showHelp}
          onClose={() => setShowHelp(false)}
        />
      </main>
    </div>
  );
}

export default App; 