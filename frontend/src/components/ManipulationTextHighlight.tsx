import React from 'react';
import { Manipulation } from '../types';

interface ManipulationTextHighlightProps {
  text: string;
  manipulations: Manipulation[];
  onManipulationClick: (manipulation: Manipulation) => void;
  selectedManipulation: Manipulation | null;
}

const ManipulationTextHighlight: React.FC<ManipulationTextHighlightProps> = ({
  text,
  manipulations,
  onManipulationClick,
  selectedManipulation
}) => {
  // Очищаем текст от HTML тегов для работы с позициями
  const cleanText = text.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
  
  // Функция для создания подсвеченного текста
  const createHighlightedText = () => {
    if (!manipulations || manipulations.length === 0) {
      return text;
    }

    // Фильтруем и сортируем манипуляции
    const validManipulations = manipulations
      .filter(m => m.text && m.text.trim().length > 0)
      .sort((a, b) => b.start - a.start);

    if (validManipulations.length === 0) {
      return text;
    }

    let highlightedText = cleanText;

    validManipulations.forEach((manipulation) => {
      const isSelected = selectedManipulation?.id === manipulation.id;
      
      const getHighlightClass = (confidence: number) => {
        if (confidence >= 0.7) return 'bg-red-200 border-red-400 text-red-800';
        if (confidence >= 0.4) return 'bg-yellow-200 border-yellow-400 text-yellow-800';
        return 'bg-blue-200 border-blue-400 text-blue-800';
      };

      const highlightSpan = `<span class="cursor-pointer px-1 rounded border-2 transition-all duration-200 ${getHighlightClass(manipulation.confidence)} ${isSelected ? 'ring-2 ring-blue-500 ring-opacity-50' : 'hover:opacity-80'}" data-manipulation-id="${manipulation.id}" title="${manipulation.type} - ${Math.round(manipulation.confidence * 100)}% уверенность">${manipulation.text}</span>`;
      
      // Ищем текст в очищенном тексте
      const foundPos = highlightedText.indexOf(manipulation.text);
      if (foundPos !== -1) {
        highlightedText = highlightedText.substring(0, foundPos) + 
                         highlightSpan + 
                         highlightedText.substring(foundPos + manipulation.text.length);
      }
    });

    return highlightedText;
  };

  const highlightedText = createHighlightedText();

  return (
    <div 
      className="ql-editor"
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
  );
};

export default ManipulationTextHighlight; 