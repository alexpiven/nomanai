import React from 'react';
import { HelpCircle, Shield, Brain, Zap, Target, AlertTriangle, CheckCircle, Info } from 'lucide-react';

interface HelpPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

const HelpPanel: React.FC<HelpPanelProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-hidden border border-gray-200">
        {/* Заголовок */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <HelpCircle className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-800">Путеводитель по сервису</h2>
              <p className="text-sm text-gray-600">Все, что нужно знать о детекции манипуляций</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <svg className="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Содержимое */}
        <div className="p-6 overflow-y-auto max-h-[70vh] bg-white">
          <div className="space-y-8">
            
            {/* Что определяет сервис */}
            <section>
              <div className="flex items-center space-x-3 mb-4">
                <Target className="w-6 h-6 text-blue-600" />
                <h3 className="text-lg font-semibold text-gray-800">Что мы обнаруживаем</h3>
              </div>
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                <p className="text-gray-700 mb-3">
                  Наша система выявляет скрытые техники влияния, которые могут искажать восприятие информации:
                </p>
                <ul className="space-y-2 text-sm text-gray-700">
                  <li className="flex items-start space-x-2">
                    <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <span><strong>Эмоциональное давление:</strong> запугивание, чувство вины, создание неуверенности</span>
                  </li>
                  <li className="flex items-start space-x-2">
                    <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <span><strong>Логические ловушки:</strong> ложные выводы, обобщения без доказательств</span>
                  </li>
                  <li className="flex items-start space-x-2">
                    <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <span><strong>Искажение фактов:</strong> выборочное представление информации</span>
                  </li>
                  <li className="flex items-start space-x-2">
                    <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <span><strong>Психологические уловки:</strong> давление, создание ложной срочности</span>
                  </li>
                </ul>
              </div>
            </section>

            {/* Как работает анализ */}
            <section>
              <div className="flex items-center space-x-3 mb-4">
                <Brain className="w-6 h-6 text-purple-600" />
                <h3 className="text-lg font-semibold text-gray-800">Как происходит анализ</h3>
              </div>
              <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
                <div className="space-y-4">
                  <div className="flex items-start space-x-3">
                    <div className="w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
                      1
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-800 mb-1">Разбор текста</h4>
                      <p className="text-sm text-gray-700">Система разбивает текст на предложения и анализирует каждое слово</p>
                    </div>
                  </div>
                  <div className="flex items-start space-x-3">
                    <div className="w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
                      2
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-800 mb-1">Поиск паттернов</h4>
                      <p className="text-sm text-gray-700">ИИ ищет известные техники манипуляции и оценивает их силу</p>
                    </div>
                  </div>
                  <div className="flex items-start space-x-3">
                    <div className="w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
                      3
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-800 mb-1">Оценка риска</h4>
                      <p className="text-sm text-gray-700">Вычисляется общий уровень манипулятивности в процентах</p>
                    </div>
                  </div>
                  <div className="flex items-start space-x-3">
                    <div className="w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
                      4
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-800 mb-1">Рекомендации</h4>
                      <p className="text-sm text-gray-700">Генерируются предложения по улучшению текста</p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Применение сервиса */}
            <section>
              <div className="flex items-center space-x-3 mb-4">
                <Zap className="w-6 h-6 text-yellow-600" />
                <h3 className="text-lg font-semibold text-gray-800">Кому это нужно</h3>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                  <h4 className="font-medium text-gray-800 mb-3 flex items-center space-x-2">
                    <Shield className="w-5 h-5 text-yellow-600" />
                    <span>Авторам контента</span>
                  </h4>
                  <ul className="space-y-2 text-sm text-gray-700">
                    <li>• Проверка статей на честность</li>
                    <li>• Повышение качества материалов</li>
                    <li>• Соблюдение этических стандартов</li>
                    <li>• Укрепление доверия аудитории</li>
                  </ul>
                </div>
                <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                  <h4 className="font-medium text-gray-800 mb-3 flex items-center space-x-2">
                    <Info className="w-5 h-5 text-green-600" />
                    <span>Внимательным читателям</span>
                  </h4>
                  <ul className="space-y-2 text-sm text-gray-700">
                    <li>• Критическая оценка информации</li>
                    <li>• Защита от скрытого влияния</li>
                    <li>• Развитие медиаграмотности</li>
                    <li>• Принятие осознанных решений</li>
                  </ul>
                </div>
              </div>
            </section>

            {/* Уровни манипулятивности */}
            <section>
              <div className="flex items-center space-x-3 mb-4">
                <AlertTriangle className="w-6 h-6 text-orange-600" />
                <h3 className="text-lg font-semibold text-gray-800">Шкала манипулятивности</h3>
              </div>
              <div className="space-y-3">
                <div className="flex items-center space-x-3 p-3 bg-green-50 rounded-lg border border-green-200">
                  <div className="w-4 h-4 bg-green-500 rounded-full"></div>
                  <div className="flex-1">
                    <span className="font-medium text-gray-800">0-30% - Зеленая зона</span>
                    <p className="text-sm text-gray-600">Текст написан объективно, манипулятивные техники отсутствуют</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                  <div className="w-4 h-4 bg-yellow-500 rounded-full"></div>
                  <div className="flex-1">
                    <span className="font-medium text-gray-800">30-60% - Желтая зона</span>
                    <p className="text-sm text-gray-600">Обнаружены некоторые проблемные элементы, рекомендуется доработка</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3 p-3 bg-orange-50 rounded-lg border border-orange-200">
                  <div className="w-4 h-4 bg-orange-500 rounded-full"></div>
                  <div className="flex-1">
                    <span className="font-medium text-gray-800">60-80% - Оранжевая зона</span>
                    <p className="text-sm text-gray-600">Значительное количество манипуляций, требуется серьезная переработка</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3 p-3 bg-red-50 rounded-lg border border-red-200">
                  <div className="w-4 h-4 bg-red-500 rounded-full"></div>
                  <div className="flex-1">
                    <span className="font-medium text-gray-800">80-100% - Красная зона</span>
                    <p className="text-sm text-gray-600">Текст содержит множество манипуляций, рекомендуется полная переработка</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Советы по использованию */}
            <section>
              <div className="flex items-center space-x-3 mb-4">
                <CheckCircle className="w-6 h-6 text-green-600" />
                <h3 className="text-lg font-semibold text-gray-800">Полезные советы</h3>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                <ul className="space-y-3 text-sm text-gray-700">
                  <li className="flex items-start space-x-2">
                    <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <span>Регулярно проверяйте тексты перед публикацией</span>
                  </li>
                  <li className="flex items-start space-x-2">
                    <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <span>Обращайте внимание на выделенные проблемные фрагменты</span>
                  </li>
                  <li className="flex items-start space-x-2">
                    <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <span>Используйте предложенные альтернативы для улучшения</span>
                  </li>
                  <li className="flex items-start space-x-2">
                    <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <span>Сохраняйте историю изменений для отслеживания прогресса</span>
                  </li>
                  <li className="flex items-start space-x-2">
                    <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <span>Помните: цель - не устранение эмоций, а объективность</span>
                  </li>
                </ul>
              </div>
            </section>

          </div>
        </div>

        {/* Подвал */}
        <div className="p-4 border-t border-gray-200 bg-gray-50">
          <div className="text-sm text-gray-600 text-center">
            Сервис использует современные технологии ИИ для анализа текста • Версия 1.0
          </div>
        </div>
      </div>
    </div>
  );
};

export default HelpPanel; 