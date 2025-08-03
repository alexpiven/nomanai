// Единая система цветов для манипуляций
export const MANIPULATION_COLORS = {
  // Пороги уверенности
  CRITICAL: 0.8,    // >= 0.8 - бордовый
  HIGH: 0.6,        // >= 0.6 и < 0.8 - красный
  MEDIUM: 0.4,      // >= 0.4 и < 0.6 - желтый
  LOW: 0.2,         // >= 0.2 и < 0.4 - синий
  VERY_LOW: 0.0     // < 0.2 - серый
};

// Цвета для легенды (точки)
export const getLegendColor = (confidence: number): string => {
  if (confidence >= MANIPULATION_COLORS.CRITICAL) return 'bg-red-800';
  if (confidence >= MANIPULATION_COLORS.HIGH) return 'bg-red-500';
  if (confidence >= MANIPULATION_COLORS.MEDIUM) return 'bg-yellow-500';
  if (confidence >= MANIPULATION_COLORS.LOW) return 'bg-blue-500';
  return 'bg-gray-500';
};

// Цвета для выделения в тексте
export const getHighlightColor = (confidence: number): string => {
  if (confidence >= MANIPULATION_COLORS.CRITICAL) return 'bg-red-800 border-red-900 text-red-100';
  if (confidence >= MANIPULATION_COLORS.HIGH) return 'bg-red-200 border-red-400 text-red-800';
  if (confidence >= MANIPULATION_COLORS.MEDIUM) return 'bg-yellow-200 border-yellow-400 text-yellow-800';
  if (confidence >= MANIPULATION_COLORS.LOW) return 'bg-blue-200 border-blue-400 text-blue-800';
  return 'bg-gray-200 border-gray-400 text-gray-800';
};

// Цвета для панели рекомендаций
export const getConfidenceColor = (confidence: number): string => {
  if (confidence >= MANIPULATION_COLORS.CRITICAL) return 'text-red-800 bg-red-50 border-red-200';
  if (confidence >= MANIPULATION_COLORS.HIGH) return 'text-red-600 bg-red-50 border-red-200';
  if (confidence >= MANIPULATION_COLORS.MEDIUM) return 'text-yellow-600 bg-yellow-50 border-yellow-200';
  if (confidence >= MANIPULATION_COLORS.LOW) return 'text-blue-600 bg-blue-50 border-blue-200';
  return 'text-gray-600 bg-gray-50 border-gray-200';
};

// Цвета для общего счета
export const getOverallScoreColor = (score: number): string => {
  if (score < 30) return 'text-green-600';
  if (score < 60) return 'text-yellow-600';
  if (score < 80) return 'text-orange-600';
  return 'text-red-600';
};

// Метки для уровней уверенности
export const getConfidenceLabel = (confidence: number): string => {
  if (confidence >= MANIPULATION_COLORS.CRITICAL) return 'Критическая';
  if (confidence >= MANIPULATION_COLORS.HIGH) return 'Высокая';
  if (confidence >= MANIPULATION_COLORS.MEDIUM) return 'Средняя';
  if (confidence >= MANIPULATION_COLORS.LOW) return 'Низкая';
  return 'Очень слабая';
};

// Иконки для уровней уверенности
export const getConfidenceIcon = (confidence: number): string => {
  if (confidence >= MANIPULATION_COLORS.CRITICAL) return '🟤';
  if (confidence >= MANIPULATION_COLORS.HIGH) return '🔴';
  if (confidence >= MANIPULATION_COLORS.MEDIUM) return '🟡';
  if (confidence >= MANIPULATION_COLORS.LOW) return '🔵';
  return '⚪';
};

// Получение уровня уверенности по ID
export const getConfidenceLevelById = (levelId: string): { min: number; max: number } => {
  switch (levelId) {
    case 'critical': return { min: MANIPULATION_COLORS.CRITICAL, max: 1.0 };
    case 'high': return { min: MANIPULATION_COLORS.HIGH, max: MANIPULATION_COLORS.CRITICAL };
    case 'medium': return { min: MANIPULATION_COLORS.MEDIUM, max: MANIPULATION_COLORS.HIGH };
    case 'low': return { min: MANIPULATION_COLORS.LOW, max: MANIPULATION_COLORS.MEDIUM };
    default: return { min: 0, max: 1 };
  }
}; 