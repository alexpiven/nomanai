from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import openai
import os
from app.models.analysis import Manipulation

router = APIRouter(prefix="/api/ai", tags=["AI"])

# Инициализация OpenAI клиента
openai_api_key = os.getenv("OPENAI_API_KEY")
if not openai_api_key:
    raise ValueError("OPENAI_API_KEY environment variable is required")

client = openai.OpenAI(api_key=openai_api_key)

# Конфигурация моделей
AI_MODELS = {
    "fast": "gpt-3.5-turbo",      # Быстрая модель для обычного анализа
    "accurate": "gpt-4",          # Точная модель для сложных случаев
    "ultra_fast": "gpt-3.5-turbo-16k"  # Очень быстрая для больших текстов
}

# Определяем модель по умолчанию
DEFAULT_MODEL = os.getenv("DEFAULT_AI_MODEL", "fast")

class ReplacementRequest(BaseModel):
    original_text: str
    manipulation: dict
    context: str
    model_preference: Optional[str] = "fast"  # fast, accurate, ultra_fast

class ReplacementResponse(BaseModel):
    replacement: str
    explanation: str
    confidence: float

class MultipleReplacementsRequest(BaseModel):
    original_text: str
    manipulation: dict
    context: str
    count: int = 3
    model_preference: Optional[str] = "fast"

class MultipleReplacementsResponse(BaseModel):
    replacements: List[ReplacementResponse]

class TextRewriteRequest(BaseModel):
    original_text: str
    manipulations: List[dict]
    preserve_context: bool = True
    model_preference: Optional[str] = "fast"

class TextRewriteResponse(BaseModel):
    rewritten_text: str
    changes: List[dict]
    summary: str

def _get_model_for_request(model_preference: str, text_length: int = 0) -> str:
    """Выбор оптимальной модели на основе предпочтений и длины текста"""
    
    # Если указана конкретная модель, используем её
    if model_preference in AI_MODELS:
        return AI_MODELS[model_preference]
    
    # Автоматический выбор на основе длины текста
    if text_length > 4000:
        return AI_MODELS["ultra_fast"]  # Для больших текстов
    elif text_length > 1000:
        return AI_MODELS["fast"]        # Для средних текстов
    else:
        return AI_MODELS["fast"]        # Для коротких текстов

def _get_temperature_for_model(model: str) -> float:
    """Получение оптимальной температуры для модели"""
    if "gpt-4" in model:
        return 0.3  # Более консервативно для GPT-4
    else:
        return 0.2  # Более стабильно для GPT-3.5

def _get_max_tokens_for_model(model: str, task_type: str) -> int:
    """Получение оптимального количества токенов для модели и задачи"""
    base_tokens = {
        "replace": 500,
        "replace_multiple": 1000,
        "rewrite": 2000
    }
    
    # Увеличиваем лимиты для более мощных моделей
    if "gpt-4" in model:
        multiplier = 1.5
    elif "16k" in model:
        multiplier = 1.2
    else:
        multiplier = 1.0
    
    return int(base_tokens.get(task_type, 500) * multiplier)

@router.post("/replace", response_model=ReplacementResponse)
async def get_replacement_suggestion(request: ReplacementRequest):
    """Получить предложение замены для конкретной манипуляции"""
    try:
        # Выбираем оптимальную модель
        model = _get_model_for_request(request.model_preference, len(request.original_text))
        temperature = _get_temperature_for_model(model)
        max_tokens = _get_max_tokens_for_model(model, "replace")
        
        system_prompt = """
Ты - эксперт по улучшению текстов и устранению манипулятивных элементов. Твоя задача - предложить альтернативную формулировку, которая сохраняет смысл, но устраняет манипулятивное воздействие.

ПРИНЦИПЫ РАБОТЫ:
1. Сохраняй основной смысл и контекст
2. Убирай манипулятивные элементы
3. Используй более нейтральные формулировки
4. Избегай эмоционального давления
5. Предоставляй факты вместо мнений
6. Используй более мягкие формулировки
7. Сохраняй читаемость и естественность

ТИПЫ ЗАМЕН:
- Эмоциональное давление (запугивание, чувство вины) → нейтральные формулировки
- Логические ловушки (ложные выводы, обобщения) → корректные утверждения
- Искажение фактов (выборочная информация) → объективные данные
- Психологические уловки (давление, ложная срочность) → спокойные предложения
"""

        user_prompt = f"""
ТЕКСТ ДЛЯ ЗАМЕНЫ: "{request.manipulation['text']}"

КОНТЕКСТ: "{request.context}"

ТИП МАНИПУЛЯЦИИ: {request.manipulation['type']}
ОБЪЯСНЕНИЕ: {request.manipulation['explanation']}

Предложи альтернативную формулировку, которая:
1. Сохраняет основной смысл
2. Устраняет манипулятивное воздействие
3. Звучит естественно в контексте
4. Соответствует типу манипуляции

Возвращай результат в формате JSON:
{{
    "replacement": "альтернативная формулировка",
    "explanation": "объяснение почему эта замена лучше",
    "confidence": 0.85
}}
"""

        response = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=temperature,
            max_tokens=max_tokens
        )

        # Парсим ответ
        content = response.choices[0].message.content
        import json
        import re
        
        # Извлекаем JSON из ответа
        json_match = re.search(r'\{.*\}', content, re.DOTALL)
        if json_match:
            data = json.loads(json_match.group())
            return ReplacementResponse(
                replacement=data.get('replacement', request.manipulation['text']),
                explanation=data.get('explanation', 'Предложение замены'),
                confidence=data.get('confidence', 0.7)
            )
        else:
            # Fallback если JSON не найден
            return ReplacementResponse(
                replacement=request.manipulation['text'],
                explanation="Не удалось сгенерировать замену",
                confidence=0.5
            )

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка генерации замены: {str(e)}")

@router.post("/replace-multiple", response_model=MultipleReplacementsResponse)
async def get_multiple_replacements(request: MultipleReplacementsRequest):
    """Получить несколько вариантов замен для манипуляции"""
    try:
        # Выбираем оптимальную модель
        model = _get_model_for_request(request.model_preference, len(request.original_text))
        temperature = _get_temperature_for_model(model)
        max_tokens = _get_max_tokens_for_model(model, "replace_multiple")
        
        system_prompt = """
Ты - эксперт по анализу и устранению манипулятивных элементов в текстах. Твоя задача - предложить интеллектуальные замены, которые не просто меняют слова, а эффективно устраняют манипуляцию, сохраняя при этом логику и контекст.

КРИТИЧЕСКИЕ ПРИНЦИПЫ:
1. ПРИОРИТЕТ: Устранение манипуляции - главная цель, а не просто замена слов
2. КОНТЕКСТ: Учитывай полный контекст текста и роль манипуляции в нём
3. ЛОГИКА: Сохраняй логическую связность и последовательность аргументации
4. ЕСТЕСТВЕННОСТЬ: Замена должна звучать естественно и не нарушать стиль текста
5. ЭФФЕКТИВНОСТЬ: Каждый вариант должен решать конкретную проблему манипуляции

СТРАТЕГИИ УСТРАНЕНИЯ МАНИПУЛЯЦИЙ:
- ЭМОЦИОНАЛЬНЫЕ МАНИПУЛЯЦИИ: Заменяй на фактические утверждения
- ЛОГИЧЕСКИЕ ОШИБКИ: Исправляй логические несоответствия
- СОЦИАЛЬНЫЕ МАНИПУЛЯЦИИ: Убирай давление и манипуляции через социальные нормы
- АВТОРИТЕТНЫЕ МАНИПУЛЯЦИИ: Заменяй на обоснованные аргументы
- ВРЕМЕННЫЕ МАНИПУЛЯЦИИ: Убирай искусственную срочность
- СТАТИСТИЧЕСКИЕ МАНИПУЛЯЦИИ: Исправляй некорректное использование данных

ПОДХОДЫ К ЗАМЕНЕ:
1. ПРЯМОЕ ИСПРАВЛЕНИЕ: Устранение манипуляции с сохранением сути
2. ПЕРЕФОРМУЛИРОВКА: Изменение формулировки для устранения манипулятивного эффекта
3. ДОПОЛНЕНИЕ КОНТЕКСТА: Добавление недостающей информации
4. НЕЙТРАЛИЗАЦИЯ: Смягчение манипулятивного воздействия
5. АЛЬТЕРНАТИВНАЯ АРГУМЕНТАЦИЯ: Предложение другого способа выражения мысли
"""

        user_prompt = f"""
АНАЛИЗ МАНИПУЛЯЦИИ:

МАНИПУЛЯТИВНЫЙ ЭЛЕМЕНТ: "{request.manipulation['text']}"
ТИП МАНИПУЛЯЦИИ: {request.manipulation['type']}
ПРОБЛЕМА: {request.manipulation['explanation']}

ПОЛНЫЙ КОНТЕКСТ ТЕКСТА:
"{request.context}"

ЗАДАЧА:
Проанализируй, как эта манипуляция влияет на общий смысл и убедительность текста. Предложи {request.count} различных вариантов замен, каждый из которых должен:

1. ЭФФЕКТИВНО УСТРАНЯТЬ конкретную манипуляцию
2. СОХРАНЯТЬ логику и связность аргументации
3. УЛУЧШАТЬ общее качество текста
4. ЗВУЧАТЬ естественно в контексте

Для каждого варианта укажи:
- КАК именно устраняется манипуляция
- ПОЧЕМУ этот вариант лучше исходного
- КАК он влияет на общую убедительность

Возвращай результат в формате JSON:
{{
    "replacements": [
        {{
            "replacement": "конкретная замена",
            "explanation": "подробное объяснение: как устраняется манипуляция, почему это лучше, влияние на текст",
            "confidence": 0.85
        }}
    ]
}}

ВАЖНО: Каждый вариант должен решать конкретную проблему манипуляции, а не просто предлагать синонимы.
"""

        response = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=temperature,
            max_tokens=max_tokens
        )

        # Парсим ответ
        content = response.choices[0].message.content
        import json
        import re
        
        json_match = re.search(r'\{.*\}', content, re.DOTALL)
        if json_match:
            data = json.loads(json_match.group())
            replacements = []
            for item in data.get('replacements', []):
                replacements.append(ReplacementResponse(
                    replacement=item.get('replacement', request.manipulation['text']),
                    explanation=item.get('explanation', 'Вариант замены'),
                    confidence=item.get('confidence', 0.7)
                ))
            return MultipleReplacementsResponse(replacements=replacements)
        else:
            # Fallback
            fallback = ReplacementResponse(
                replacement=request.manipulation['text'],
                explanation="Базовый вариант замены",
                confidence=0.6
            )
            return MultipleReplacementsResponse(replacements=[fallback])

    except Exception as e:
        # Fallback при ошибках OpenAI
        print(f"OpenAI error in replace-multiple: {e}")
        
        # Создаем интеллектуальные fallback варианты замен
        fallback_replacements = []
        original_text = request.manipulation['text']
        manipulation_type = request.manipulation.get('type', 'unknown')
        
        # Анализируем тип манипуляции для создания более точных замен
        if 'emotional' in manipulation_type.lower() or 'pressure' in manipulation_type.lower():
            # Эмоциональное давление
            if "не хотите" in original_text.lower():
                fallback_replacements.append(ReplacementResponse(
                    replacement="Примите решение самостоятельно",
                    explanation="Устраняется эмоциональное давление, предложение стимулирует к самостоятельному принятию решения, что способствует укреплению личной ответственности.",
                    confidence=0.9
                ))
                fallback_replacements.append(ReplacementResponse(
                    replacement="Рассмотрите возможность",
                    explanation="Замена убирает давление и превращает его в нейтральное предложение для рассмотрения.",
                    confidence=0.85
                ))
            elif "должны" in original_text.lower():
                fallback_replacements.append(ReplacementResponse(
                    replacement="рекомендуется",
                    explanation="Смягчает категоричность, превращая приказ в рекомендацию.",
                    confidence=0.8
                ))
                fallback_replacements.append(ReplacementResponse(
                    replacement="стоит рассмотреть",
                    explanation="Убирает принуждение, предлагая рассмотрение как вариант.",
                    confidence=0.85
                ))
            else:
                fallback_replacements.append(ReplacementResponse(
                    replacement="нейтральная формулировка",
                    explanation="Убирает эмоциональную окраску, делая утверждение более объективным",
                    confidence=0.7
                ))
        elif 'logical' in manipulation_type.lower():
            # Логические ловушки
            fallback_replacements.append(ReplacementResponse(
                replacement="логически корректное утверждение",
                explanation="Исправляет логическую ошибку, делая аргументацию более последовательной",
                confidence=0.9
            ))
            fallback_replacements.append(ReplacementResponse(
                replacement="уточненная формулировка",
                explanation="Добавляет недостающие логические связи и уточнения",
                confidence=0.8
            ))
        elif 'social' in manipulation_type.lower():
            # Искажение фактов
            fallback_replacements.append(ReplacementResponse(
                replacement="индивидуальное решение",
                explanation="Убирает социальное давление, фокусируясь на личном выборе",
                confidence=0.8
            ))
            fallback_replacements.append(ReplacementResponse(
                replacement="объективная оценка",
                explanation="Заменяет групповое давление на индивидуальную оценку ситуации",
                confidence=0.7
            ))
        else:
            # Общие варианты для неизвестных типов
            if "все" in original_text.lower() and ("знают" in original_text.lower() or "говорят" in original_text.lower()):
                fallback_replacements.append(ReplacementResponse(
                    replacement="многие считают",
                    explanation="Убирает абсолютизацию мнения, делая утверждение более объективным",
                    confidence=0.8
                ))
                fallback_replacements.append(ReplacementResponse(
                    replacement="некоторые эксперты утверждают",
                    explanation="Делает утверждение более точным и менее категоричным",
                    confidence=0.85
                ))
            elif "единственный" in original_text.lower():
                fallback_replacements.append(ReplacementResponse(
                    replacement="один из возможных",
                    explanation="Убирает ложную дилемму, показывая что существуют альтернативы",
                    confidence=0.9
                ))
                fallback_replacements.append(ReplacementResponse(
                    replacement="эффективный",
                    explanation="Сохраняет позитивную оценку без абсолютизации",
                    confidence=0.8
                ))
            elif "очевидно" in original_text.lower():
                fallback_replacements.append(ReplacementResponse(
                    replacement="возможно",
                    explanation="Убирает категоричность, допуская альтернативные точки зрения",
                    confidence=0.8
                ))
                fallback_replacements.append(ReplacementResponse(
                    replacement="согласно исследованиям",
                    explanation="Заменяет субъективное мнение ссылкой на факты",
                    confidence=0.85
                ))
            else:
                fallback_replacements.append(ReplacementResponse(
                    replacement="более нейтральная формулировка",
                    explanation="Убирает манипулятивные элементы, делая утверждение более объективным",
                    confidence=0.7
                ))
                fallback_replacements.append(ReplacementResponse(
                    replacement="фактическое утверждение",
                    explanation="Основано на конкретных фактах, а не на манипулятивных приемах",
                    confidence=0.75
                ))
        
        return MultipleReplacementsResponse(replacements=fallback_replacements)

@router.post("/rewrite", response_model=TextRewriteResponse)
async def rewrite_text(request: TextRewriteRequest):
    """Полностью переписать текст, убрав все манипуляции"""
    try:
        # Выбираем оптимальную модель
        model = _get_model_for_request(request.model_preference, len(request.original_text))
        temperature = _get_temperature_for_model(model)
        max_tokens = _get_max_tokens_for_model(model, "rewrite")
        
        system_prompt = """
Ты - эксперт по анализу и устранению манипулятивных элементов в текстах. Твоя задача - интеллектуально переписать текст, эффективно устранив все манипуляции, сохранив при этом логику, структуру и убедительность аргументации.

КРИТИЧЕСКИЕ ПРИНЦИПЫ:
1. ПРИОРИТЕТ: Устранение манипуляций - главная цель, а не просто изменение слов
2. ЛОГИКА: Сохраняй логическую связность и последовательность аргументации
3. КОНТЕКСТ: Учитывай взаимосвязь между манипуляциями в тексте
4. ЕСТЕСТВЕННОСТЬ: Переписанный текст должен звучать естественно
5. УБЕДИТЕЛЬНОСТЬ: Улучшай общую убедительность текста через устранение манипуляций

СТРАТЕГИИ УСТРАНЕНИЯ:
- ЭМОЦИОНАЛЬНОЕ ДАВЛЕНИЕ: Заменяй запугивание, чувство вины и создание неуверенности на фактические утверждения
- ЛОГИЧЕСКИЕ ЛОВУШКИ: Исправляй ложные выводы и обобщения без доказательств
- ИСКАЖЕНИЕ ФАКТОВ: Убирай выборочное представление информации, заменяй на объективные данные
- ПСИХОЛОГИЧЕСКИЕ УЛОВКИ: Убирай давление и создание ложной срочности

ПОДХОД К ПЕРЕПИСЫВАНИЮ:
1. АНАЛИЗ: Понять, как каждая манипуляция влияет на общий смысл
2. СТРАТЕГИЯ: Выбрать оптимальный способ устранения каждой манипуляции
3. ИНТЕГРАЦИЯ: Обеспечить связность между исправлениями
4. ПРОВЕРКА: Убедиться, что текст стал более убедительным и объективным
"""

        manipulations_text = "\n".join([
            f"- {m['text']} ({m['type']}): {m['explanation']}"
            for m in request.manipulations
        ])

        user_prompt = f"""
ИСХОДНЫЙ ТЕКСТ:
{request.original_text}

НАЙДЕННЫЕ МАНИПУЛЯЦИИ:
{manipulations_text}

Перепиши текст, устранив все манипуляции. Сохрани основной смысл и структуру.

ВАЖНО: Возвращай только чистый текст без HTML-разметки, тегов или специальных символов.

Возвращай результат в формате JSON:
{{
    "rewritten_text": "переписанный текст (только чистый текст без HTML)",
    "changes": [
        {{
            "original": "исходная фраза",
            "replacement": "новая фраза",
            "manipulation_type": "тип манипуляции"
        }}
    ],
    "summary": "краткое описание изменений"
}}
"""

        response = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=temperature,
            max_tokens=max_tokens
        )

        # Парсим ответ
        content = response.choices[0].message.content
        import json
        import re
        
        json_match = re.search(r'\{.*\}', content, re.DOTALL)
        if json_match:
            data = json.loads(json_match.group())
            return TextRewriteResponse(
                rewritten_text=data.get('rewritten_text', request.original_text),
                changes=data.get('changes', []),
                summary=data.get('summary', 'Текст переработан')
            )
        else:
            # Fallback
            return TextRewriteResponse(
                rewritten_text=request.original_text,
                changes=[],
                summary="Не удалось переработать текст"
            )

    except Exception as e:
        print(f"OpenAI error in rewrite: {str(e)}")
        # Fallback: возвращаем базовую очистку текста
        try:
            # Убираем самые очевидные проблемы вручную
            fallback_text = request.original_text
            
            # Простые замены для улучшения текста
            replacements = [
                ("Вы же не хотите", "Стоит рассмотреть возможность того, что"),
                ("все равно", "тем не менее"),
                ("обязательно", "желательно"),
                ("должны", "могли бы"),
                ("необходимо", "рекомендуется"),
                ("нужно", "стоит"),
                ("только так", "один из способов"),
                ("единственный выход", "один из возможных выходов"),
                ("единственный", "один из возможных"),
                ("всегда", "часто"),
                ("никогда", "редко"),
                ("все знают", "многие считают"),
                ("очевидно", "возможно"),
                ("факт", "утверждение"),
                ("доказано", "предполагается"),
                ("все эксперты", "некоторые эксперты"),
                ("уже поздно", "важно не упустить момент"),
                ("катастрофа", "серьезная проблема"),
                ("критическая ситуация", "сложная ситуация"),
                ("немедленно", "в ближайшее время"),
                ("срочно", "оперативно")
            ]
            
            for old, new in replacements:
                fallback_text = fallback_text.replace(old, new)
            
            changes = []
            for old, new in replacements:
                if old in request.original_text:
                    changes.append({
                        "original": old,
                        "replacement": new,
                        "manipulation_type": "текстовая замена"
                    })
            
            return TextRewriteResponse(
                rewritten_text=fallback_text,
                changes=changes,
                summary=f"Применены базовые улучшения текста ({len(changes)} замен). OpenAI недоступен."
            )
        except Exception as fallback_error:
            print(f"Fallback error in rewrite: {str(fallback_error)}")
            raise HTTPException(status_code=500, detail=f"Ошибка переработки текста: {str(e)}")

@router.get("/models")
async def get_available_models():
    """Получить список доступных моделей"""
    return {
        "models": AI_MODELS,
        "default": DEFAULT_MODEL,
        "recommendations": {
            "fast": "Для быстрого анализа и замен",
            "accurate": "Для сложных случаев и высокой точности",
            "ultra_fast": "Для больших текстов и быстрой обработки"
        }
    }

@router.get("/health")
async def health_check():
    """Проверка состояния ИИ сервиса"""
    try:
        # Простая проверка доступности OpenAI с быстрой моделью
        response = client.chat.completions.create(
            model=AI_MODELS["fast"],
            messages=[{"role": "user", "content": "test"}],
            max_tokens=5
        )
        return {
            "status": "healthy", 
            "ai_available": True,
            "default_model": DEFAULT_MODEL,
            "available_models": list(AI_MODELS.keys())
        }
    except Exception as e:
        return {"status": "unhealthy", "ai_available": False, "error": str(e)} 