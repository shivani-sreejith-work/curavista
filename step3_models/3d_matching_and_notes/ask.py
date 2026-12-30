# Ask a question about the notes (this is called RAG: find the right notes first, then answer from them)
# Free:  python step3_models/3d_matching_and_notes/ask.py "Who is worried about payment?"
# Paid:  add --ai to have Claude write the answer. This needs a Claude Console account with credit.
import sys
from notes_search import search

words = [word for word in sys.argv[1:] if word != "--ai"]
question = " ".join(words) or "Who has no way to travel to the clinic?"
notes = search(question)
found = "\n".join(f"Patient {row.patient_id}: {row.note}" for row in notes.itertuples())
print("Question:", question)
print("\nClosest notes\n" + found)

if "--ai" in sys.argv:
    import anthropic

    reply = anthropic.Anthropic().beta.messages.create(
        model="claude-opus-5-6",
        max_tokens=2000,
        output_config={"effort": "low"},  # a short, simple task
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",  # if the model declines by mistake, another one tries
        system="Answer in two short sentences, using only the notes given. Name the patient numbers you used. "
               "If the notes don't answer the question, say so. Never give medical advice.",
        messages=[{"role": "user", "content": f"Notes:\n{found}\n\nQuestion: {question}"}],
    )
    answer = "".join(block.text for block in reply.content if block.type == "text")
    print("\nClaude's answer\n" + (answer if reply.stop_reason == "end_turn" else "No answer this time."))
