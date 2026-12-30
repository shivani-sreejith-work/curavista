# How good is the notes search? 12 questions where we know the right kind of note
import pandas as pd
from sqlalchemy import text
from notes_search import engine, search

questions = {
    "transport": ["Who can't get to their appointment?", "Who has no car or ride?",
                  "patients with no way of travelling to see the doctor"],
    "bill": ["Who is confused by what they were charged?", "Who has a problem with an invoice?",
             "money worries about payment"],
    "side effects": ["Who is scared of what their tablets might do?", "bad reaction to drugs",
                     "concerned about their pills"],
    "specialist": ["Who needs an appointment with an expert doctor?", "cannot find the right doctor to see",
                   "wants a referral"],
}
by_words = text("""select note from clean.notes, to_tsvector('english', note) words,
                   to_tsquery('english', replace(plainto_tsquery('english', :q)::text, '&', '|')) wanted
                   where words @@ wanted order by ts_rank(words, wanted) desc limit 10""")

rows = []
for topic, asked in questions.items():
    for q in asked:
        meaning = search(q, limit=10)["note"].str.contains(topic).sum()
        words = pd.read_sql(by_words, engine, params={"q": q})["note"].str.contains(topic).sum()
        rows.append({"question": q, "by_meaning": meaning, "by_words": words})
print("Right notes in the first 10 results")
print(pd.DataFrame(rows).to_string(index=False))
