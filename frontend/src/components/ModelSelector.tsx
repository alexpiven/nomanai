import React, { useState, useEffect } from 'react';
import { Settings, Zap, Brain, Rocket } from 'lucide-react';

interface ModelSelectorProps {
  selectedModel: string;
  onModelChange: (model: string) => void;
  className?: string;
}

interface ModelInfo {
  id: string;
  name: string;
  description: string;
  speed: string;
  accuracy: string;
  cost: string;
  icon: React.ReactNode;
}

const ModelSelector: React.FC<ModelSelectorProps> = ({ 
  selectedModel, 
  onModelChange, 
  className = "" 
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [availableModels, setAvailableModels] = useState<any>(null);

  const models: ModelInfo[] = [
    {
      id: 'fast',
      name: 'Быстрая',
      description: 'GPT-3.5 Turbo для быстрого анализа',
      speed: 'Очень быстро',
      accuracy: 'Хорошая',
      cost: 'Низкая',
      icon: <Zap className="w-4 h-4" />
    },
    {
      id: 'accurate',
      name: 'Точная',
      description: 'GPT-4 для максимальной точности',
      speed: 'Медленно',
      accuracy: 'Отличная',
      cost: 'Высокая',
      icon: <Brain className="w-4 h-4" />
    },
    {
      id: 'ultra_fast',
      name: 'Ультра быстрая',
      description: 'GPT-3.5 Turbo 16K для больших текстов',
      speed: 'Быстро',
      accuracy: 'Хорошая',
      cost: 'Средняя',
      icon: <Rocket className="w-4 h-4" />
    }
  ];

  const selectedModelInfo = models.find(m => m.id === selectedModel) || models[0];

  return (
    <div className={`relative ${className}`}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-1.5 px-2 py-1.5 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-xs"
      >
        <Settings className="w-3.5 h-3.5 text-gray-500" />
        <span className="text-gray-700 whitespace-nowrap">{selectedModelInfo.name}</span>
        <svg 
          className={`w-3.5 h-3.5 text-gray-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} 
          fill="none" 
          stroke="currentColor" 
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-1 w-80 bg-white border border-gray-200 rounded-lg shadow-lg z-50">
          <div className="p-3 border-b border-gray-200">
            <h3 className="text-sm font-medium text-gray-800">Выберите модель анализа</h3>
            <p className="text-xs text-gray-500 mt-1">
              Каждая модель оптимизирована под разные задачи
            </p>
          </div>
          
          <div className="p-2">
            {models.map((model) => (
              <button
                key={model.id}
                onClick={() => {
                  onModelChange(model.id);
                  setIsOpen(false);
                }}
                className={`w-full p-3 rounded-lg text-left transition-colors ${
                  selectedModel === model.id
                    ? 'bg-blue-50 border border-blue-200'
                    : 'hover:bg-gray-50'
                }`}
              >
                <div className="flex items-start space-x-3">
                  <div className={`p-2 rounded-lg ${
                    selectedModel === model.id ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {model.icon}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <h4 className="text-sm font-medium text-gray-800">{model.name}</h4>
                      {selectedModel === model.id && (
                        <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">
                          Выбрана
                        </span>
                      )}
                    </div>
                    
                    <p className="text-xs text-gray-600 mt-1">{model.description}</p>
                    
                    <div className="flex items-center space-x-4 mt-2 text-xs text-gray-500">
                      <span>Скорость: {model.speed}</span>
                      <span>Точность: {model.accuracy}</span>
                      <span>Стоимость: {model.cost}</span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
          
          <div className="p-3 border-t border-gray-200 bg-gray-50">
            <p className="text-xs text-gray-600">
              💡 Совет: "Быстрая" для повседневных задач, "Точная" для сложных случаев, 
              "Ультра быстрая" для объемных текстов
            </p>
          </div>
        </div>
      )}

      {/* Overlay для закрытия */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
};

export default ModelSelector; 