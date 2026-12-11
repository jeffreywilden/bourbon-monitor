FROM python:3.11-slim
WORKDIR /app
COPY costco/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY costco/ .
CMD ["python", "bot.py"]
