# The back end and the models
FROM python:3.12
WORKDIR /app
ENV HOME=/home/curavista PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
# A normal user, not the boss of the container. The number is the same as in the Airflow image, so both can use the saved models
RUN useradd -u 50000 -g 0 -d $HOME curavista && mkdir -p $HOME/careplan_mlflow $HOME/.cache && chown -R 50000:0 $HOME /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=50000:0 . .
USER curavista
CMD ["uvicorn", "api:app", "--app-dir", "step5_back_end", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
