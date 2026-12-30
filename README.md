# Curavista

**See which weeks your hospital will be short of staff, and fix them before they come.**

[**Try the online demo**](https://shivani-sreejith-work.github.io/curavista/) · no key, nothing to install

![The opening of Curavista: a hospital at night](docs/opening.png)

> **This is a prototype.** It shows how such a system can work. It isn't used in a real hospital, and it isn't a medical device. The hospital numbers are real and public (CDC). All patients are made up. Don't use real patient details.

## What it does
| | |
|---|---|
| ![A manager fills the empty places in the plan](docs/manager.png) **Managers** see how many people are missing in each of the next 4 weeks, and fill the empty places. | ![The care team decides about one patient at a time](docs/care.png) **Care teams** see who may stop coming to their care and why, and make a list of follow-up calls. |
| ![An analyst compares seven forecast models](docs/analyst.png) **Analysts** check if the forecast can be trusted, on weeks the model had never seen. | ![Signing in with a key and a phone](docs/sign_in.png) **Any hospital can join.** The owner connects it, its admin gives out keys, and it learns from its own file. |

**What about patient data?**
- **The staff plan needs no patient records.** It only uses a total for each week, such as "198 patients".
- **The follow-up score is not triage.** It says who may stop coming to their care and could use a call. It doesn't say who is sickest or who to treat first, and it isn't for emergencies.
- **It works with codes, not names**, and here every patient is made up. A real hospital would connect its own approved system, after a legal and privacy review. Nobody types patients in one by one.

## Two ways to try it
**1. The [online demo](https://shivani-sreejith-work.github.io/curavista/).** It runs in your browser and saves nothing outside it. Signing in there is only for show.

**2. The full app on your computer.** It has the real back end, database, models and sign-in. You need [Docker Desktop](https://www.docker.com/products/docker-desktop/) and about 10 GB of free space:
```
git clone https://github.com/shivani-sreejith-work/curavista.git
cd curavista
docker compose --profile app up --build
```
The first start takes about 10 to 20 minutes, because it downloads everything and trains the models. Later starts take about a minute. When it says **Ready**, open http://localhost:3000.

- **Your owner key** is printed just above "Ready". Copy it, because it is shown only once. You also need an authenticator app on your phone.
- Lost the key? `docker compose --profile app run --rm prepare python step5_back_end/keys.py owner`
- Stop it with Ctrl + C. Your data stays.
- To play a hospital, use the example files `sample_hospital.csv` and `sample_patients.csv` in `step6_front_end/public/`.

## How it works
```mermaid
flowchart LR
  A[Public CDC data] --> B[Clean and test<br/>pandas, dbt, DuckDB]
  B --> C[(PostgreSQL<br/>+ pgvector)]
  C --> D[Forecast and risk models<br/>LightGBM, statsmodels, SHAP]
  D --> E[Best model wins<br/>MLflow]
  E --> F[Back end<br/>FastAPI]
  F --> G[Website<br/>Next.js, TypeScript]
  H[Airflow, every week] -.-> A
```
- **7 forecast models** were compared on 26 past dates. LightGBM won: it missed by 1.67 percentage points on average, against 1.95 for guessing that nothing changes.
- **The risk score** is right 64 times out of 100, where guessing gets 50. The patients are made up, so this only shows that the method works.
- **A real medical trial and a made-up one** show how to tell what works from luck.

## How it is kept safe
| Protection | What it means |
|---|---|
| Two-step sign-in | The owner, admins and managers need their key and the 6 numbers from an authenticator app. Five spare codes help if the phone is lost |
| Locked rows | PostgreSQL itself shows each hospital only its own rows (row-level security). If the website's code forgets to check, other hospitals' rows still stay hidden |
| Names kept apart | Staff names are in their own table. Only the hospital's own admin can read it. Analysts and the forecasting code can't |
| Automatic sign-out | After 15 minutes without doing anything, with a warning one minute before, and always after 12 hours |
| Scrambled keys | The database never stores a key you could read. 10 wrong tries block a computer for 15 minutes |
| Saved visits, not JWT | An admin can stop a key and it stops working at once. A JWT would keep working until it runs out |

Before real use it would still need a security test by experts, a privacy review, HTTPS, your own passwords, and in the US a HIPAA-ready host.

## New data every week (optional)
Airflow downloads the newest CDC numbers every Saturday, tests them, makes a new forecast, and retrains the model only if it got worse than a simple guess. If a task fails, the app keeps its last good forecast.
```
docker compose --profile airflow up --build
```
Then open http://localhost:8080, choose **curavista_weekly**, and switch it on. The first run starts by itself and takes a few minutes. It works next to the app or without it. If a new model took over, restart the app to use it for the explanations too.

## Run it step by step instead
This is the best way to learn how it is made. Open Docker Desktop, open this folder in VS Code, open a terminal, and run:
```
conda create -n careplan python=3.12 -y
conda activate careplan
pip install -r requirements.txt
conda install -n careplan -c conda-forge llvm-openmp nodejs -y
python run_step1.py
python run_step2.py
python run_step3a.py
python run_step3b.py
python run_step3c.py
python run_step3d.py
python run_step4.py
python run_step6.py
```
You only need the first, third and fourth lines once. The fourth adds Node.js for the website, and a small helper that LightGBM needs on a Mac. Step 6 starts the back end (Step 5) too. To stop the database, run `docker compose stop`. Your data stays.

## What each file does
| File | Job |
|---|---|
| `step1_collect_clean/0_download.py` | Gets the newest public data. Step 1 runs it if the files are missing |
| `step1_collect_clean/1_hospital.py` | Cleans the hospital data |
| `step1_collect_clean/2_variants.py` | Cleans the virus variant data |
| `step1_collect_clean/3_synthetic.py` | Makes synthetic patients, advocates and notes |
| `step1_collect_clean/4_example_list.py` | Makes the example patient list that a care team can try. It is already made |
| `dbt/models/` | SQL that joins the clean files into final tables |
| `dbt/tests/` | SQL that checks the final tables |
| `docker-compose.yml`, `docker/` | Tells Docker how to run the database, the whole app, and Airflow |
| `airflow/curavista_weekly.py` | The weekly tasks |
| `connect.py` | Where the database is |
| `step2_store/load.py` | Copies the clean files into PostgreSQL |
| `step2_store/questions/` | Short SQL questions to learn from |
| `step2_store/ask.py` | Runs the questions and prints the answers |
| `step3_models/3a_forecast/` | The forecast models, see below |
| `step3_models/3b_patient_risk/risk.py` | Finds patients who may drop out, and why |
| `step3_models/3c_experiments/ab_test.py` | A/B tests: did it work, or was it luck? |
| `step3_models/3c_experiments/causal.py` | Causal inference: what if nobody ran a fair test? |
| `step3_models/3d_matching_and_notes/matching.py` | Matches patients to advocates |
| `step3_models/3d_matching_and_notes/notes_search.py` | Searches notes by meaning |
| `step3_models/3d_matching_and_notes/check_search.py` | Checks the search on 12 questions |
| `step3_models/3d_matching_and_notes/ask.py` | Ask your own question, with an optional AI answer |
| `step4_model_choice/champion.py` | Where MLflow keeps its records, and how the champion is saved and loaded |
| `step4_model_choice/track.py` | Records every model and saves the winners |
| `step4_model_choice/check.py` | Checks the forecast is still accurate, and retrains it if not |
| `step5_back_end/api.py` | The back end: every address the website can ask |
| `step5_back_end/reasons.py` | Why the forecast goes up or down |
| `step5_back_end/test_api.py` | Checks that every address answers correctly |
| `step5_back_end/past.py` | Past forecasts next to what really happened |
| `step5_back_end/access.py` | Keys: who may come in, and to which hospital and job |
| `step5_back_end/phone.py` | Two-step sign-in with an authenticator app |
| `step5_back_end/security.sql`, `secure.py` | The saved tables, and the rules that keep hospitals apart |
| `step5_back_end/people.py` | The owner's hospitals and each hospital's team |
| `step5_back_end/own_forecast.py` | A hospital's own forecast and saved plan |
| `step5_back_end/own_risk.py`, `own_patients.py` | A hospital's own patient list, risk scores and decisions |
| `step5_back_end/patients.py` | The made-up patients of the demo |
| `step5_back_end/keys.py` | A new owner key, or delete a hospital |
| `step6_front_end/app/` | The one page of the website, and its colours |
| `step6_front_end/components/` | The screens, one folder for each job: `manager`, `care`, `analyst`, `people` (owner and admin), `opening` and `shared` |
| `step6_front_end/lib/` | Asking the back end, reading a CSV with DuckDB, and the name of the website |
| `step6_front_end/demo/` | Makes the online demo, which needs no back end |
| `step6_front_end/tests/` | Uses the website like a person and checks the answers |
| `refresh.py` | Brings the database and forecast up to date (Steps 2, 3a and 4) |
| `open_mlflow.py` | Opens the MLflow website |
| `run_step1.py`, `run_step2.py`, `run_step3a.py`, `run_step3b.py`, `run_step3c.py`, `run_step3d.py`, `run_step4.py`, `run_step5.py`, `run_step6.py` | Run each step from start to finish |

## Final tables (PostgreSQL, with a Step 1 copy in `data/careplan.duckdb`)
- `weekly_demand`: one row per state per week, for forecasting
- `patient_summary`: one row per synthetic patient, for risk scores and matching
- `top_variant`: the most common variant in each region

- `forecast`: the next 4 weeks for every state, with a likely range
- `model_scores`: how accurate each model was
- `patient_risk`: risk, level and main reason for 750 synthetic patients
- `ab_tests`, `causal_results`: what each experiment found
- `top_advocates`, `matches`: the top 3 advocates and the final match for each patient
- `note_vectors`: the notes, with the numbers that describe their meaning

## Step 3a: which forecast model is best?
We went back to 26 past dates over 2 years, hid what came next, and asked each model for the following 4 weeks.
The winner was picked on the first 13 dates, then checked on the 13 newer ones.

Average miss, in percentage points (smaller is better):

| Model | Pick | Check |
|---|---|---|
| **LightGBM** | **1.44** | **1.67** |
| LightGBM with virus variants | 1.45 | 1.67 |
| Chronos-2 | 1.59 | 1.72 |
| Exponential smoothing | 1.61 | 1.85 |
| ARIMA | 1.64 | 1.87 |
| Simple guess (nothing changes) | 1.65 | 1.95 |
| Prophet | 2.59 | 2.53 |

- LightGBM beat the simple guess on 25 of the 26 dates, and Chronos-2 on 18.
- Virus variants made no real difference, so the final model leaves them out. A stricter test, using only the variant numbers published by each date, agreed.
- The likely range is built to hold 80% of the time. On the newer dates it held about 76%.
- The tests use today's version of the CDC numbers. Old weeks may have been revised, so real use may be slightly less accurate.

| File | Job |
|---|---|
| `history.py` | Works out what was known on each past date |
| `classic.py` | Simple guess, exponential smoothing, ARIMA, Prophet |
| `lightgbm_model.py` | LightGBM, with and without variants |
| `chronos_model.py` | Chronos-2 |
| `compare.py` | Scores every model and picks the winner |
| `next_weeks.py` | Forecasts the next 4 weeks with the winner |

`run_step3a.py` is light: it only runs the last two files, using the test forecasts saved in `data/forecasts`.
To repeat the heavy comparison yourself (optional, several minutes, and a download of about 500 MB):
```
pip install -r step3_models/3a_forecast/requirements_full.txt
python step3_models/3a_forecast/classic.py
python step3_models/3a_forecast/lightgbm_model.py
python step3_models/3a_forecast/chronos_model.py
```

## Step 3b: who may drop out, and why?
**These patients are synthetic. The results show that the method works, and are not findings about real people.**

- Logistic regression beat LightGBM (0.69 against 0.67, where 0.5 is a coin flip and 1 is perfect).
- On 750 patients it had never seen it scored 0.64. The rule that made this data also scores 0.64 on them, so there was nothing more to learn. The rest is chance.
- In the high-risk group (the top 1 in 5), 43% really dropped out, against 22% of everyone.
- SHAP found the clues we built in: waiting time, reminders and past visits.
- Language and state are left out on purpose, so nobody is scored on them.
- SHAP says what the model used, not what causes drop-off. Step 3c tests cause.

## Step 3c: what really works?
- **Real trial:** 602 patients at 4 US hospitals got the drug indomethacin or a placebo. Pancreatitis after a procedure fell from 16.9% to 9.2% (95% range of the change: -13.2 to -2.4 points, p = 0.005). The trial stopped early because the drug was working, which can make an effect look bigger than it is. This is a statistics exercise, not medical advice.
- **Reminders (synthetic):** drop-off fell by 10 points (range -13.0 to -7.1). We built this effect into the data, so finding it checks the method and is not a discovery. The built-in effect is about 7.5 points, which is inside the range.
- **Causal inference (synthetic):** when staff mostly call the patients who waited longest, a simple comparison finds a drop of only 3.7 points. Adjusting for who got called gives 10.6, close to the fair test.
- Adjusting only works for things we measured. If staff chose patients for a reason that isn't in the data, the answer would still be wrong. That is why a fair test is better.
- We use the causal tools in statsmodels. DoWhy was in the plan, but it doesn't install alongside our other tool versions.

## Step 3d: matching and notes search
**Matching (synthetic people).** Each pair gets a fit score out of 100: language 40, specialty 35, state 15, rating 10. We chose these weights, so a real care team should set its own. We also assume advocates are 65% full.

| Plan | Average fit | High-risk fit | Same language |
|---|---|---|---|
| First come, first served | 78 | 78 | 87% |
| Best overall plan (Hungarian method) | 82 | 91 | 88% |

About 1 in 8 patients still gets an advocate who doesn't speak their language, because there aren't enough free places. Only one advocate speaks Hindi.

**Notes search (synthetic notes).** A small free model turns each note into 384 numbers, and pgvector finds the closest ones. On 12 test questions, 11 got only the right kind of note in the first 10 results. Searching by words did that for none of them. The one miss is "Who can't get to their appointment?", which finds notes about booking instead of transport. These notes are short and alike, so real notes would be harder.

**Ask your own question (free):**
```
python step3_models/3d_matching_and_notes/ask.py "Who is worried about payment?"
```
**Optional AI answer (paid):** Claude writes a short answer from the 5 notes found. Each question costs about 1 US cent or less, and the notes are sent to Anthropic, so never use this with real patient notes without a privacy review.
```
pip install anthropic==2.25.0
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
python step3_models/3d_matching_and_notes/ask.py --ai "Who is worried about payment?"
```

## Step 4: choosing and tracking the best model
- **Record:** MLflow keeps every model and its score. The best forecast model and the best risk model are saved as the **champions**, which the app will load.
- **Check:** the forecast champion learned from data up to 12 weeks ago, so we can test it on weeks it has never seen. Its miss was 1.20, 1.41 and 2.03 points, against 1.35, 1.48 and 2.52 for the simple guess.
- **Alarm:** if the champion is no better than the simple guess, a new model is trained. It only takes over if it does better on the last 4 weeks.
- **Why compare with the simple guess?** Some weeks, such as holidays, are hard for every model. A bigger miss alone doesn't mean the model is broken.
- We replayed 13 dates from December 2025 to November 2026. A model that was never retrained did almost as well as one retrained every 4 weeks, so constant retraining isn't needed.

See your models in the browser with `python open_mlflow.py`, then open http://localhost:5001.
Practise the alarm with `python step4_model_choice/check.py --drill`. It makes the forecasts 5 points too high on purpose, so a new version takes over.
Your records are kept in a folder called `careplan_mlflow` in your home folder. Each run of Step 4 adds new records.

## Step 5: the back end
Start it with `python run_step5.py`, then open http://localhost:8000/docs to see every address. If your forecast is from an older folder, it updates it first, which takes a few minutes.

**Keys.** The first start prints your **owner key**. Copy it, because it is shown only once.
1. You (the owner) connect a hospital and get a key for its admin.
2. The admin gives keys to the managers, the care team and the analysts.
3. Each key opens one hospital and one job. The owner and the admin can stop keys at any time.

For the owner, admins and managers, the first sign-in also connects their phone. Lost your owner key? Run `python step5_back_end/keys.py owner`. To delete a hospital and all it saved, run `python step5_back_end/keys.py delete "City Hospital"`.

**Two database users.** The website uses `curavista_app`, which must follow the rules in `security.sql`. The forecasting code uses `curavista_models` in Docker, which can't open the hospitals' tables at all. Neither is allowed to change the rules.

**A hospital's own numbers.** Nothing is analysed in advance. When a manager adds a file, six methods compete on that hospital's own past, and the closest one makes the plan. It needs 16 weeks, and the website says that it is only a first guess under 52 weeks.

**A hospital's own patients.** The care team adds a list with past patients (who left care, who stayed) and current ones. Two models compete, and the winner is checked on patients it has never seen. No scores are shown if there are under 200 past patients, if no pattern holds, or if the result is too good to be true. The file isn't kept. Columns with names or contact details are refused, and race, ethnicity, religion and nationality are never used.

**Don't use real patient details yet.** That needs a privacy and security review, and in the US a HIPAA-ready host.

Test it with `python -m pytest step5_back_end`. The 55 tests also try to break in: they ask for another hospital's rows, reuse old codes, and read names with the wrong job.

## Step 6: the website
Run `python run_step6.py` and open http://localhost:3000. It starts the back end too. The first run downloads the website's libraries.

| Who | What they do there |
|---|---|
| Owner | Connects hospitals, pauses them, or gives a new admin key |
| Admin | Gives keys to the hospital's own people |
| Manager | Sees which weeks are short of staff, fills them, shares the plan, and checks how it went |
| Care team | Adds a patient list, decides about 10 patients at a time, and gets a list of follow-up calls. It never says who to treat first |
| Analyst | Checks if the forecast and the risk scores can be trusted |

No key? The three doors open the **demo**, with a made-up hospital, made-up patients and real public CDC numbers. The demo saves nothing outside your browser.

Good to know:
- To try your own hospital quickly, use the two example files in `step6_front_end/public/`: `sample_hospital.csv` and `sample_patients.csv`.
- Change the name of the website in `step6_front_end/lib/site.ts`, and the colours at the top of `step6_front_end/app/globals.css`.
- To see your code changes at once, keep `python run_step5.py` running, and in a second terminal run `cd step6_front_end` and `npm run dev`.
- To test it, start the website, then in a second terminal run `cd step6_front_end` and `npm test`. It needs Google Chrome.
- To make the online demo yourself, run `cd step6_front_end` and `npm run demo`. It appears in `demo_site`.
- A state with a * is one where the reported beds jumped by over 25% in one week of the past 26. The website shows a warning there, because part of the rise or fall may not be real.

## Where the data comes from
- Hospital: [CDC NHSN weekly hospital data](https://data.cdc.gov/d/ua7e-t2fy)
- Variants: [CDC SARS-CoV-2 Variant Proportions](https://data.cdc.gov/d/jr58-6ysp), only the 4-week `empiric` rows
- Indomethacin trial: [medicaldata](https://github.com/higgi13425/medicaldata) (MIT license), from [Elmunzer et al., 2012](https://www.nejm.org/doi/full/10.1056/NEJMoa1111103)
- Patients, advocates and notes: synthetic, made by our code. No real people.

## Know the limits
- From May to early November 2024 few hospitals reported. `low_reporting` marks any week where under half did. We first used 80%, which wrongly threw away recent weeks for 28 states and made Missouri look like the biggest rise. Tests on past dates showed that half is the better limit.
- `odd_value` marks sudden one-week spikes or drops that look like reporting mistakes. Leave them out of the models.
- Recent variant numbers come from few samples. `small_sample` marks them.
- The CDC publishes variants about 4 weeks late and revises old weeks. The forecast tests in Step 3a allow for this.
- Drop-off in the synthetic data follows rules we wrote, so it can't prove anything about real patients.
