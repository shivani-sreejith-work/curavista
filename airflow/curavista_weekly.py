# Every Saturday: get the newest public hospital data, check it, and make a new forecast.
# If one task fails, the later ones don't run, so the app keeps its last good forecast
from datetime import datetime, timedelta
from airflow.providers.standard.operators.bash import BashOperator
from airflow.sdk import DAG

with DAG("curavista_weekly", description="New data, new forecast", schedule="0 6 * * 6", start_date=datetime(2026, 12, 1), catchup=False,
         max_active_runs=1, default_args={"retries": 1, "retry_delay": timedelta(minutes=5)}):
    def step(name, file):
        return BashOperator(task_id=name, bash_command=f"cd /app && /project_python/bin/python {file}")

    (step("download", "step1_collect_clean/0_download.py")
     >> step("clean_and_check", "run_step1.py")
     >> step("store", "run_step2.py")
     >> step("forecast", "run_step3a.py")
     >> step("check_the_model", "step4_model_choice/check.py"))
