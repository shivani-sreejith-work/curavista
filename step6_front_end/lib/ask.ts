// Sends one question to the back end (Step 5). The sign-in cookie travels with it by itself
export class Refused extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function ask(address: string, body?: object, method = body ? "POST" : "GET") {
  const text = body && JSON.stringify(body);
  const keepalive = !!text && text.length < 60_000; // a small save still arrives if you close the page
  const answer = await fetch("/api" + address, { method, headers: { "Content-Type": "application/json" }, body: text, keepalive });
  const found = await answer.json().catch(() => null);
  if (!answer.ok) throw new Refused(answer.status, typeof found?.detail === "string" ? found.detail : "Something went wrong. Please try again");
  return found;
}
