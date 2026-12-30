// 100 people, shown twice: how many had the bad result without the action, and how many with it
const person = "M10 2a4 4 0 1 1 0 8a4 4 0 1 1 0-8M3 28v-9q0-7 7-7t7 7v9z";

export function Crowd({ title, share }: { title: string; share: number }) {
  return (
    <div>
      <p><b className="big">{Math.round(share)}</b> of 100<br />{title}</p>
      <div className="crowd" aria-hidden="true">
        {Array.from({ length: 100 }, (_, i) => <svg key={i} className={i < Math.round(share) ? "hit" : ""} viewBox="0 0 20 29"><path d={person} /></svg>)}
      </div>
    </div>
  );
}

type Props = { name: string; result: string; without: number; with: number; range: string };
export function People({ name, result, without, with: withIt, range }: Props) {
  return (
    <section>
      <h2>{name}</h2>
      <p>{result}</p>
      <div className="split">
        <Crowd title="without it" share={without} />
        <Crowd title="with it" share={withIt} />
      </div>
      <small>{range}</small>
    </section>
  );
}
