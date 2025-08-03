import json
import uuid
import time
import openai
from typing import List, Optional

from app.models.analysis import (
    Manipulation, 
    ManipulationType, 
    AnalysisResponse,
    AnalysisRequest
)
from app.services.rating_service import RatingService


class AIManipulationDetector:
    """Сервис для детекции манипуляций в тексте ТОЛЬКО с использованием ИИ"""
    
    def __init__(self, openai_api_key: str, rating_service: Optional[RatingService] = None):
        """Инициализация детектора"""
        self.client = openai.OpenAI(api_key=openai_api_key)
        self.system_prompt = self._get_system_prompt()
        self.rating_service = rating_service
        
        # Конфигурация моделей OpenAI
        self.ai_models = {
            "fast": "gpt-3.5-turbo",      # Быстрая модель
            "accurate": "gpt-4",          # Точная модель  
            "ultra_fast": "gpt-3.5-turbo-16k"  # Ультра-быстрая модель
        }
    
    def _get_system_prompt(self) -> str:
        """Получение системного промпта для OpenAI"""
        return """Ты - ведущий эксперт по лингвистическому анализу и выявлению манипулятивных техник. Твоя задача - провести глубокий контекстуальный анализ текста с учетом жанра, стиля, культурного контекста и авторского намерения.

🎯 МЕТОДОЛОГИЯ АНАЛИЗА:

1. **КОНТЕКСТУАЛЬНЫЙ АНАЛИЗ** - Обязательно:
   - Определи ЖАНР текста (публицистика, реклама, научный, художественный, политический, новости, блог, социальные сети)
   - Выяви ТОНАЛЬНОСТЬ (серьезная, ироничная, саркастическая, юмористическая, нейтральная)
   - Пойми ЦЕЛЬ автора (информировать, убеждать, развлекать, критиковать, продавать)
   - Учти АУДИТОРИЮ (профессиональная, массовая, специфическая группа)

2. **ОБНАРУЖЕНИЕ ИРОНИИ И САРКАЗМА**:
   - Ирония: противоречие между прямым смыслом и подразумеваемым
   - Сарказм: едкая насмешка, часто с противоположным смыслом
   - Маркеры: чрезмерные восхваления, очевидные преувеличения, контрастные сопоставления
   - При обнаружении иронии/сарказма - РАДИКАЛЬНО снижай оценки (до 0.1-0.2)

3. **КУЛЬТУРНЫЙ И СОЦИАЛЬНЫЙ КОНТЕКСТ**:
   - Различай культурные нормы выражения от манипуляций
   - Учитывай разговорные обороты и устойчивые выражения
   - Понимай разницу между эмоциональностью и манипуляцией

🔍 ТИПЫ МАНИПУЛЯЦИЙ:

1. **emotional_manipulation** (Эмоциональное давление):
   - Намеренное вызывание страха, вины, стыда для принуждения к действию
   - Эмоциональный шантаж и угрозы потерь
   - НЕ путай с естественным выражением эмоций или заботы

2. **logical_manipulation** (Логические ловушки):
   - Преднамеренные логические ошибки для введения в заблуждение
   - Ложные дилеммы, подмена понятий, некорректные обобщения
   - НЕ путай с упрощением для понимания

3. **social_manipulation** (Искажение фактов):
   - Селективная подача информации для создания ложного впечатления
   - Манипуляция статистикой, цитатами, авторитетами
   - НЕ путай с ограниченным объемом статьи

4. **language_manipulation** (Психологические уловки):
   - Создание ложной срочности и давления через язык
   - Навязывание через модальность и категоричность
   - НЕ путай с выразительностью речи

📊 УМНАЯ ОЦЕНКА УВЕРЕННОСТИ:

Базовые уровни:
- 0.9-1.0: Злонамеренная, очевидная манипуляция
- 0.7-0.9: Сильная манипулятивная техника
- 0.5-0.7: Умеренная манипуляция
- 0.3-0.5: Слабая манипулятивная тенденция
- 0.1-0.3: Потенциально проблематично, но может быть нормой для жанра

Корректировки по жанру и контексту:
- **Художественная литература**: -80% (0.8 → 0.16)
- **Ирония/сарказм**: -90% (0.8 → 0.08)  
- **Поэзия**: -85% (0.8 → 0.12)
- **Разговорная речь**: -60% (0.8 → 0.32)
- **Реклама** (ожидаемые приемы): -40% (0.8 → 0.48)
- **Политические тексты** (норма жанра): -30% (0.8 → 0.56)
- **Новости/публицистика** (прямые манипуляции): +20% (0.8 → 0.96)

🚨 ОСОБЫЕ СЛУЧАИ:
- **Цитаты в кавычках**: анализируй в контексте цитирования
- **Риторические вопросы**: часто НЕ манипуляция, а стилистический прием
- **Эмоциональные восклицания**: различай искренность от манипуляции
- **Гиперболы**: в художественной речи - норма, в фактических текстах - манипуляция

Отвечай ТОЛЬКО в формате JSON:
{
    "text_analysis": {
        "genre": "определенный жанр",
        "tone": "тональность",
        "purpose": "цель автора",
        "contains_irony": true/false
    },
    "manipulations": [
        {
            "text": "найденный текст",
            "start": позиция_начала,
            "end": позиция_конца,
            "type": "тип_манипуляции",
            "score": 0.85,
            "base_score": 0.95,
            "context_adjustment": "снижено на 10% из-за иронического тона",
            "explanation": "подробное объяснение с анализом контекста",
            "suggestions": ["рекомендация1", "рекомендация2", "рекомендация3"]
        }
    ]
}"""
    
    def _get_optimal_model(self, preference: str, text_length: int) -> str:
        """Выбор оптимальной модели на основе предпочтений и длины текста"""
        if preference in self.ai_models:
            return self.ai_models[preference]
        
        # Fallback - по длине текста
        if text_length > 3000:
            return self.ai_models["ultra_fast"]
        elif text_length > 1000:
            return self.ai_models["fast"]
        else:
            return self.ai_models["accurate"]
    
    def _get_temperature_for_model(self, model: str) -> float:
        """Получение температуры для модели"""
        if "gpt-4" in model:
            return 0.3
        else:
            return 0.4
    
    def _get_max_tokens_for_analysis(self, model: str, text_length: int) -> int:
        """Получение максимального количества токенов для анализа"""
        base_tokens = min(1000 + text_length // 10, 2000)
        
        if "gpt-4" in model:
            return int(base_tokens * 1.5)
        elif "16k" in model:
            return int(base_tokens * 1.2)
        else:
            return base_tokens

    async def analyze(self, request: AnalysisRequest) -> AnalysisResponse:
        """Основной метод анализа - ТОЛЬКО через OpenAI"""
        start_time = time.time()
        
        try:
            # Анализ с помощью OpenAI
            manipulations = await self._analyze_with_openai(
                request.text, 
                request.model_preference
            )
            
            if not manipulations:
                # Если OpenAI не доступен - возвращаем ошибку
                raise Exception("OpenAI анализ недоступен")
            
            # Вычисляем общий счет
            total_score = self._calculate_total_score(manipulations, len(request.text))
            
            # Генерируем общие рекомендации через ИИ
            general_suggestions = await self._generate_ai_suggestions(request.text, manipulations)
            
            return AnalysisResponse(
                manipulations=manipulations,
                total_score=total_score,
                analysis_time=time.time() - start_time,
                model_used=self._get_optimal_model(request.model_preference, len(request.text)),
                general_suggestions=general_suggestions
            )
            
        except Exception as e:
            print(f"Analysis failed: {e}")
            # Возвращаем ошибку вместо fallback
            raise Exception(f"Анализ недоступен: {str(e)}")

    async def _analyze_with_openai(self, text: str, model_preference: str = "fast") -> List[Manipulation]:
        """Анализ с помощью OpenAI API"""
        # Выбираем оптимальную модель
        model = self._get_optimal_model(model_preference, len(text))
        temperature = self._get_temperature_for_model(model)
        max_tokens = self._get_max_tokens_for_analysis(model, len(text))
        
        user_prompt = f"""Проведи глубокий лингвистический анализ текста с выявлением манипулятивных техник.

📄 ТЕКСТ ДЛЯ АНАЛИЗА:
"{text}"

🎯 ОБЯЗАТЕЛЬНЫЕ ЭТАПЫ АНАЛИЗА:

1. **Первичный анализ**: Определи жанр, тональность, цель автора, наличие иронии/сарказма
2. **Контекстуальная оценка**: Учти культурные нормы, разговорные обороты, стилистические особенности
3. **Выявление манипуляций**: Найди техники, которые направлены на принуждение, а не на информирование
4. **Умная градация**: Оцени с учетом контекста и жанра

🔍 ОСОБОЕ ВНИМАНИЕ:
- **Ирония/сарказм**: если обнаружена - радикально снижай оценки всех манипуляций
- **Художественный текст**: большинство приемов - норма, а не манипуляция
- **Риторические вопросы**: чаще стилистический прием, чем манипуляция
- **Эмоциональность vs манипуляция**: различай искреннее выражение от принуждения

Возвращай результат в ТОЧНОМ JSON формате:
{{
  "text_analysis": {{
    "genre": "жанр (публицистика/реклама/художественный/научный/политический/новости/блог/социальные сети)",
    "tone": "тональность (серьезная/ироничная/саркастическая/юмористическая/нейтральная)",
    "purpose": "цель автора (информировать/убеждать/развлекать/критиковать/продавать/выражать мнение)",
    "contains_irony": true или false
  }},
  "manipulations": [
    {{
      "text": "найденный текст",
      "start": позиция_начала,
      "end": позиция_конца,
      "type": "тип_манипуляции",
      "score": 0.85,
      "base_score": 0.95,
      "context_adjustment": "описание корректировки",
      "explanation": "подробное объяснение с анализом контекста и жанра",
      "suggestions": ["конкретная рекомендация1", "конкретная рекомендация2"]
    }}
  ]
}}

КРИТИЧЕСКИ ВАЖНО: 
- Позиции start и end должны ТОЧНО соответствовать позициям в исходном тексте!
- Если текст ироничный/саркастический - оценки должны быть ≤0.2
- В художественных текстах большинство оценок ≤0.3"""
        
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

    def _parse_openai_response(self, response_text: str, original_text: str) -> List[Manipulation]:
        """Парсинг ответа от OpenAI с анализом контекста"""
        try:
            # Извлечение JSON из ответа
            json_start = response_text.find('{')
            json_end = response_text.rfind('}') + 1
            
            if json_start == -1 or json_end == 0:
                print("JSON not found in OpenAI response")
                return []
                
            json_str = response_text[json_start:json_end]
            data = json.loads(json_str)
            
            # Извлекаем анализ текста
            text_analysis = data.get('text_analysis', {})
            contains_irony = text_analysis.get('contains_irony', False)
            genre = text_analysis.get('genre', 'неопределенный')
            tone = text_analysis.get('tone', 'нейтральная')
            
            print(f"Text analysis: genre={genre}, tone={tone}, irony={contains_irony}")
            
            # Создание объектов Manipulation с учетом контекста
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
                
                # Улучшенное объяснение с учетом контекста
                base_explanation = manip_data.get('explanation', 'Манипулятивная техника')
                context_adjustment = manip_data.get('context_adjustment', '')
                base_score = manip_data.get('base_score')
                final_score = float(manip_data.get('score', 0.5))
                
                # Формируем расширенное объяснение
                explanation_parts = [base_explanation]
                if context_adjustment:
                    explanation_parts.append(f"Корректировка: {context_adjustment}")
                if base_score and base_score != final_score:
                    explanation_parts.append(f"Базовая оценка: {base_score:.2f} → итоговая: {final_score:.2f}")
                if contains_irony:
                    explanation_parts.append("⚠️ Обнаружена ирония - оценка значительно снижена")
                
                enhanced_explanation = ". ".join(explanation_parts)
                
                manipulation = Manipulation(
                    id=str(uuid.uuid4()),
                    text=text,
                    start=start,
                    end=end,
                    score=final_score,
                    type=manipulation_type,
                    explanation=enhanced_explanation,
                    suggestions=manip_data.get('suggestions', []),
                    confidence=final_score
                )
                manipulations.append(manipulation)
            
            return manipulations
            
        except Exception as e:
            print(f"OpenAI response parsing failed: {e}")
            print(f"Response text: {response_text[:200]}...")
            return []

    def _calculate_total_score(self, manipulations: List[Manipulation], text_length: int) -> float:
        """Вычисление общего счета манипулятивности"""
        if not manipulations:
            return 0.0
        
        # Взвешенная сумма с учетом длины и количества манипуляций
        total_weight = sum(m.confidence for m in manipulations)
        manipulation_density = len(manipulations) / max(text_length, 1) * 1000  # на 1000 символов
        
        # Базовый счет
        base_score = total_weight / len(manipulations) if manipulations else 0
        
        # Корректировка на плотность
        density_factor = min(manipulation_density * 0.1, 0.3)  # максимум +30%
        
        total_score = min(base_score + density_factor, 1.0)
        
        return round(total_score, 2)

    async def _generate_ai_suggestions(self, text: str, manipulations: List[Manipulation]) -> List[str]:
        """Генерация общих рекомендаций через ИИ"""
        if not manipulations:
            return ["Текст не содержит значительных манипулятивных элементов."]
        
        try:
            manipulations_summary = "\n".join([
                f"- {m.type.value}: {m.text} (уверенность: {m.confidence:.2f})"
                for m in manipulations[:5]  # Берем только первые 5
            ])
            
            prompt = f"""На основе анализа текста дай общие рекомендации по улучшению:

НАЙДЕННЫЕ МАНИПУЛЯЦИИ:
{manipulations_summary}

Предложи 3-5 ОБЩИХ рекомендаций для улучшения текста:
1. Убрать/заменить конкретные проблемные элементы
2. Улучшить стиль и тональность
3. Повысить объективность
4. Сделать более убедительным без принуждения

Отвечай в формате JSON:
{{"suggestions": ["рекомендация1", "рекомендация2", "рекомендация3"]}}"""

            response = self.client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[{"role": "user", "content": prompt}],
                temperature=0.7,
                max_tokens=500
            )
            
            content = response.choices[0].message.content
            json_start = content.find('{')
            json_end = content.rfind('}') + 1
            
            if json_start != -1 and json_end > json_start:
                data = json.loads(content[json_start:json_end])
                return data.get('suggestions', [])
                
        except Exception as e:
            print(f"AI suggestions generation failed: {e}")
        
        # Простые базовые рекомендации если ИИ недоступен
        return [
            "Рассмотрите использование более нейтральных формулировок",
            "Избегайте категоричных утверждений без обоснований", 
            "Предоставляйте факты вместо эмоциональных призывов"
        ]