import React, { useState, useEffect } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { Manipulation } from '../types';
import { FilterState } from './ManipulationLegend';
import { getHighlightColor } from '../utils/colorUtils';

interface EditableTextHighlightProps {
  text: string;
  manipulations: Manipulation[];
  onTextChange: (text: string) => void;
  onManipulationClick: (manipulation: Manipulation) => void;
  selectedManipulation: Manipulation | null;
  onRateManipulation?: (manipulation: Manipulation) => void;
  filters?: FilterState;
  userId?: string;
}

const EditableTextHighlight: React.FC<EditableTextHighlightProps> = ({
  text,
  manipulations,
  onTextChange,
  onManipulationClick,
  selectedManipulation,
  onRateManipulation,
  filters,
  userId
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(text);

  useEffect(() => {
    setEditText(text);
  }, [text]);

  const handleEditClick = () => {
    setIsEditing(true);
  };

  const handleSaveClick = () => {
    onTextChange(editText);
    setIsEditing(false);
  };

  const handleCancelClick = () => {
    setEditText(text);
    setIsEditing(false);
  };

  const quillModules = {
    toolbar: false,
  };

  const quillFormats = [
    'bold', 'italic', 'underline',
    'list', 'bullet'
  ];

  // Функция для фильтрации манипуляций
  const getFilteredManipulations = () => {
    if (!filters || (!filters.confidenceLevels.length && !filters.manipulationTypes.length)) {
      return manipulations;
    }

    return manipulations.filter(manipulation => {
      // Фильтр по уровню уверенности
      if (filters.confidenceLevels.length > 0) {
        const confidence = manipulation.confidence;
        const shouldInclude = filters.confidenceLevels.some(level => {
          switch (level) {
            case 'critical': return confidence >= 0.8;
            case 'high': return confidence >= 0.6 && confidence < 0.8;
            case 'medium': return confidence >= 0.4 && confidence < 0.6;
            case 'low': return confidence < 0.4;
            default: return true;
          }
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

  if (isEditing) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex justify-end space-x-2 mb-2">
          <button
            onClick={handleSaveClick}
            className="px-3 py-1 bg-green-500 text-white rounded text-sm hover:bg-green-600"
          >
            Сохранить
          </button>
          <button
            onClick={handleCancelClick}
            className="px-3 py-1 bg-gray-500 text-white rounded text-sm hover:bg-gray-600"
          >
            Отмена
          </button>
        </div>
        <div className="flex-1">
          <ReactQuill
            theme="snow"
            value={editText}
            onChange={setEditText}
            modules={quillModules}
            formats={quillFormats}
            className="h-full"
          />
        </div>
      </div>
    );
  }

  const filteredManipulations = getFilteredManipulations();

  // Очищаем текст от HTML тегов для работы с позициями
  const cleanText = text.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
  
  console.log('🎯 EditableTextHighlight получил:', {
    originalText: text.substring(0, 200) + '...',
    cleanText: cleanText.substring(0, 200) + '...',
    hasHTML: text.includes('<span') || text.includes('cursor-pointer'),
    textLength: text.length,
    cleanTextLength: cleanText.length
  });

  // Показываем подсвеченный текст
  if (!filteredManipulations || filteredManipulations.length === 0) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex justify-end mb-2">
          <button
            onClick={handleEditClick}
            className="px-3 py-1 bg-blue-500 text-white rounded text-sm hover:bg-blue-600"
          >
            Редактировать
          </button>
        </div>
        <div className="ql-editor flex-1" dangerouslySetInnerHTML={{ __html: cleanText }} />
      </div>
    );
  }
  
  console.log('=== DEBUG HIGHLIGHTING ===');
  console.log('Total manipulations:', manipulations.length);
  console.log('Filtered manipulations:', filteredManipulations.length);
  console.log('Clean text length:', cleanText.length);
  console.log('Clean text preview:', cleanText.substring(0, 100));
  
  // Отладочная информация о манипуляциях
  filteredManipulations.forEach((manip, index) => {
    console.log(`Manipulation ${index + 1}:`, {
      id: manip.id,
      text: manip.text,
      start: manip.start,
      end: manip.end,
      type: manip.type,
      confidence: manip.confidence,
      textFound: cleanText.includes(manip.text)
    });
  });
  
  // Функция для создания подсвеченного текста
  const createHighlightedText = () => {
    if (!filteredManipulations || filteredManipulations.length === 0) {
      return cleanText;
    }

    // Фильтруем валидные манипуляции
    const validManipulations = filteredManipulations
      .filter(m => m.text && m.text.trim().length > 0)
      .sort((a, b) => (b.start || 0) - (a.start || 0)); // Сортируем по позиции от конца к началу

    if (validManipulations.length === 0) {
      return cleanText;
    }

    let highlightedText = cleanText;

    validManipulations.forEach((manipulation, index) => {
      const isSelected = selectedManipulation?.id === manipulation.id;
      const highlightClass = getHighlightColor(manipulation.confidence);
      
      const highlightSpan = `<span class="cursor-pointer px-1 rounded border-2 transition-all duration-200 ${highlightClass} ${isSelected ? 'ring-2 ring-blue-500 ring-opacity-50' : 'hover:opacity-80'}" data-manipulation-id="${manipulation.id}" title="${manipulation.type} - ${Math.round(manipulation.confidence * 100)}% уверенность">${manipulation.text}</span>`;
      
      // Используем позиции если есть, иначе ищем текст
      if (manipulation.start !== undefined && manipulation.end !== undefined) {
        const startPos = manipulation.start;
        const endPos = manipulation.end;
        
        if (startPos >= 0 && endPos <= highlightedText.length && startPos < endPos) {
          const beforeFound = highlightedText.substring(0, startPos);
          const afterFound = highlightedText.substring(endPos);
          highlightedText = beforeFound + highlightSpan + afterFound;
          console.log(`✅ Highlighted: "${manipulation.text}" at ${startPos}-${endPos}`);
        }
      } else {
        // Fallback: поиск по тексту
        const foundPos = highlightedText.indexOf(manipulation.text);
        if (foundPos !== -1) {
          const beforeFound = highlightedText.substring(0, foundPos);
          const afterFound = highlightedText.substring(foundPos + manipulation.text.length);
          highlightedText = beforeFound + highlightSpan + afterFound;
          console.log(`✅ Found: "${manipulation.text}" at ${foundPos}`);
        }
      }
    });

    return highlightedText;
  };

  const highlightedText = createHighlightedText();
  
  // DEBUG: Детальное логирование HTML
  console.log('🔍 АНАЛИЗ HTML СТРОКИ:');
  console.log('Полный HTML:', highlightedText);
  console.log('Первые 500 символов:', highlightedText.substring(0, 500));
  
  // Проверяем на проблемы в HTML
  const htmlIssues = {
    hasEscapedQuotes: highlightedText.includes('&quot;'),
    hasUnescapedQuotes: highlightedText.includes('"'),
    hasSpanTags: highlightedText.includes('<span'),
    hasClosingSpanTags: highlightedText.includes('</span>'),
    spansCount: (highlightedText.match(/<span/g) || []).length,
    closingSpansCount: (highlightedText.match(/<\/span>/g) || []).length
  };
  
  console.log('🚨 HTML ПРОБЛЕМЫ:', htmlIssues);

  return (
    <div className="h-full flex flex-col">
      <div className="flex justify-between items-center mb-2">
        <div className="flex items-center space-x-2">
          {userId && onRateManipulation && manipulations.length > 0 && (
            <button
              onClick={() => {
                if (selectedManipulation && onRateManipulation) {
                  onRateManipulation(selectedManipulation);
                }
              }}
              disabled={!selectedManipulation}
              className="flex items-center space-x-1 px-3 py-1 bg-yellow-500 text-white rounded text-sm hover:bg-yellow-600 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Оценить точность анализа"
            >
              <span>⭐</span>
              <span>Оценить</span>
            </button>
          )}
        </div>
        <button
          onClick={handleEditClick}
          className="px-3 py-1 bg-blue-500 text-white rounded text-sm hover:bg-blue-600"
        >
          Редактировать
        </button>
      </div>
      <div 
        className="ql-editor flex-1"
        dangerouslySetInnerHTML={{ __html: highlightedText }}
        onClick={(e) => {
          const target = e.target as HTMLElement;
          if (target.hasAttribute('data-manipulation-id')) {
            const manipulationId = target.getAttribute('data-manipulation-id');
            const manipulation = manipulations.find(m => m.id === manipulationId);
            if (manipulation) {
              onManipulationClick(manipulation);
            }
          }
        }}
      />
    </div>
  );
};

export default EditableTextHighlight; 