import json
import uuid
import time
import hashlib
import re
import os
from typing import List, Dict, Any, Optional, Tuple
import openai
try:
    import redis
except ImportError:
    redis = None

from app.models.analysis import (
    Manipulation, 
    ManipulationType, 
    AnalysisResponse,
    AnalysisRequest
)
from app.services.rating_service import RatingService

class ManipulationDetector:
    """Сервис для детекции манипуляций в тексте с использованием гибридного подхода"""
    
    def __init__(self, openai_api_key: str, rating_service: Optional[RatingService] = None):
        """Инициализация детектора"""
        self.client = openai.OpenAI(api_key=openai_api_key)
        self.system_prompt = self._get_system_prompt()
        self.cache = {}  # Простое кэширование в памяти
        
        # Redis кэширование
        if redis:
            try:
                self.redis_client = redis.Redis(host='localhost', port=6379, db=0, decode_responses=True)
                self.redis_available = True
            except:
                self.redis_available = False
                print("Redis недоступен, используется локальное кэширование")
        else:
            self.redis_available = False
            print("Redis недоступен, используется локальное кэширование")
        
        self.patterns = self._load_patterns()
        self.context_patterns = self._load_context_patterns()
        self.literary_patterns = self._load_literary_patterns()
        self.rating_service = rating_service
        
        # Конфигурация моделей
        self.ai_models = {
            "fast": "gpt-3.5-turbo",      # Быстрая модель для обычного анализа
            "accurate": "gpt-4",          # Точная модель для сложных случаев
            "ultra_fast": "gpt-3.5-turbo-16k"  # Очень быстрая для больших текстов
        }
        
        # Модель по умолчанию
        self.default_model = os.getenv("DEFAULT_AI_MODEL", "fast")
        
        # Очищаем кэш при инициализации
        self.clear_cache()
        
    def clear_cache(self):
        """Очистка всего кэша (локального и Redis)"""
        # Очищаем локальный кэш
        self.cache.clear()
        
        # Очищаем Redis кэш если доступен
        if hasattr(self, 'redis_available') and self.redis_available:
            try:
                self.redis_client.flushdb()  # Очищаем всю базу данных Redis
                print("Кэш Redis очищен")
            except Exception as e:
                print(f"Ошибка при очистке Redis кэша: {e}")
        
        print("Весь кэш очищен")
        
    def _load_literary_patterns(self) -> Dict[str, List[str]]:
        """Загрузка паттернов для определения литературного контекста"""
        return {
            'metaphor_indicators': [
                'как', 'словно', 'будто', 'похоже на', 'напоминает', 'аналогично',
                'подобно', 'в виде', 'в образе', 'в форме', 'в стиле'
            ],
            'hyperbole_indicators': [
                'тысячи', 'миллионы', 'бесконечно', 'бескрайне', 'огромный', 'гигантский',
                'крошечный', 'микроскопический', 'невероятно', 'фантастически'
            ],
            'irony_indicators': [
                'конечно же', 'разумеется', 'естественно', 'само собой', 'как же иначе',
                'безусловно', 'несомненно', 'очевидно', 'понятно'
            ],
            'storytelling_indicators': [
                'однажды', 'в далеком прошлом', 'давным-давно', 'жил-был', 'в некотором царстве',
                'история началась', 'все началось с того', 'в то время', 'в те времена'
            ],
            'poetic_indicators': [
                'как волны', 'как ветер', 'как солнце', 'как звезды', 'как море',
                'душа', 'сердце', 'чувства', 'эмоции', 'красота', 'гармония'
            ],
            'academic_indicators': [
                'исследования показывают', 'по данным', 'статистика свидетельствует',
                'анализ демонстрирует', 'эксперименты подтверждают', 'метаанализ выявил'
            ],
            'journalistic_indicators': [
                'по сообщениям', 'как сообщается', 'согласно источникам', 'по информации',
                'как стало известно', 'по данным', 'как заявил', 'как отметил'
            ]
        }
    
    def _is_literary_context(self, text: str, start_pos: int, end_pos: int) -> bool:
        """Определение литературного контекста для найденной манипуляции"""
        # Получаем контекст вокруг найденной манипуляции
        context_start = max(0, start_pos - 100)
        context_end = min(len(text), end_pos + 100)
        context = text[context_start:context_end].lower()
        
        # Проверяем наличие литературных индикаторов
        for category, indicators in self.literary_patterns.items():
            for indicator in indicators:
                if indicator in context:
                    return True
        
        # Проверяем наличие кавычек (прямая речь)
        if '"' in context or '"' in context or '"' in context or '"' in context:
            return True
        
        # Проверяем наличие скобок (комментарии, пояснения)
        if '(' in context and ')' in context:
            return True
        
        # Проверяем наличие двоеточия (пояснения)
        if ':' in context:
            return True
        
        return False
    
    def _analyze_sentence_context(self, sentence: str) -> Dict[str, Any]:
        """Анализ контекста предложения для определения типа контента"""
        context_info = {
            'is_literary': False,
            'is_academic': False,
            'is_journalistic': False,
            'is_storytelling': False,
            'is_poetic': False,
            'is_ironic': False,
            'context_type': 'general'
        }
        
        sentence_lower = sentence.lower()
        
        # Проверяем литературные индикаторы
        for category, indicators in self.literary_patterns.items():
            for indicator in indicators:
                if indicator in sentence_lower:
                    if category == 'metaphor_indicators':
                        context_info['is_literary'] = True
                    elif category == 'hyperbole_indicators':
                        context_info['is_literary'] = True
                    elif category == 'irony_indicators':
                        context_info['is_ironic'] = True
                    elif category == 'storytelling_indicators':
                        context_info['is_storytelling'] = True
                    elif category == 'poetic_indicators':
                        context_info['is_poetic'] = True
                    elif category == 'academic_indicators':
                        context_info['is_academic'] = True
                    elif category == 'journalistic_indicators':
                        context_info['is_journalistic'] = True
        
        # Определяем основной тип контекста
        if context_info['is_academic']:
            context_info['context_type'] = 'academic'
        elif context_info['is_journalistic']:
            context_info['context_type'] = 'journalistic'
        elif context_info['is_storytelling']:
            context_info['context_type'] = 'storytelling'
        elif context_info['is_poetic']:
            context_info['context_type'] = 'poetic'
        elif context_info['is_literary']:
            context_info['context_type'] = 'literary'
        elif context_info['is_ironic']:
            context_info['context_type'] = 'ironic'
        
        return context_info
    
    def _adjust_confidence_for_context(self, confidence: float, context_info: Dict[str, Any], manipulation_type: ManipulationType) -> float:
        """Корректировка уверенности в зависимости от контекста"""
        adjusted_confidence = confidence
        
        # Снижаем уверенность для литературного контекста
        if context_info['is_literary'] or context_info['is_poetic']:
            adjusted_confidence *= 0.3  # Сильно снижаем для литературного контекста
        
        # Снижаем уверенность для иронического контекста
        elif context_info['is_ironic']:
            adjusted_confidence *= 0.4  # Снижаем для иронии
        
        # Снижаем уверенность для storytelling
        elif context_info['is_storytelling']:
            adjusted_confidence *= 0.5  # Снижаем для повествования
        
        # Повышаем уверенность для академического контекста (манипуляции здесь более критичны)
        elif context_info['is_academic']:
            adjusted_confidence *= 1.2  # Повышаем для академического контекста
        
        # Корректируем в зависимости от типа манипуляции
        if manipulation_type == ManipulationType.EMOTIONAL:
            # Эмоциональные манипуляции менее критичны в литературном контексте
            if context_info['is_literary'] or context_info['is_poetic']:
                adjusted_confidence *= 0.2
        elif manipulation_type == ManipulationType.LOGICAL:
            # Логические манипуляции более критичны в академическом контексте
            if context_info['is_academic']:
                adjusted_confidence *= 1.3
        
        return max(0.1, min(1.0, adjusted_confidence))  # Ограничиваем диапазон
    
    def _get_optimal_model(self, model_preference: str, text_length: int) -> str:
        """Выбор оптимальной модели на основе предпочтений и длины текста"""
        
        # Если указана конкретная модель, используем её
        if model_preference in self.ai_models:
            return self.ai_models[model_preference]
        
        # Автоматический выбор на основе длины текста
        if text_length > 4000:
            return self.ai_models["ultra_fast"]  # Для больших текстов
        elif text_length > 1000:
            return self.ai_models["fast"]        # Для средних текстов
        else:
            return self.ai_models["fast"]        # Для коротких текстов
    
    def _get_temperature_for_model(self, model: str) -> float:
        """Получение оптимальной температуры для модели"""
        if "gpt-4" in model:
            return 0.05  # Очень низкая температура для максимальной точности
        else:
            return 0.1  # Низкая температура для точности
    
    def _get_max_tokens_for_analysis(self, model: str, text_length: int) -> int:
        """Получение оптимального количества токенов для анализа"""
        # Базовое количество токенов
        base_tokens = 2000
        
        # Увеличиваем для больших текстов
        if text_length > 2000:
            base_tokens = 3000
        elif text_length > 1000:
            base_tokens = 2500
        
        # Корректируем для разных моделей
        if "gpt-4" in model:
            multiplier = 1.5
        elif "16k" in model:
            multiplier = 1.2
        else:
            multiplier = 1.0
        
        return int(base_tokens * multiplier)
    
    def _enhance_explanation_with_context(self, base_explanation: str, context_info: Dict[str, Any], text: str) -> str:
        """Улучшение объяснения с учетом контекста"""
        enhanced_explanation = base_explanation
        
        # Добавляем информацию о контексте
        if context_info['is_literary'] or context_info['is_poetic']:
            enhanced_explanation += f" (Обнаружено в литературном контексте - уверенность снижена)"
        elif context_info['is_ironic']:
            enhanced_explanation += f" (Обнаружено в ироническом контексте - может быть не манипуляцией)"
        elif context_info['is_storytelling']:
            enhanced_explanation += f" (Обнаружено в повествовательном контексте - уверенность снижена)"
        elif context_info['is_academic']:
            enhanced_explanation += f" (Обнаружено в академическом контексте - особенно критично)"
        elif context_info['is_journalistic']:
            enhanced_explanation += f" (Обнаружено в журналистском контексте)"
        
        # Добавляем специфичные пояснения для разных типов контекста
        if context_info['context_type'] == 'literary':
            enhanced_explanation += " В литературном тексте такие выражения могут быть художественными приемами."
        elif context_info['context_type'] == 'ironic':
            enhanced_explanation += " В ироническом контексте это может быть стилистическим приемом."
        elif context_info['context_type'] == 'academic':
            enhanced_explanation += " В академическом тексте такие выражения требуют особого внимания."
        
        return enhanced_explanation
    
    def _load_patterns(self) -> Dict[str, List[Dict[str, Any]]]:
        """Загрузка паттернов для различных типов манипуляций"""
        return {
            ManipulationType.EMOTIONAL: [
                {
                    'pattern': r'\b(если|когда|пока|пока не).*?(то|тогда|всегда|никогда|пожалеешь|потеряешь|умрешь|сдохнешь)\b',
                    'confidence': 0.7,  # Повышен с 0.6
                    'explanation': 'Эмоциональная манипуляция: использование запугивания или чувства вины',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(никто|ничего|никогда|нигде|ни за что|ни в коем случае)\b',
                    'confidence': 0.6,  # Повышен с 0.5
                    'explanation': 'Эмоциональная манипуляция: абсолютные отрицания для давления',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(всегда|постоянно|все время|каждый раз|всегда так)\b',
                    'confidence': 0.5,  # Повышен с 0.4
                    'explanation': 'Эмоциональная манипуляция: преувеличение для влияния',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(ужасно|кошмарно|страшно|ужас|катастрофа|конец света)\b',
                    'confidence': 0.7,  # Повышен с 0.6
                    'explanation': 'Эмоциональная манипуляция: использование страха',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(плохо|хорошо|ужасно|отлично|прекрасно|ужасный|отличный)\b',
                    'confidence': 0.4,  # Повышен с 0.3
                    'explanation': 'Эмоциональная манипуляция: оценочные суждения',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(пожалей|жалко|бедный|несчастный|страдающий)\b',
                    'confidence': 0.6,  # Повышен с 0.5
                    'explanation': 'Эмоциональная манипуляция: манипуляция жалостью',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(можешь|можешь ли|способен|способна)\b',
                    'confidence': 0.3,  # Повышен с 0.2
                    'explanation': 'Эмоциональная манипуляция: скрытое давление через сомнение в способностях',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(наверное|возможно|вероятно|скорее всего)\b',
                    'confidence': 0.3,  # Повышен с 0.2
                    'explanation': 'Эмоциональная манипуляция: создание неуверенности',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(лучше|хуже|лучший|худший)\b',
                    'confidence': 0.4,  # Повышен с 0.3
                    'explanation': 'Эмоциональная манипуляция: сравнительные оценки',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(должен|обязан|нужно|необходимо|требуется)\b',
                    'confidence': 0.5,
                    'explanation': 'Эмоциональная манипуляция: давление через обязательства',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(нельзя|запрещено|недопустимо|неприемлемо)\b',
                    'confidence': 0.6,
                    'explanation': 'Эмоциональная манипуляция: давление через запреты',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(правильно|неправильно|хорошо|плохо)\b',
                    'confidence': 0.4,
                    'explanation': 'Эмоциональная манипуляция: оценочные суждения',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(конечно|разумеется|естественно|само собой)\b',
                    'confidence': 0.3,
                    'explanation': 'Эмоциональная манипуляция: претензия на очевидность',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(просто|легко|элементарно|банально)\b',
                    'confidence': 0.3,
                    'explanation': 'Эмоциональная манипуляция: преуменьшение сложности',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(на самом деле|по сути|в действительности|в реальности)\b',
                    'confidence': 0.4,
                    'explanation': 'Эмоциональная манипуляция: претензия на истину',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(безоценочно говоря|объективно|нейтрально|непредвзято)\b',
                    'confidence': 0.6,
                    'explanation': 'Эмоциональная манипуляция: ложная объективность',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(интересно, что|любопытно, что|замечательно, что)\b',
                    'confidence': 0.5,
                    'explanation': 'Эмоциональная манипуляция: создание ложной объективности',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(это не делает.*ошибочной|это не означает.*неправильно)\b',
                    'confidence': 0.7,
                    'explanation': 'Эмоциональная манипуляция: пассивная обесценка через "вежливость"',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(человек не всегда способен|люди не всегда могут|не всегда удается)\b',
                    'confidence': 0.6,
                    'explanation': 'Эмоциональная манипуляция: импликация глупости через сочувствие',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(возможно, есть смысл|стоит рассмотреть|можно подумать)\b',
                    'confidence': 0.5,
                    'explanation': 'Эмоциональная манипуляция: скрытый призыв к действию',
                    'context_sensitive': True
                }
            ],
            ManipulationType.LOGICAL: [
                {
                    'pattern': r'\b(все|каждый|любой|всякий|никто|ничто|всегда|никогда)\b',
                    'confidence': 0.6,  # Повышен с 0.5
                    'explanation': 'Логическая манипуляция: обобщения без доказательств',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(очевидно|ясно|понятно|несомненно|безусловно|конечно)\b',
                    'confidence': 0.5,  # Повышен с 0.4
                    'explanation': 'Логическая манипуляция: утверждение без аргументации',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(либо|или|или-или|выбирай|решай|определяйся)\b',
                    'confidence': 0.7,  # Повышен с 0.6
                    'explanation': 'Логическая манипуляция: ложная дихотомия',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(потому что|так как|поскольку|ведь|же|все-таки)\b',
                    'confidence': 0.4,  # Повышен с 0.3
                    'explanation': 'Логическая манипуляция: ложные причинно-следственные связи',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(если.*то.*а если.*то)\b',
                    'confidence': 0.7,  # Повышен с 0.6
                    'explanation': 'Логическая манипуляция: скользкий склон',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(единственно|только|исключительно|никак иначе)\b',
                    'confidence': 0.6,  # Повышен с 0.5
                    'explanation': 'Логическая манипуляция: ограничение выбора',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(следовательно|значит|итак|таким образом)\b',
                    'confidence': 0.4,  # Повышен с 0.3
                    'explanation': 'Логическая манипуляция: навязывание выводов',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(вообще|в принципе|в целом|в основном)\b',
                    'confidence': 0.4,  # Повышен с 0.3
                    'explanation': 'Логическая манипуляция: неопределенные обобщения',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(как правило|обычно|часто|редко)\b',
                    'confidence': 0.4,  # Повышен с 0.3
                    'explanation': 'Логическая манипуляция: статистические обобщения без данных',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(почти никто из экспертов|большинство специалистов|все практики)\b',
                    'confidence': 0.7,
                    'explanation': 'Логическая манипуляция: аргумент от нормы через мнимый консенсус',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(вопросы, которые.*утратили актуальность|проблемы, которые.*решены)\b',
                    'confidence': 0.6,
                    'explanation': 'Логическая манипуляция: смена рамки (reframing)',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(трудно воспринимать всерьез|сложно относиться серьезно)\b',
                    'confidence': 0.6,
                    'explanation': 'Логическая манипуляция: скрытое обесценивание',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(сместить фокус|переключить внимание|изменить направление)\b',
                    'confidence': 0.5,
                    'explanation': 'Логическая манипуляция: призыв к прекращению дискуссии',
                    'context_sensitive': True
                }
            ],
            ManipulationType.SOCIAL: [
                {
                    'pattern': r'\b(все|все люди|все вокруг|все говорят|все знают|все думают)\b',
                    'confidence': 0.6,  # Повышен с 0.5
                    'explanation': 'Социальная манипуляция: апелляция к большинству',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(эксперты|специалисты|ученые|врачи|психологи|аналитики)\b',
                    'confidence': 0.7,  # Повышен с 0.6
                    'explanation': 'Социальная манипуляция: апелляция к авторитету',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(нормально|обычно|принято|традиционно|стандартно)\b',
                    'confidence': 0.5,  # Повышен с 0.4
                    'explanation': 'Социальная манипуляция: апелляция к нормам',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(не как все|не как другие|не как принято|не как положено)\b',
                    'confidence': 0.6,  # Повышен с 0.5
                    'explanation': 'Социальная манипуляция: давление через отличие',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(нормальные люди|обычные люди|порядочные люди)\b',
                    'confidence': 0.7,  # Повышен с 0.6
                    'explanation': 'Социальная манипуляция: апелляция к социальным нормам',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(в наше время|в современном мире|сегодня принято)\b',
                    'confidence': 0.5,  # Повышен с 0.4
                    'explanation': 'Социальная манипуляция: апелляция к современности',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(успешные|умные|образованные|культурные)\b',
                    'confidence': 0.5,  # Повышен с 0.4
                    'explanation': 'Социальная манипуляция: апелляция к статусу',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(молодежь|поколение|современная молодежь)\b',
                    'confidence': 0.4,  # Повышен с 0.3
                    'explanation': 'Социальная манипуляция: апелляция к возрастным группам',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(настоящие|истинные|подлинные|аутентичные)\b',
                    'confidence': 0.5,  # Повышен с 0.4
                    'explanation': 'Социальная манипуляция: апелляция к аутентичности',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(все так делают|все поступают|все используют)\b',
                    'confidence': 0.6,
                    'explanation': 'Социальная манипуляция: стадное чувство',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(не отставать|не отставать от других|быть в тренде)\b',
                    'confidence': 0.5,
                    'explanation': 'Социальная манипуляция: давление через отставание',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(мнение большинства|общественное мнение|народное мнение)\b',
                    'confidence': 0.6,
                    'explanation': 'Социальная манипуляция: апелляция к большинству',
                    'context_sensitive': True
                }
            ],
            ManipulationType.LANGUAGE: [
                {
                    'pattern': r'\b(должен|обязан|нужно|необходимо|требуется|следует)\b',
                    'confidence': 0.6,  # Повышен с 0.5
                    'explanation': 'Языковая манипуляция: модальные глаголы давления',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(нельзя|запрещено|недопустимо|не положено|не принято)\b',
                    'confidence': 0.6,  # Повышен с 0.5
                    'explanation': 'Языковая манипуляция: абсолютные запреты',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(правильно|неправильно|хорошо|плохо|верно|ошибочно)\b',
                    'confidence': 0.5,  # Повышен с 0.4
                    'explanation': 'Языковая манипуляция: оценочные суждения',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(всегда|никогда|постоянно|все время|каждый раз)\b',
                    'confidence': 0.5,  # Повышен с 0.4
                    'explanation': 'Языковая манипуляция: абсолютные утверждения',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(конечно|разумеется|естественно|само собой)\b',
                    'confidence': 0.4,  # Повышен с 0.3
                    'explanation': 'Языковая манипуляция: презумпция согласия',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(как известно|как все знают|общеизвестно)\b',
                    'confidence': 0.6,  # Повышен с 0.5
                    'explanation': 'Языковая манипуляция: презумпция знания',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(просто|легко|без проблем|не сложно)\b',
                    'confidence': 0.4,  # Повышен с 0.3
                    'explanation': 'Языковая манипуляция: преуменьшение сложности',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(на самом деле|в действительности|по сути|по существу)\b',
                    'confidence': 0.4,  # Повышен с 0.3
                    'explanation': 'Языковая манипуляция: претензия на истину',
                    'context_sensitive': True
                },
                {
                    'pattern': r'\b(конечно же|естественно|разумеется|само собой разумеется)\b',
                    'confidence': 0.5,  # Повышен с 0.4
                    'explanation': 'Языковая манипуляция: презумпция очевидности',
                    'context_sensitive': True
                }
            ]
        }

    def _load_context_patterns(self) -> List[Dict[str, Any]]:
        """Загрузка паттернов для контекстного анализа"""
        return [
            # Эмоциональные триггеры в контексте
            {
                'pattern': r'\b(ужасно|страшно|кошмарно|катастрофически)\b',
                'type': ManipulationType.EMOTIONAL,
                'confidence': 0.2,
                'context_words': ['если', 'когда', 'пока', 'пока не'],
                'explanation_template': 'Эмоциональная манипуляция: использование страха в контексте "{context}"'
            },
            {
                'pattern': r'\b(пожалей|жалко|бедный|несчастный)\b',
                'type': ManipulationType.EMOTIONAL,
                'confidence': 0.3,
                'context_words': ['должен', 'нужно', 'обязан'],
                'explanation_template': 'Эмоциональная манипуляция: манипуляция жалостью в контексте "{context}"'
            },
            
            # Логические ошибки в контексте
            {
                'pattern': r'\b(всегда|никогда|все|никто|ничто)\b',
                'type': ManipulationType.LOGICAL,
                'confidence': 0.2,
                'context_words': ['потому что', 'так как', 'поскольку'],
                'explanation_template': 'Логическая манипуляция: абсолютные обобщения в контексте "{context}"'
            },
            {
                'pattern': r'\b(очевидно|понятно|ясно|несомненно)\b',
                'type': ManipulationType.LOGICAL,
                'confidence': 0.3,
                'context_words': ['следовательно', 'значит', 'итак'],
                'explanation_template': 'Логическая манипуляция: навязывание выводов в контексте "{context}"'
            },
            
            # Социальное давление в контексте
            {
                'pattern': r'\b(нормально|обычно|принято|стандартно)\b',
                'type': ManipulationType.SOCIAL,
                'confidence': 0.2,
                'context_words': ['все', 'все люди', 'все вокруг'],
                'explanation_template': 'Социальная манипуляция: апелляция к нормам в контексте "{context}"'
            },
            {
                'pattern': r'\b(не как все|не как другие)\b',
                'type': ManipulationType.SOCIAL,
                'confidence': 0.4,
                'context_words': ['должен', 'нужно', 'обязан'],
                'explanation_template': 'Социальная манипуляция: давление через отличие в контексте "{context}"'
            },
            
            # Языковые манипуляции в контексте
            {
                'pattern': r'\b(должен|обязан|нужно|необходимо)\b',
                'type': ManipulationType.LANGUAGE,
                'confidence': 0.2,
                'context_words': ['иначе', 'а то', 'в противном случае'],
                'explanation_template': 'Языковая манипуляция: давление через последствия в контексте "{context}"'
            },
            {
                'pattern': r'\b(правильно|неправильно|хорошо|плохо)\b',
                'type': ManipulationType.LANGUAGE,
                'confidence': 0.3,
                'context_words': ['все', 'все люди', 'нормальные люди'],
                'explanation_template': 'Языковая манипуляция: оценочные суждения в социальном контексте "{context}"'
            },
            {
                'pattern': r'\b(безоценочно|объективно|нейтрально)\b',
                'type': ManipulationType.LANGUAGE,
                'confidence': 0.4,
                'context_words': ['говоря', 'рассуждая', 'анализируя'],
                'explanation_template': 'Языковая манипуляция: ложная объективность в контексте "{context}"'
            },
            {
                'pattern': r'\b(интересно|любопытно|замечательно)\b',
                'type': ManipulationType.LANGUAGE,
                'confidence': 0.3,
                'context_words': ['что', 'как', 'почему'],
                'explanation_template': 'Языковая манипуляция: создание ложной объективности в контексте "{context}"'
            },
            {
                'pattern': r'\b(не делает|не означает|не говорит)\b',
                'type': ManipulationType.EMOTIONAL,
                'confidence': 0.5,
                'context_words': ['ошибочной', 'неправильно', 'плохо'],
                'explanation_template': 'Эмоциональная манипуляция: пассивная обесценка в контексте "{context}"'
            },
            {
                'pattern': r'\b(не всегда способен|не всегда может|не всегда удается)\b',
                'type': ManipulationType.EMOTIONAL,
                'confidence': 0.4,
                'context_words': ['человек', 'люди', 'мы'],
                'explanation_template': 'Эмоциональная манипуляция: импликация глупости в контексте "{context}"'
            },
            {
                'pattern': r'\b(есть смысл|стоит|можно)\b',
                'type': ManipulationType.LANGUAGE,
                'confidence': 0.3,
                'context_words': ['сместить', 'переключить', 'изменить'],
                'explanation_template': 'Языковая манипуляция: скрытый призыв в контексте "{context}"'
            }
        ]
    
    def _get_system_prompt(self) -> str:
        """Получение системного промпта для OpenAI"""
        return """Ты - эксперт по анализу манипулятивных техник в тексте. Твоя задача - выявить ВСЕ манипулятивные элементы, включая скрытые, тонкие и контекстные.

КРИТИЧЕСКИ ВАЖНО:
- Будь максимально чувствительным к манипуляциям
- Отмечай даже очень слабые признаки (уверенность 0.1-0.2)
- Ищи скрытые манипуляции в контексте и подтексте
- Различай литературные приемы от настоящих манипуляций
- Учитывай культурный и социальный контекст
- Обращай внимание на ПАССИВНЫЕ манипуляции (через "вежливость", "объективность")
- Ищи ИМПЛИКАЦИИ и скрытые послания
- Отмечай СМЕНУ РАМКИ (reframing) и ЛОЖНУЮ ОБЪЕКТИВНОСТЬ

Типы манипуляций:
1. **emotional_manipulation**: 
   - Запугивание, чувство вины, эмоциональный шантаж
   - Апелляция к страху, эмоциональное давление
   - Создание неуверенности, импликация глупости через сочувствие
   - Пассивная обесценка через "вежливость"

2. **logical_manipulation**: 
   - Ложная дихотомия, обобщения без доказательств
   - Ложные причинно-следственные связи, скользкий склон
   - Логические ошибки, аргумент от нормы
   - Смена рамки (reframing), перевод в другую категорию

3. **social_manipulation**: 
   - Апелляция к авторитету, стадное чувство
   - Социальное давление, апелляция к большинству
   - Социальное исключение, аргумент от нормы
   - Давление через мнимый консенсус

4. **language_manipulation**: 
   - Модальные глаголы давления, абсолютные утверждения
   - Оценочные суждения, двусмысленность, преувеличения
   - Ложная объективность, презумпция согласия
   - Призыв к прекращению дискуссии ("заткнись красиво")

Ключевые паттерны для поиска:
- Эмоциональные: "если не... то", "пожалеешь", "потеряешь", "можешь", "способен", "лучше", "хуже", "страшно", "ужасно", "человек не всегда способен"
- Логические: "все", "никто", "никогда", "всегда", "либо... либо", "очевидно", "понятно", "следовательно", "почти никто из экспертов"
- Социальные: "эксперты говорят", "все знают", "нормальные люди", "все так делают", "успешные", "настоящие", "большинство практиков"
- Языковые: "должен", "обязан", "нужно", "нельзя", "правильно", "неправильно", "конечно", "разумеется", "безоценочно говоря", "интересно, что"

Специальные паттерны для поиска:
- "Безоценочно говоря..." → Ложная объективность
- "Это не делает их позицию ошибочной..." → Пассивная обесценка
- "почти никто из экспертов не поддерживает" → Аргумент от нормы
- "человек не всегда способен отличить" → Импликация глупости
- "вопросы, которые утратили актуальность" → Смена рамки
- "возможно, есть смысл сместить фокус" → Призыв к прекращению дискуссии

Уровни уверенности:
- 0.8-1.0: Явная манипуляция
- 0.6-0.8: Сильная манипуляция  
- 0.4-0.6: Средняя манипуляция
- 0.2-0.4: Слабая манипуляция
- 0.1-0.2: Очень слабая манипуляция

Корректировки по контексту:
- Литературный/поэтический: снижай уверенность на 70%
- Иронический: снижай уверенность на 60%
- Повествовательный: снижай уверенность на 50%

ВАЖНО: Ищи ВСЕ манипуляции, даже если они кажутся неочевидными. Текст может содержать несколько слоев манипуляций.

Отвечай ТОЛЬКО в формате JSON:
{
    "manipulations": [
        {
            "text": "найденный текст",
            "start": позиция_начала,
            "end": позиция_конца,
            "type": "тип_манипуляции",
            "score": 0.85,
            "explanation": "объяснение с учетом контекста",
            "suggestions": ["рекомендация1", "рекомендация2", "рекомендация3"]
        }
    ]
}"""
    
    def _get_cache_key(self, text: str) -> str:
        """Генерация ключа кэша для текста"""
        return hashlib.md5(text.encode()).hexdigest()
    
    def _get_from_cache(self, text: str) -> Optional[AnalysisResponse]:
        """Получение результата из кэша (отключено для очистки истории)"""
        # Отключаем кэш для полной очистки истории
        return None
        
        # cache_key = self._get_cache_key(text)
        # 
        # # Сначала проверяем Redis
        # if self.redis_available:
        #     try:
        #         cached_data = self.redis_client.get(cache_key)
        #         if cached_data:
        #             cached_dict = json.loads(cached_data)
        #             return AnalysisResponse(**cached_dict)
        #     except Exception as e:
        #         print(f"Redis error: {e}")
        # 
        # # Fallback на локальный кэш
        # return self.cache.get(cache_key)
    
    def _save_to_cache(self, text: str, result: AnalysisResponse):
        """Сохранение результата в кэш (отключено для очистки истории)"""
        # Отключаем сохранение в кэш для полной очистки истории
        pass
        
        # cache_key = self._get_cache_key(text)
        # 
        # # Сохраняем в Redis
        # if self.redis_available:
        #     try:
        #         result_dict = result.dict()
        #         self.redis_client.setex(cache_key, 3600, json.dumps(result_dict))  # TTL 1 час
        #     except Exception as e:
        #         print(f"Redis save error: {e}")
        # 
        # # Также сохраняем в локальный кэш
        # self.cache[cache_key] = result
    
    def _find_pattern_manipulations(self, text: str) -> List[Manipulation]:
        """Поиск манипуляций с помощью регулярных выражений с учетом контекста"""
        manipulations = []
        
        # Разбиваем текст на предложения для контекстного анализа
        sentences = re.split(r'[.!?]+', text)
        sentence_start = 0
        
        for sentence in sentences:
            sentence = sentence.strip()
            if not sentence:
                sentence_start += len(sentence) + 1
                continue
            
            # Анализируем контекст предложения
            context_info = self._analyze_sentence_context(sentence)
            
            for manipulation_type, patterns in self.patterns.items():
                for pattern_info in patterns:
                    pattern = pattern_info['pattern']
                    base_confidence = pattern_info['confidence']
                    explanation = pattern_info['explanation']
                    context_sensitive = pattern_info.get('context_sensitive', False)
                    
                    # Поиск совпадений в предложении
                    for match in re.finditer(pattern, sentence, re.IGNORECASE):
                        matched_text = match.group(0)
                        start_pos = match.start() + sentence_start
                        end_pos = match.end() + sentence_start
                        
                        # Проверяем, что позиции корректны
                        if start_pos < 0 or end_pos > len(text) or start_pos >= end_pos:
                            continue
                        
                        # Проверяем, что найденный текст соответствует позициям
                        actual_text = text[start_pos:end_pos]
                        if matched_text != actual_text:
                            # Ищем точное совпадение
                            found_pos = text.find(matched_text)
                            if found_pos != -1:
                                start_pos = found_pos
                                end_pos = found_pos + len(matched_text)
                            else:
                                continue
                        
                        # Корректируем уверенность в зависимости от контекста
                        if context_sensitive:
                            adjusted_confidence = self._adjust_confidence_for_context(
                                base_confidence, context_info, manipulation_type
                            )
                        else:
                            adjusted_confidence = base_confidence
                        
                        # Проверяем литературный контекст
                        if self._is_literary_context(text, start_pos, end_pos):
                            adjusted_confidence *= 0.3  # Дополнительное снижение для литературного контекста
                        
                        # Если уверенность слишком низкая, пропускаем
                        if adjusted_confidence < 0.1:
                            continue
                        
                        # Обновляем объяснение с учетом контекста
                        enhanced_explanation = self._enhance_explanation_with_context(
                            explanation, context_info, matched_text
                        )
                        
                        manipulation = Manipulation(
                            id=str(uuid.uuid4()),
                            text=matched_text,
                            start=start_pos,
                            end=end_pos,
                            score=adjusted_confidence,
                            type=manipulation_type,
                            explanation=enhanced_explanation,
                            suggestions=self._get_enhanced_suggestions_for_type(manipulation_type, matched_text),
                            confidence=adjusted_confidence
                        )
                        manipulations.append(manipulation)
            
            sentence_start += len(sentence) + 1
        
        return manipulations
    
    def _get_suggestions_for_type(self, manipulation_type: ManipulationType) -> List[str]:
        """Получение рекомендаций для типа манипуляции"""
        suggestions = {
            ManipulationType.EMOTIONAL: [
                'Вместо запугивания: "Это может быть сложно, но у тебя есть выбор"',
                'Вместо чувства вины: "Ты можешь принять решение, которое считаешь правильным"',
                'Используйте факты вместо эмоций'
            ],
            ManipulationType.LOGICAL: [
                'Вместо обобщений: "В некоторых случаях это может быть так"',
                'Вместо ложной дихотомии: "Есть несколько вариантов решения"',
                'Подтверждайте утверждения фактами'
            ],
            ManipulationType.SOCIAL: [
                'Вместо апелляции к авторитету: "Давайте рассмотрим разные мнения"',
                'Вместо стадного чувства: "Каждый может иметь свое мнение"',
                'Приводите конкретные источники'
            ],
            ManipulationType.LANGUAGE: [
                'Вместо "должен": "Можешь рассмотреть возможность"',
                'Вместо абсолютных утверждений: "Это может быть так"',
                'Используйте более мягкие формулировки'
            ]
        }
        return suggestions.get(manipulation_type, ['Используйте более честную коммуникацию'])

    def _get_enhanced_suggestions_for_type(self, manipulation_type: ManipulationType, text: str = "") -> List[str]:
        """Получение расширенных рекомендаций с учетом конкретного текста"""
        base_suggestions = self._get_suggestions_for_type(manipulation_type)
        enhanced_suggestions = base_suggestions.copy()
        
        # Добавляем специфичные рекомендации в зависимости от типа и текста
        if manipulation_type == ManipulationType.EMOTIONAL:
            if any(word in text.lower() for word in ['ужасно', 'страшно', 'кошмарно']):
                enhanced_suggestions.extend([
                    'Вместо преувеличения: "Это может быть неприятно"',
                    'Используйте конкретные факты вместо эмоциональных оценок',
                    'Объясните, почему это важно, не прибегая к страху'
                ])
            elif any(word in text.lower() for word in ['пожалей', 'жалко', 'бедный']):
                enhanced_suggestions.extend([
                    'Вместо манипуляции жалостью: "Это требует внимания"',
                    'Предложите конкретные способы помощи',
                    'Объясните ситуацию объективно'
                ])
            elif any(word in text.lower() for word in ['можешь', 'способен']):
                enhanced_suggestions.extend([
                    'Вместо сомнения в способностях: "У тебя есть навыки для этого"',
                    'Предложите поддержку и ресурсы',
                    'Сфокусируйтесь на возможностях, а не на ограничениях'
                ])
        
        elif manipulation_type == ManipulationType.LOGICAL:
            if any(word in text.lower() for word in ['все', 'каждый', 'никто']):
                enhanced_suggestions.extend([
                    'Вместо обобщений: "Многие люди..." или "Некоторые..."',
                    'Приведите конкретные примеры или статистику',
                    'Уточните, о какой именно группе идет речь'
                ])
            elif any(word in text.lower() for word in ['очевидно', 'понятно', 'ясно']):
                enhanced_suggestions.extend([
                    'Вместо "очевидно": "Вот факты, которые это подтверждают"',
                    'Объясните логику рассуждения',
                    'Предоставьте доказательства'
                ])
            elif any(word in text.lower() for word in ['следовательно', 'значит', 'итак']):
                enhanced_suggestions.extend([
                    'Вместо навязывания выводов: "Это может означать..."',
                    'Предложите несколько возможных интерпретаций',
                    'Позвольте читателю самому сделать выводы'
                ])
        
        elif manipulation_type == ManipulationType.SOCIAL:
            if any(word in text.lower() for word in ['эксперты', 'специалисты', 'ученые']):
                enhanced_suggestions.extend([
                    'Вместо апелляции к авторитету: "Исследования показывают..."',
                    'Приведите конкретные источники и цитаты',
                    'Объясните, почему это мнение авторитетно'
                ])
            elif any(word in text.lower() for word in ['все', 'все люди', 'все вокруг']):
                enhanced_suggestions.extend([
                    'Вместо "все": "Многие люди..." или "Большинство..."',
                    'Приведите конкретные примеры',
                    'Уважайте право на иное мнение'
                ])
            elif any(word in text.lower() for word in ['нормально', 'обычно', 'принято']):
                enhanced_suggestions.extend([
                    'Вместо апелляции к нормам: "В нашей культуре принято..."',
                    'Объясните, почему это важно',
                    'Учитывайте культурные различия'
                ])
        
        elif manipulation_type == ManipulationType.LANGUAGE:
            if any(word in text.lower() for word in ['должен', 'обязан', 'нужно']):
                enhanced_suggestions.extend([
                    'Вместо "должен": "Можешь рассмотреть..." или "Рекомендую..."',
                    'Объясните, почему это важно',
                    'Предложите альтернативы'
                ])
            elif any(word in text.lower() for word in ['правильно', 'неправильно', 'хорошо', 'плохо']):
                enhanced_suggestions.extend([
                    'Вместо оценочных суждений: "Это соответствует..." или "Это не соответствует..."',
                    'Объясните критерии оценки',
                    'Используйте объективные меры'
                ])
            elif any(word in text.lower() for word in ['просто', 'легко', 'без проблем']):
                enhanced_suggestions.extend([
                    'Вместо преуменьшения сложности: "Это требует..."',
                    'Будьте честны о возможных трудностях',
                    'Предложите поддержку'
                ])
        
        return enhanced_suggestions[:5]  # Ограничиваем количество рекомендаций
    
    def _analyze_context(self, text: str, manipulations: List[Manipulation]) -> List[Manipulation]:
        """Контекстный анализ для выявления скрытых манипуляций"""
        enhanced_manipulations = manipulations.copy()
        
        # Анализ контекста предложений
        sentences = text.split('.')
        sentence_start = 0
        
        for sentence in sentences:
            sentence = sentence.strip()
            if not sentence:
                sentence_start += len(sentence) + 1
                continue
            
            # Проверяем наличие манипуляций в предложении
            sentence_manipulations = [m for m in manipulations 
                                   if m.start >= sentence_start and m.end <= sentence_start + len(sentence)]
            
            # Если в предложении есть манипуляции, ищем дополнительные
            if sentence_manipulations:
                # Ищем дополнительные манипулятивные элементы
                additional_manipulations = self._find_context_manipulations(sentence, sentence_start)
                enhanced_manipulations.extend(additional_manipulations)
            
            # Анализируем контекстные паттерны
            context_manipulations = self._find_context_pattern_manipulations(sentence, sentence_start)
            enhanced_manipulations.extend(context_manipulations)
            
            sentence_start += len(sentence) + 1
        
        return enhanced_manipulations
    
    def _find_context_manipulations(self, sentence: str, offset: int) -> List[Manipulation]:
        """Поиск дополнительных манипуляций в контексте предложения"""
        manipulations = []
        
        # Расширенные паттерны для контекстного анализа
        context_patterns = [
            # Эмоциональные триггеры
            (r'\b(ужасно|страшно|кошмарно|катастрофически)\b', ManipulationType.EMOTIONAL, 0.3),
            (r'\b(пожалей|жалко|бедный|несчастный)\b', ManipulationType.EMOTIONAL, 0.4),
            (r'\b(безоценочно говоря|объективно|нейтрально)\b', ManipulationType.EMOTIONAL, 0.6),
            (r'\b(интересно, что|любопытно, что)\b', ManipulationType.EMOTIONAL, 0.5),
            (r'\b(это не делает.*ошибочной)\b', ManipulationType.EMOTIONAL, 0.7),
            (r'\b(человек не всегда способен)\b', ManipulationType.EMOTIONAL, 0.6),
            (r'\b(возможно, есть смысл)\b', ManipulationType.EMOTIONAL, 0.5),
            
            # Логические ошибки
            (r'\b(всегда|никогда|все|никто|ничто)\b', ManipulationType.LOGICAL, 0.3),
            (r'\b(очевидно|понятно|ясно|несомненно)\b', ManipulationType.LOGICAL, 0.4),
            (r'\b(почти никто из экспертов)\b', ManipulationType.LOGICAL, 0.7),
            (r'\b(вопросы, которые.*утратили актуальность)\b', ManipulationType.LOGICAL, 0.6),
            (r'\b(трудно воспринимать всерьез)\b', ManipulationType.LOGICAL, 0.6),
            (r'\b(сместить фокус)\b', ManipulationType.LOGICAL, 0.5),
            
            # Социальное давление
            (r'\b(нормально|обычно|принято|стандартно)\b', ManipulationType.SOCIAL, 0.3),
            (r'\b(не как все|не как другие)\b', ManipulationType.SOCIAL, 0.5),
            (r'\b(большинство практиков)\b', ManipulationType.SOCIAL, 0.6),
            
            # Языковые манипуляции
            (r'\b(должен|обязан|нужно|необходимо)\b', ManipulationType.LANGUAGE, 0.3),
            (r'\b(правильно|неправильно|хорошо|плохо)\b', ManipulationType.LANGUAGE, 0.4),
        ]
        
        for pattern, manipulation_type, confidence in context_patterns:
            for match in re.finditer(pattern, sentence, re.IGNORECASE):
                # Проверяем, что это не дубликат существующих манипуляций
                is_duplicate = False
                for existing_manip in manipulations:
                    if (match.start() + offset == existing_manip.start and 
                        match.end() + offset == existing_manip.end):
                        is_duplicate = True
                        break
                
                if not is_duplicate:
                    manipulation = Manipulation(
                        id=str(uuid.uuid4()),
                        text=match.group(0),
                        start=match.start() + offset,
                        end=match.end() + offset,
                        score=confidence,
                        type=manipulation_type,
                        explanation=f"Контекстная манипуляция: {match.group(0)}",
                        suggestions=self._get_suggestions_for_type(manipulation_type),
                        confidence=confidence
                    )
                    manipulations.append(manipulation)
        
        return manipulations

    def _find_context_pattern_manipulations(self, sentence: str, offset: int) -> List[Manipulation]:
        """Поиск манипуляций на основе контекстных паттернов"""
        manipulations = []
        
        for pattern_info in self.context_patterns:
            pattern = pattern_info['pattern']
            manipulation_type = pattern_info['type']
            base_confidence = pattern_info['confidence']
            context_words = pattern_info['context_words']
            explanation_template = pattern_info['explanation_template']
            
            for match in re.finditer(pattern, sentence, re.IGNORECASE):
                matched_text = match.group(0)
                
                # Проверяем наличие контекстных слов в предложении
                context_found = False
                context_text = ""
                
                for context_word in context_words:
                    if context_word.lower() in sentence.lower():
                        context_found = True
                        context_text = context_word
                        break
                
                # Если контекст найден, увеличиваем уверенность
                confidence = base_confidence
                if context_found:
                    confidence += 0.2
                    explanation = explanation_template.format(context=context_text)
                else:
                    explanation = f"Потенциальная манипуляция: {matched_text}"
                
                # Проверяем, что это не дубликат
                is_duplicate = False
                for existing_manip in manipulations:
                    if (match.start() + offset == existing_manip.start and 
                        match.end() + offset == existing_manip.end):
                        is_duplicate = True
                        break
                
                if not is_duplicate:
                    manipulation = Manipulation(
                        id=str(uuid.uuid4()),
                        text=matched_text,
                        start=match.start() + offset,
                        end=match.end() + offset,
                        score=confidence,
                        type=manipulation_type,
                        explanation=explanation,
                        suggestions=self._get_enhanced_suggestions_for_type(manipulation_type, matched_text),
                        confidence=confidence
                    )
                    manipulations.append(manipulation)
        
        return manipulations

    async def analyze_text(self, text: str, language: str = "ru", user_id: Optional[str] = None, fast_mode: bool = False, model_preference: str = "fast") -> AnalysisResponse:
        """
        Анализ текста на предмет манипуляций с использованием гибридного подхода
        и учетом оценок пользователя
        """
        start_time = time.time()
        
        # Пропускаем кэш для полной очистки истории
        # cache_key = f"{self._get_cache_key(text)}_{user_id or 'anonymous'}"
        # cached_result = self.cache.get(cache_key)
        # if cached_result:
        #     return cached_result
        
        try:
            # Всегда используем ИИ анализ для точности
            # 1. Анализ с помощью OpenAI (основной)
            openai_manipulations = await self._analyze_with_openai(text, model_preference)
            
            # 2. Контекстный анализ для дополнительных манипуляций
            context_manipulations = self._analyze_context(text, openai_manipulations)
            
            # Объединяем результаты
            all_manipulations = []
            all_manipulations.extend(openai_manipulations)
            all_manipulations.extend(context_manipulations)
            

            
            # 5. Объединяем пересекающиеся манипуляции
            merged_manipulations = self._merge_manipulations(all_manipulations)
            
            # 6. Применяем корректировки на основе оценок пользователя
            if user_id and self.rating_service:
                merged_manipulations = self._apply_user_rating_adjustments(merged_manipulations, user_id)
            
            # 7. Сортируем по уверенности
            merged_manipulations.sort(key=lambda x: x.confidence, reverse=True)
            
            # 8. Вычисляем общий счет
            total_score = self._calculate_total_score(merged_manipulations, len(text))
            
            # 9. Генерируем общие рекомендации
            general_suggestions = self._generate_general_suggestions(merged_manipulations)
            
            # 10. Создаем результат
            result = AnalysisResponse(
                manipulations=merged_manipulations,
                total_score=total_score,
                suggestions=general_suggestions,
                processing_time=time.time() - start_time
            )
            
            # Отключаем сохранение в кэш для полной очистки истории
            # self.cache[cache_key] = result
            
            return result
            
        except Exception as e:
            print(f"Analysis failed: {e}")
            # Используем fallback анализ вместо пустого результата
            return self._fallback_analysis(text)
    
    async def _analyze_with_openai(self, text: str, model_preference: str = "fast") -> List[Manipulation]:
        """Анализ с помощью OpenAI API с выбором модели"""
        try:
            # Выбираем оптимальную модель
            model = self._get_optimal_model(model_preference, len(text))
            temperature = self._get_temperature_for_model(model)
            max_tokens = self._get_max_tokens_for_analysis(model, len(text))
            
            user_prompt = f"""Проанализируй текст на манипуляции. Будь максимально чувствительным и найди ВСЕ манипулятивные элементы, включая скрытые, тонкие и контекстные.

ТЕКСТ: "{text}"

КРИТИЧЕСКИ ВАЖНО:
- Отмечай даже очень слабые признаки манипуляции (уверенность 0.1-0.2)
- Ищи скрытые манипуляции в контексте и подтексте
- Различай литературные приемы от настоящих манипуляций
- Учитывай культурный и социальный контекст
- Обращай внимание на ПАССИВНЫЕ манипуляции (через "вежливость", "объективность")
- Ищи ИМПЛИКАЦИИ и скрытые послания
- Отмечай СМЕНУ РАМКИ (reframing) и ЛОЖНУЮ ОБЪЕКТИВНОСТЬ

Ключевые паттерны для поиска:
- Эмоциональные: "если не... то", "пожалеешь", "потеряешь", "можешь", "способен", "лучше", "хуже", "страшно", "ужасно", "человек не всегда способен"
- Логические: "все", "никто", "никогда", "всегда", "либо... либо", "очевидно", "понятно", "следовательно", "почти никто из экспертов"
- Социальные: "эксперты говорят", "все знают", "нормальные люди", "все так делают", "успешные", "настоящие", "большинство практиков"
- Языковые: "должен", "обязан", "нужно", "нельзя", "правильно", "неправильно", "конечно", "разумеется", "безоценочно говоря", "интересно, что"

Специальные паттерны для поиска:
- "Безоценочно говоря..." → Ложная объективность
- "Это не делает их позицию ошибочной..." → Пассивная обесценка
- "почти никто из экспертов не поддерживает" → Аргумент от нормы
- "человек не всегда способен отличить" → Импликация глупости
- "вопросы, которые утратили актуальность" → Смена рамки
- "возможно, есть смысл сместить фокус" → Призыв к прекращению дискуссии

Уровни уверенности:
- 0.8-1.0: Явная манипуляция
- 0.6-0.8: Сильная манипуляция  
- 0.4-0.6: Средняя манипуляция
- 0.2-0.4: Слабая манипуляция
- 0.1-0.2: Очень слабая манипуляция

Корректировки по контексту:
- Литературный/поэтический: снижай уверенность на 70%
- Иронический: снижай уверенность на 60%
- Повествовательный: снижай уверенность на 50%

ВАЖНО: Ищи ВСЕ манипуляции, даже если они кажутся неочевидными. Текст может содержать несколько слоев манипуляций.

Возвращай результат в JSON формате:
{{
  "manipulations": [
    {{
      "text": "найденный текст",
      "start": позиция_начала,
      "end": позиция_конца,
      "type": "тип_манипуляции",
      "score": 0.85,
      "explanation": "объяснение с учетом контекста",
      "suggestions": ["рекомендация1", "рекомендация2", "рекомендация3"]
    }}
  ]
}}

ВАЖНО: Позиции start и end должны точно соответствовать позициям в исходном тексте!"""
            
            response = self.client.chat.completions.create(
                model=model,
                messages=[
                    {"role": "system", "content": self.system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                temperature=temperature,
                max_tokens=max_tokens
            )
            
            return self._parse_openai_response(response.choices[0].message.content, text)
            
        except Exception as e:
            print(f"OpenAI analysis failed: {e}")
            return []
    
    def _parse_openai_response(self, response_text: str, original_text: str) -> List[Manipulation]:
        """Парсинг ответа от OpenAI"""
        try:
            # Извлечение JSON из ответа
            json_start = response_text.find('{')
            json_end = response_text.rfind('}') + 1
            
            if json_start == -1 or json_end == 0:
                print("JSON not found in OpenAI response")
                return []
                
            json_str = response_text[json_start:json_end]
            data = json.loads(json_str)
            
            # Создание объектов Manipulation
            manipulations = []
            for manip_data in data.get('manipulations', []):
                # Валидация и исправление позиций
                text = manip_data.get('text', '').strip()
                if not text:
                    continue
                    
                start = manip_data.get('start', 0)
                end = manip_data.get('end', 0)
                
                # Улучшенная валидация позиций
                if start < 0:
                    start = 0
                if end > len(original_text):
                    end = len(original_text)
                if start >= end:
                    # Ищем текст в оригинальном тексте
                    found_pos = original_text.find(text)
                    if found_pos != -1:
                        start = found_pos
                        end = found_pos + len(text)
                    else:
                        continue
                
                # Проверяем, что текст соответствует позициям
                actual_text = original_text[start:end]
                if text not in actual_text and actual_text not in text:
                    # Ищем текст в оригинальном тексте
                    found_pos = original_text.find(text)
                    if found_pos != -1:
                        start = found_pos
                        end = found_pos + len(text)
                    else:
                        # Если не нашли, пропускаем эту манипуляцию
                        continue
                
                # Дополнительная проверка: убеждаемся, что позиции не выходят за границы
                if start >= len(original_text) or end > len(original_text):
                    continue
                
                # Преобразование строкового типа в enum
                type_str = manip_data.get('type', 'language_manipulation')
                try:
                    manipulation_type = ManipulationType(type_str)
                except ValueError:
                    manipulation_type = ManipulationType.LANGUAGE
                
                manipulation = Manipulation(
                    id=str(uuid.uuid4()),
                    text=text,
                    start=start,
                    end=end,
                    score=float(manip_data.get('score', 0.5)),
                    type=manipulation_type,
                    explanation=manip_data.get('explanation', 'Манипулятивная техника'),
                    suggestions=manip_data.get('suggestions', []),
                    confidence=float(manip_data.get('score', 0.5))
                )
                manipulations.append(manipulation)
            
            return manipulations
            
        except Exception as e:
            print(f"OpenAI response parsing failed: {e}")
            print(f"Response text: {response_text[:200]}...")
            return []
    
    def _merge_manipulations(self, manipulations: List[Manipulation]) -> List[Manipulation]:
        """Объединение пересекающихся манипуляций"""
        if not manipulations:
            return []
        
        # Сортировка по позиции начала
        sorted_manipulations = sorted(manipulations, key=lambda x: x.start)
        
        merged = []
        current = sorted_manipulations[0]
        
        for next_manip in sorted_manipulations[1:]:
            # Проверка пересечения
            if (current.end >= next_manip.start and 
                current.start <= next_manip.end):
                # Объединение пересекающихся манипуляций
                merged_manip = Manipulation(
                    id=str(uuid.uuid4()),
                    text=current.text if len(current.text) > len(next_manip.text) else next_manip.text,
                    start=min(current.start, next_manip.start),
                    end=max(current.end, next_manip.end),
                    score=max(current.score, next_manip.score),
                    type=current.type if current.confidence > next_manip.confidence else next_manip.type,
                    explanation=current.explanation if current.confidence > next_manip.confidence else next_manip.explanation,
                    suggestions=current.suggestions if current.confidence > next_manip.confidence else next_manip.suggestions,
                    confidence=max(current.confidence, next_manip.confidence)
                )
                current = merged_manip
            else:
                merged.append(current)
                current = next_manip
        
        merged.append(current)
        return merged
    
    def _calculate_total_score(self, manipulations: List[Manipulation], text_length: int = 0) -> float:
        """
        Расчет общего счета манипулятивности с использованием улучшенного алгоритма
        
        Новый алгоритм учитывает:
        - Качество и серьезность манипуляций
        - Плотность манипуляций в тексте
        - Контекстные корректировки
        - Нормализацию по длине текста
        - Нелинейную шкалу оценки
        """
        if not manipulations:
            return 0.0
        
        # 1. БАЗОВЫЕ ВЕСА ДЛЯ ТИПОВ МАНИПУЛЯЦИЙ
        type_weights = {
            ManipulationType.EMOTIONAL: 1.3,    # Эмоциональные - самые критичные
            ManipulationType.LOGICAL: 1.1,      # Логические - очень важны
            ManipulationType.SOCIAL: 1.0,       # Социальные - стандартный вес
            ManipulationType.LANGUAGE: 0.8      # Языковые - менее критичны
        }
        
        # 2. КЛАССИФИКАЦИЯ МАНИПУЛЯЦИЙ ПО СЕРЬЕЗНОСТИ
        critical_manipulations = []    # Уверенность >= 0.7
        significant_manipulations = [] # Уверенность 0.4-0.7
        minor_manipulations = []       # Уверенность < 0.4
        
        for manipulation in manipulations:
            if manipulation.confidence >= 0.7:
                critical_manipulations.append(manipulation)
            elif manipulation.confidence >= 0.4:
                significant_manipulations.append(manipulation)
            else:
                minor_manipulations.append(manipulation)
        
        # 3. РАСЧЕТ КОМПОНЕНТОВ СЧЕТА
        
        # Компонент 1: Критические манипуляции (наибольший вес)
        critical_score = 0.0
        if critical_manipulations:
            critical_weighted_sum = 0.0
            critical_total_weight = 0.0
            
            for manipulation in critical_manipulations:
                type_weight = type_weights.get(manipulation.type, 1.0)
                # Критические манипуляции получают дополнительный множитель
                weight = manipulation.confidence * type_weight * 1.5
                critical_weighted_sum += manipulation.score * weight
                critical_total_weight += weight
            
            critical_score = critical_weighted_sum / critical_total_weight if critical_total_weight > 0 else 0.0
        
        # Компонент 2: Значительные манипуляции (средний вес)
        significant_score = 0.0
        if significant_manipulations:
            significant_weighted_sum = 0.0
            significant_total_weight = 0.0
            
            for manipulation in significant_manipulations:
                type_weight = type_weights.get(manipulation.type, 1.0)
                weight = manipulation.confidence * type_weight
                significant_weighted_sum += manipulation.score * weight
                significant_total_weight += weight
            
            significant_score = significant_weighted_sum / significant_total_weight if significant_total_weight > 0 else 0.0
        
        # Компонент 3: Мелкие манипуляции (наименьший вес)
        minor_score = 0.0
        if minor_manipulations:
            minor_weighted_sum = 0.0
            minor_total_weight = 0.0
            
            for manipulation in minor_manipulations:
                type_weight = type_weights.get(manipulation.type, 1.0)
                # Мелкие манипуляции получают сниженный вес
                weight = manipulation.confidence * type_weight * 0.5
                minor_weighted_sum += manipulation.score * weight
                minor_total_weight += weight
            
            minor_score = minor_weighted_sum / minor_total_weight if minor_total_weight > 0 else 0.0
        
        # 4. КОМБИНИРОВАНИЕ КОМПОНЕНТОВ С ВЕСАМИ
        base_score = (
            critical_score * 0.6 +      # 60% веса для критических
            significant_score * 0.3 +   # 30% веса для значительных
            minor_score * 0.1           # 10% веса для мелких
        )
        
        # 5. КОРРЕКТИРОВКА ПО ПЛОТНОСТИ МАНИПУЛЯЦИЙ
        if text_length > 0:
            # Плотность манипуляций (количество на 1000 символов)
            manipulation_density = len(manipulations) / (text_length / 1000)
            
            # Нелинейная корректировка плотности
            if manipulation_density > 10:  # Очень высокая плотность
                density_multiplier = 1.3
            elif manipulation_density > 5:  # Высокая плотность
                density_multiplier = 1.2
            elif manipulation_density > 2:  # Средняя плотность
                density_multiplier = 1.1
            elif manipulation_density > 1:  # Низкая плотность
                density_multiplier = 1.0
            else:  # Очень низкая плотность
                density_multiplier = 0.9
            
            base_score *= density_multiplier
        
        # 6. КОРРЕКТИРОВКА ПО РАЗНООБРАЗИЮ МАНИПУЛЯЦИЙ
        unique_types = len(set(m.type for m in manipulations))
        if unique_types >= 4:  # Все типы манипуляций
            diversity_multiplier = 1.2
        elif unique_types >= 3:  # Много типов
            diversity_multiplier = 1.1
        elif unique_types >= 2:  # Несколько типов
            diversity_multiplier = 1.05
        else:  # Один тип
            diversity_multiplier = 1.0
        
        base_score *= diversity_multiplier
        
        # 7. НЕЛИНЕЙНАЯ ШКАЛА ОЦЕНКИ
        # Используем степенную функцию для более справедливой оценки
        if base_score <= 0.1:
            final_score = base_score * 0.8  # Снижаем очень низкие оценки
        elif base_score <= 0.3:
            final_score = base_score * 1.0  # Нейтральная зона
        elif base_score <= 0.6:
            final_score = base_score * 1.1  # Увеличиваем средние оценки
        elif base_score <= 0.8:
            final_score = base_score * 1.2  # Сильно увеличиваем высокие оценки
        else:
            final_score = base_score * 1.3  # Максимальное увеличение для очень высоких
        
        # 8. ОГРАНИЧЕНИЕ ДИАПАЗОНА
        final_score = max(0.0, min(1.0, final_score))
        
        return final_score
    
    def _generate_general_suggestions(self, manipulations: List[Manipulation]) -> List[str]:
        """Генерация общих рекомендаций с учетом всех манипуляций"""
        if not manipulations:
            return ['Текст не содержит явных манипуляций. Продолжайте писать честно и открыто!']
        
        suggestions = []
        type_counts = {}
        confidence_levels = {'high': 0, 'medium': 0, 'low': 0}
        
        # Анализируем манипуляции
        for manipulation in manipulations:
            type_counts[manipulation.type] = type_counts.get(manipulation.type, 0) + 1
            
            # Классифицируем по уровню уверенности
            if manipulation.confidence >= 0.7:
                confidence_levels['high'] += 1
            elif manipulation.confidence >= 0.4:
                confidence_levels['medium'] += 1
            else:
                confidence_levels['low'] += 1
        
        # Рекомендации по типам манипуляций
        if type_counts.get(ManipulationType.EMOTIONAL, 0) > 0:
            suggestions.append('Старайтесь избегать эмоционального давления. Используйте факты вместо запугивания и эмоциональных триггеров.')
        
        if type_counts.get(ManipulationType.LOGICAL, 0) > 0:
            suggestions.append('Проверяйте логику утверждений. Избегайте обобщений, ложных причинно-следственных связей и упрощения сложных вопросов.')
        
        if type_counts.get(ManipulationType.SOCIAL, 0) > 0:
            suggestions.append('Не полагайтесь только на авторитеты или социальные нормы. Предоставляйте аргументы и факты.')
        
        if type_counts.get(ManipulationType.LANGUAGE, 0) > 0:
            suggestions.append('Используйте более мягкие формулировки. Избегайте абсолютных утверждений и оценочных суждений.')
        
        # Рекомендации по уровню уверенности
        if confidence_levels['high'] > 0:
            suggestions.append('В тексте обнаружены явные манипуляции. Рекомендуется переписать проблемные фразы.')
        
        if confidence_levels['medium'] > 0:
            suggestions.append('Обратите внимание на подозрительные фразы и техники. Рассмотрите альтернативные формулировки.')
        
        if confidence_levels['low'] > 0:
            suggestions.append('Даже слабые признаки манипуляции могут влиять на восприятие. Проверьте потенциально проблемные элементы.')
        
        # Общие рекомендации
        if len(manipulations) > 5:
            suggestions.append('Текст содержит много манипулятивных элементов. Рассмотрите возможность полного переписывания.')
        elif len(manipulations) > 2:
            suggestions.append('Несколько манипулятивных элементов могут снижать доверие к тексту. Внесите корректировки.')
        
        # Финальная рекомендация
        suggestions.append('Помните: честная коммуникация строится на уважении к собеседнику, фактах и открытости к диалогу.')
        
        return suggestions
    
    def _apply_user_rating_adjustments(self, manipulations: List[Manipulation], user_id: str) -> List[Manipulation]:
        """Применение корректировок на основе оценок пользователя"""
        if not self.rating_service:
            return manipulations
        
        # Получаем корректировки уверенности для пользователя
        confidence_adjustments = self.rating_service.get_confidence_adjustments(user_id)
        
        if not confidence_adjustments:
            return manipulations
        
        adjusted_manipulations = []
        
        for manipulation in manipulations:
            # Создаем копию манипуляции для корректировки
            adjusted_manipulation = Manipulation(
                id=manipulation.id,
                text=manipulation.text,
                start=manipulation.start,
                end=manipulation.end,
                score=manipulation.score,
                type=manipulation.type,
                explanation=manipulation.explanation,
                suggestions=manipulation.suggestions,
                confidence=manipulation.confidence
            )
            
            # Применяем корректировку для данного типа манипуляции
            type_key = manipulation.type.value
            if type_key in confidence_adjustments:
                adjustment = confidence_adjustments[type_key]
                
                # Корректируем уверенность
                adjusted_manipulation.confidence *= adjustment
                adjusted_manipulation.confidence = max(0.1, min(1.0, adjusted_manipulation.confidence))
                
                # Корректируем score
                adjusted_manipulation.score *= adjustment
                adjusted_manipulation.score = max(0.1, min(1.0, adjusted_manipulation.score))
                
                # Добавляем информацию о корректировке в объяснение
                if adjustment != 1.0:
                    adjustment_text = "повышена" if adjustment > 1.0 else "снижена"
                    adjusted_manipulation.explanation += f" (Уверенность {adjustment_text} на основе ваших предыдущих оценок)"
            
            adjusted_manipulations.append(adjusted_manipulation)
        
        return adjusted_manipulations
    
    def _fallback_analysis(self, text: str) -> AnalysisResponse:
        """Улучшенный fallback анализ при ошибках"""
        start_time = time.time()
        
        # Используем паттерн-анализ
        pattern_manipulations = self._find_pattern_manipulations(text)
        
        # Добавляем контекстный анализ
        context_manipulations = self._analyze_context(text, pattern_manipulations)
        
        # Объединяем результаты
        all_manipulations = []
        all_manipulations.extend(pattern_manipulations)
        all_manipulations.extend(context_manipulations)
        
        # Объединяем пересекающиеся манипуляции
        merged_manipulations = self._merge_manipulations(all_manipulations)
        
        # Сортируем по уверенности
        merged_manipulations.sort(key=lambda x: x.confidence, reverse=True)
        
        # Вычисляем общий счет
        total_score = self._calculate_total_score(merged_manipulations, len(text))
        
        # Генерируем общие рекомендации
        general_suggestions = self._generate_general_suggestions(merged_manipulations)
        
        # Добавляем информацию о fallback режиме
        if not general_suggestions:
            general_suggestions = ["Анализ выполнен в упрощенном режиме. Для более точных результатов проверьте подключение к ИИ сервису."]
        
        return AnalysisResponse(
            manipulations=merged_manipulations,
            total_score=total_score,
            suggestions=general_suggestions,
            processing_time=time.time() - start_time
        )
    
    def get_recommendations(self, manipulation_type: str) -> List[str]:
        """Получение рекомендаций для конкретного типа манипуляции"""
        try:
            return self._get_suggestions_for_type(ManipulationType(manipulation_type))
        except ValueError:
            return ['Используйте более честную коммуникацию'] 