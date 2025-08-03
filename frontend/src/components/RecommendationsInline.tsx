import React from 'react';
import { Lightbulb, TrendingUp, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { AnalysisResult, Manipulation } from '../types';
import { getConfidenceColor, getConfidenceLabel } from '../utils/colorUtils';

interface RecommendationsInlineProps {
  analysisResult: AnalysisResult | null;
  selectedManipulation: Manipulation | null;
  onManipulationSelect: (manipulation: Manipulation | null) => void;
}

const RecommendationsInline: React.FC<RecommendationsInlineProps> = ({
  analysisResult,
  selectedManipulation,
  onManipulationSelect
}) => {
  if (!analysisResult) return null;

  const getManipulationTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'эмоциональное давление':
        return 'text-red-600';
      case 'логические ошибки':
        return 'text-orange-600';
      case 'манипуляция фактами':
        return 'text-yellow-600';
      case 'социальное давление':
        return 'text-purple-600';
      default:
        return 'text-blue-600';
    }
  };

  const getManipulationTypeIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'эмоциональное давление':
        return <AlertTriangle className="w-4 h-4" />;
      case 'логические ошибки':
        return <Info className="w-4 h-4" />;
      case 'манипуляция фактами':
        return <TrendingUp className="w-4 h-4" />;
      case 'социальное давление':
        return <Lightbulb className="w-4 h-4" />;
      default:
        return <Info className="w-4 h-4" />;
    }
  };



    return (
    <div className="border-t border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50">
      <div className="p-4 flex flex-col">
          {/* Заголовок */}
          <div className="flex items-center space-x-2 mb-3">
            <Lightbulb className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-semibold text-gray-800">
              Рекомендации по улучшению
            </h3>
            <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full font-medium">
              {analysisResult.manipulations.length} найдено
            </span>
          </div>



        {/* Список манипуляций */}
        <div className="flex flex-col">
          <h4 className="text-sm font-medium text-gray-700 mb-2">
            Найденные манипуляции:
          </h4>
          
          {analysisResult.manipulations.length === 0 ? (
            <div className="text-center py-6">
              <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
              <p className="text-gray-600">
                Отличная работа! В тексте не обнаружено манипуляций.
              </p>
            </div>
          ) : (
            <div className="max-h-64 overflow-y-auto custom-scrollbar space-y-2">
              {analysisResult.manipulations.map((manipulation, index) => (
                <div
                  key={index}
                  onClick={() => onManipulationSelect(manipulation)}
                  className={`p-3 rounded-lg border cursor-pointer transition-all duration-200 hover:shadow-md ${
                    selectedManipulation === manipulation
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-2">
                        <div className={`${getManipulationTypeColor(manipulation.type)}`}>
                          {getManipulationTypeIcon(manipulation.type)}
                        </div>
                        <span className={`text-sm font-medium ${getManipulationTypeColor(manipulation.type)}`}>
                          {manipulation.type}
                        </span>
                        <span className={`text-xs px-2 py-1 rounded-full ${getConfidenceColor(manipulation.confidence)} bg-opacity-10`}>
                          {getConfidenceLabel(manipulation.confidence)}
                        </span>
                      </div>
                      
                      <p className="text-sm text-gray-700 mb-1">
                        "{manipulation.text}"
                      </p>
                      
                      <p className="text-xs text-gray-600 line-clamp-2">
                        {manipulation.explanation}
                      </p>
                    </div>
                    
                    <div className="ml-3 flex flex-col items-end">
                      <span className={`text-lg font-bold ${getConfidenceColor(manipulation.confidence)}`}>
                        {Math.round(manipulation.confidence * 100)}%
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Инструкция */}
        <div className="mt-2 p-2 bg-blue-50 rounded-lg border border-blue-200">
          <p className="text-xs text-blue-700">
            💡 <strong>Совет:</strong> Кликните на манипуляцию для детального анализа
          </p>
        </div>
      </div>
    </div>
  );
};

export default RecommendationsInline; 