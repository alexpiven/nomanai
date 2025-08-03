import React from 'react';
import { Manipulation } from '../types';
import { MANIPULATION_TYPES } from '../services/manipulationDetector';

interface ManipulationHighlightProps {
  manipulation: Manipulation;
  isSelected: boolean;
  onClick: () => void;
}

const ManipulationHighlight: React.FC<ManipulationHighlightProps> = ({
  manipulation,
  isSelected,
  onClick
}) => {
  const typeInfo = MANIPULATION_TYPES[manipulation.type];

  // Проверка на существование typeInfo
  if (!typeInfo) {
    console.error('Unknown manipulation type:', manipulation.type);
    return null;
  }

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 70) return 'bg-red-100 text-red-800 border-red-200';
    if (confidence >= 50) return 'bg-orange-100 text-orange-800 border-orange-200';
    if (confidence >= 30) return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    if (confidence >= 10) return 'bg-blue-100 text-blue-800 border-blue-200';
    return 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const getConfidenceLabel = (confidence: number) => {
    if (confidence >= 70) return 'Критическая';
    if (confidence >= 50) return 'Высокая';
    if (confidence >= 30) return 'Средняя';
    if (confidence >= 10) return 'Слабая';
    return 'Очень слабая';
  };

  const getManipulationColorClass = (confidence: number) => {
    if (confidence >= 70) return 'manipulation-critical';
    if (confidence >= 50) return 'manipulation-high';
    if (confidence >= 30) return 'manipulation-medium';
    if (confidence >= 10) return 'manipulation-low';
    return 'manipulation-very-low';
  };

  return (
    <div
      className={`p-4 rounded-lg border cursor-pointer transition-all ${
        isSelected 
          ? 'border-blue-500 bg-blue-50 shadow-md' 
          : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm'
      }`}
      onClick={onClick}
    >
      {/* Заголовок с типом и уверенностью */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-2">
          <span className={`px-2 py-1 rounded text-xs font-medium ${
            typeInfo.color === 'red' ? 'bg-red-100 text-red-800' :
            typeInfo.color === 'orange' ? 'bg-orange-100 text-orange-800' :
            typeInfo.color === 'yellow' ? 'bg-yellow-100 text-yellow-800' :
            'bg-green-100 text-green-800'
          }`}>
            {typeInfo.name}
          </span>
          <span className={`px-2 py-1 rounded text-xs font-medium border ${getConfidenceColor(manipulation.confidence)}`}>
            {getConfidenceLabel(manipulation.confidence)} ({manipulation.confidence}%)
          </span>
        </div>
      </div>

      {/* Выделенный текст */}
      <div className="mb-3">
        <div className="text-sm text-gray-600 mb-1">Найденная фраза:</div>
        <div className={`p-2 rounded bg-gray-100 font-medium ${getManipulationColorClass(manipulation.confidence)}`}>
          "{manipulation.text}"
        </div>
      </div>

      {/* Информация о контексте */}
      {manipulation.contextInfo && (
        <div className="mb-3">
          <div className="text-sm text-gray-600 mb-1">Контекст:</div>
          <div className={`p-2 rounded text-xs font-medium ${
            manipulation.contextInfo.contextType === 'literary' || manipulation.contextInfo.contextType === 'poetic' 
              ? 'bg-purple-100 text-purple-800 border border-purple-200' :
            manipulation.contextInfo.contextType === 'ironic'
              ? 'bg-pink-100 text-pink-800 border border-pink-200' :
            manipulation.contextInfo.contextType === 'academic'
              ? 'bg-blue-100 text-blue-800 border border-blue-200' :
            manipulation.contextInfo.contextType === 'journalistic'
              ? 'bg-green-100 text-green-800 border border-green-200' :
            manipulation.contextInfo.contextType === 'storytelling'
              ? 'bg-yellow-100 text-yellow-800 border border-yellow-200' :
            'bg-gray-100 text-gray-800 border border-gray-200'
          }`}>
            {manipulation.contextInfo.contextType === 'literary' && '📚 Литературный контекст'}
            {manipulation.contextInfo.contextType === 'poetic' && '🎭 Поэтический контекст'}
            {manipulation.contextInfo.contextType === 'ironic' && '😏 Иронический контекст'}
            {manipulation.contextInfo.contextType === 'academic' && '🎓 Академический контекст'}
            {manipulation.contextInfo.contextType === 'journalistic' && '📰 Журналистский контекст'}
            {manipulation.contextInfo.contextType === 'storytelling' && '📖 Повествовательный контекст'}
            {manipulation.contextInfo.contextType === 'general' && '💬 Общий контекст'}
            {manipulation.contextInfo.confidenceAdjustment !== 0 && (
              <span className="ml-2">
                ({manipulation.contextInfo.confidenceAdjustment > 0 ? '+' : ''}{manipulation.contextInfo.confidenceAdjustment}% уверенности)
              </span>
            )}
          </div>
          {manipulation.contextInfo.contextExplanation && (
            <p className="text-xs text-gray-600 mt-1">{manipulation.contextInfo.contextExplanation}</p>
          )}
        </div>
      )}

      {/* Объяснение */}
      <div className="mb-3">
        <div className="text-sm text-gray-600 mb-1">Объяснение:</div>
        <p className="text-sm text-gray-800">{manipulation.explanation}</p>
      </div>

      {/* Рекомендации по исправлению */}
      {manipulation.suggestions && manipulation.suggestions.length > 0 && (
        <div>
          <div className="text-sm text-gray-600 mb-2">Рекомендации по исправлению:</div>
          <div className="space-y-2">
            {manipulation.suggestions.map((suggestion, index) => (
              <div key={index} className="p-2 rounded bg-green-50 border border-green-200">
                <p className="text-sm text-green-800">{suggestion}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ManipulationHighlight; 