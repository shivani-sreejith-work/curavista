# Airflow, plus our project in its own Python folder so their libraries can't clash
FROM apache/airflow:slim-3.4.1-python3.12
USER root
# LightGBM needs this small helper, and this image doesn't have it
COPY --from=python:3.12 /usr/lib/*-linux-gnu/libgomp.so.1 /usr/local/lib/
RUN ldconfig && mkdir -p /app /project_python /home/curavista/careplan_mlflow /home/curavista/.cache && chown -R airflow:0 /app /project_python /home/curavista
USER airflow
COPY requirements.txt /app/
RUN python -m venv /project_python && /project_python/bin/pip install --no-cache-dir -r /app/requirements.txt
COPY --chown=airflow:0 . /app
COPY airflow/curavista_weekly.py /opt/airflow/dags/
