# 🚀 Быстрый запуск Noman

## Минимальная настройка

### 1. Клонирование и настройка
```bash
git clone <repository-url>
cd noman
```

### 2. Backend (Python)
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Linux/Mac
pip install -r requirements.txt
cp config.example.env .env
# Добавьте ваш OPENAI_API_KEY в .env файл
```

### 3. Frontend (Node.js)
```bash
cd frontend
npm install
```

### 4. Запуск
```bash
# Терминал 1: Backend
cd backend
python main.py

# Терминал 2: Frontend  
cd frontend
npm start
```

### 5. Открыть в браузере
- http://localhost:3000

## Требования
- Python 3.8+
- Node.js 16+
- OpenAI API ключ

## Проблемы?
- Проверьте, что порты 3000 и 8000 свободны
- Убедитесь, что OpenAI API ключ корректный
- См. полную документацию в README.md 