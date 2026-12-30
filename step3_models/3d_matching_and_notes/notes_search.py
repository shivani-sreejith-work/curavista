# Search the patient notes by meaning, not by exact words (synthetic notes)
import os
from pathlib import Path
import pandas as pd
from fastembed import TextEmbedding
from pgvector.sqlalchemy import Vector
from sqlalchemy import create_engine, text

engine = create_engine(os.getenv("DATABASE_URL", "postgresql+psycopg2://careplan:careplan@localhost:5433/careplan"))
# A small, free model that runs on your laptop. It downloads once (about 90 MB)
model = TextEmbedding("sentence-transformers/all-MiniLM-L6-v2", threads=2, cache_dir=str(Path.home() / ".cache/fastembed"))


def build():
    """Turn every note into 384 numbers that describe its meaning, and store them with pgvector."""
    notes = pd.read_sql("select * from clean.notes order by patient_id", engine)
    notes["meaning"] = [vector.tolist() for vector in model.embed(notes["note"])]
    notes.to_sql("note_vectors", engine, if_exists="replace", index=False, dtype={"meaning": Vector(384)})
    print("Stored", len(notes), "notes")


def search(question, limit=5):
    """Find the notes whose meaning is closest to the question."""
    vector = str(next(model.query_embed(question)).tolist())
    sql = text("""select patient_id, note, 1 - (meaning <=> cast(:v as vector)) as similarity
                  from note_vectors order by meaning <=> cast(:v as vector) limit :n""")
    return pd.read_sql(sql, engine, params={"v": vector, "n": limit})


if __name__ == "__main__":
    build()
    for question in ["Who has no way to travel to the clinic?", "Who is confused by what they were charged?"]:
        print("\nQuestion:", question)
        print(search(question, limit=3).round(2).to_string(index=False))
