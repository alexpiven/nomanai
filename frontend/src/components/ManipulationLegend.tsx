import React, { useState, useEffect, useRef } from 'react';
import { Filter, X } from 'lucide-react';
import { MANIPULATION_TYPES } from '../services/manipulationDetector';
import { MANIPULATION_COLORS, getConfidenceLevelById } from '../utils/colorUtils';

interface ManipulationLegendProps {
  onFilterChange: (filters: FilterState) => void;
  totalManipulations: number;
  manipulations?: any[]; // Добавляем массив манипуляций для подсчета
}

export interface FilterState {
  confidenceLevels: string[];
  manipulationTypes: string[];
}

const ManipulationLegend: React.FC<ManipulationLegendProps> = ({
  onFilterChange,
  totalManipulations,
  manipulations = []
}) => {
  const [filters, setFilters] = useState<FilterState>({
    confidenceLevels: [],
    manipulationTypes: []
  });
  const [showFilters, setShowFilters] = useState(false);
  const filtersRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const confidenceLevels = [
    { id: 'critical', label: 'Критические', color: 'bg-red-800', threshold: MANIPULATION_COLORS.CRITICAL },
    { id: 'high', label: 'Высокие', color: 'bg-red-500', threshold: MANIPULATION_COLORS.HIGH },
    { id: 'medium', label: 'Средние', color: 'bg-yellow-500', threshold: MANIPULATION_COLORS.MEDIUM },
    { id: 'low', label: 'Низкие', color: 'bg-blue-500', threshold: MANIPULATION_COLORS.LOW }
  ];

  const manipulationTypes = Object.entries(MANIPULATION_TYPES).map(([key, value]) => ({
    id: key,
    label: value.name,
    description: value.description
  }));

  const toggleConfidenceFilter = (level: string) => {
    const newFilters = {
      ...filters,
      confidenceLevels: filters.confidenceLevels.includes(level)
        ? filters.confidenceLevels.filter(l => l !== level)
        : [...filters.confidenceLevels, level]
    };
    setFilters(newFilters);
    onFilterChange(newFilters);
  };

  const toggleTypeFilter = (type: string) => {
    const newFilters = {
      ...filters,
      manipulationTypes: filters.manipulationTypes.includes(type)
        ? filters.manipulationTypes.filter(t => t !== type)
        : [...filters.manipulationTypes, type]
    };
    setFilters(newFilters);
    onFilterChange(newFilters);
  };

  const clearAllFilters = () => {
    const newFilters = { confidenceLevels: [], manipulationTypes: [] };
    setFilters(newFilters);
    onFilterChange(newFilters);
  };

  const hasActiveFilters = filters.confidenceLevels.length > 0 || filters.manipulationTypes.length > 0;

  // Функции для подсчета манипуляций
  const getManipulationCountByLevel = (level: string) => {
    if (!manipulations || manipulations.length === 0) return 0;
    
    const { min, max } = getConfidenceLevelById(level);
    return manipulations.filter(m => m.confidence >= min && m.confidence < max).length;
  };

  const getManipulationCountByType = (type: string) => {
    if (!manipulations || manipulations.length === 0) return 0;
    return manipulations.filter(m => m.type === type).length;
  };

  // Обработчик клика вне блока фильтров
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        showFilters &&
        filtersRef.current &&
        !filtersRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setShowFilters(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showFilters]);

  return (
    <div className="border-t border-gray-200 bg-white relative">
      <div className="p-4">
        {/* Заголовок и кнопка фильтров */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <h3 className="text-sm font-semibold text-gray-800">
              Легенда уровней манипуляций
            </h3>
            {totalManipulations > 0 && (
              <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full font-medium">
                {totalManipulations} найдено
              </span>
            )}
          </div>
          
          <button
            ref={buttonRef}
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center space-x-1 px-2 py-1 rounded text-xs font-medium transition-colors duration-200 ${
              showFilters || hasActiveFilters
                ? 'bg-blue-100 text-blue-700'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <Filter className="w-3 h-3" />
            <span>Фильтры</span>
            {hasActiveFilters && (
              <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
            )}
          </button>
        </div>

        {/* Легенда уровней */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          {confidenceLevels.map((level) => {
            const count = getManipulationCountByLevel(level.id);
            return (
              <div
                key={level.id}
                className={`flex items-center justify-between p-2 rounded-lg border cursor-pointer transition-all duration-200 ${
                  filters.confidenceLevels.includes(level.id)
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
                onClick={() => toggleConfidenceFilter(level.id)}
              >
                <div className="flex items-center space-x-2">
                  <div className={`w-3 h-3 ${level.color} rounded-full`}></div>
                  <span className="text-xs font-medium text-gray-700">
                    {level.label}
                  </span>
                </div>
                {count > 0 && (
                  <span className="text-xs font-bold text-gray-600 bg-gray-100 px-2 py-1 rounded-full">
                    {count}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Фильтры */}
        {showFilters && (
          <div 
            ref={filtersRef}
            className="absolute bottom-full left-0 right-0 z-50 space-y-4 p-3 bg-white rounded-lg border border-gray-200 max-h-64 overflow-y-auto shadow-lg"
          >
            {/* Заголовок с кнопкой закрытия */}
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-medium text-gray-700">
                Фильтр по типам:
              </h4>
              <button
                onClick={() => setShowFilters(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors duration-200"
                title="Свернуть фильтры"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            {/* Фильтры по типам манипуляций */}
            <div>
              <div className="space-y-1">
                {manipulationTypes.map((type) => {
                  const count = getManipulationCountByType(type.id);
                  return (
                    <div
                      key={type.id}
                      className={`flex items-center justify-between p-2 rounded cursor-pointer transition-colors duration-200 ${
                        filters.manipulationTypes.includes(type.id)
                          ? 'bg-blue-100 text-blue-700'
                          : 'hover:bg-gray-100'
                      }`}
                      onClick={() => toggleTypeFilter(type.id)}
                    >
                      <div className="flex items-center space-x-2">
                        <div className={`w-2 h-2 rounded-full ${
                          filters.manipulationTypes.includes(type.id) ? 'bg-blue-500' : 'bg-gray-400'
                        }`}></div>
                        <span className="text-xs text-gray-700">
                          {type.label}
                        </span>
                      </div>
                      {count > 0 && (
                        <span className="text-xs font-bold text-gray-600 bg-gray-100 px-2 py-1 rounded-full">
                          {count}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Кнопка очистки фильтров */}
            {hasActiveFilters && (
              <button
                onClick={clearAllFilters}
                className="flex items-center space-x-1 px-2 py-1 bg-red-100 text-red-700 text-xs rounded hover:bg-red-200 transition-colors duration-200"
              >
                <X className="w-3 h-3" />
                <span>Очистить фильтры</span>
              </button>
            )}
          </div>
        )}

        {/* Инструкция */}
        <div className="mt-3 p-2 bg-blue-50 rounded-lg border border-blue-200">
          <p className="text-xs text-blue-700">
            💡 Кликните на цветные индикаторы для фильтрации манипуляций по уровню критичности. Нажмите "Фильтры" для дополнительных опций.
          </p>
        </div>
      </div>
    </div>
  );
};

export default ManipulationLegend; 