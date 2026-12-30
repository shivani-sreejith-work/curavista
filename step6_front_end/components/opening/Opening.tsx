"use client";
// The opening: scroll to light up the hospital, then fly in through a window
import { useEffect, useRef } from "react";
import { Building, windowAt } from "./Building";

const door = 20; // the window we fly into, in the middle of the second floor

// Turns the scroll position into a smooth 0 to 1, between two points of the story
function part(at: number, from: number, to: number) {
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function draw(box: HTMLElement, at: number) {
  const find = (name: string) => box.querySelector<SVGElement>(name)!;
  const show = (name: string, much: number) => { find(name).style.opacity = String(much); };
  const phone = innerWidth < innerHeight * 0.8;
  find("svg").setAttribute("viewBox", phone ? "400 -330 800 1500" : "0 40 1600 900");
  box.querySelectorAll<SVGElement>(".lit").forEach((lit, i) => { lit.style.opacity = String(part(at, 0.02 + i * 0.007, 0.08 + i * 0.007)); });

  const fly = part(at, 0.52, 0.86), size = Math.exp(fly * 3.4), turn = Math.min(1, fly * 1.25);
  const [x, y] = windowAt(door), [midX, midY] = [800, phone ? 420 : 490];
  const [toX, toY] = [midX + (x + 21 - midX) * turn, midY + (y + 31 - midY) * turn];
  find("#camera").setAttribute("transform", `translate(${midX} ${midY}) scale(${size}) translate(${-toX} ${-toY})`);
  show("#light", part(at, 0.74, 0.87));
  show(".say1", 1 - part(at, 0.2, 0.27));
  show(".say2", part(at, 0.27, 0.33) - part(at, 0.48, 0.54));
  show(".say3", part(at, 0.86, 0.92));
  show(".skip", 1 - part(at, 0.02, 0.1));
  find(".skip").style.visibility = at > 0.1 ? "hidden" : "visible";
}

export function Opening() {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)"); // these visitors get one still picture
    let waiting = 0;
    const update = () => {
      waiting = 0;
      const room = box.current!.offsetHeight - innerHeight;
      draw(box.current!, calm.matches ? 0.46 : Math.min(1, Math.max(0, scrollY / room)));
    };
    const ask = () => { waiting ||= requestAnimationFrame(update); };
    update();
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    return () => { cancelAnimationFrame(waiting); removeEventListener("scroll", ask); removeEventListener("resize", ask); };
  }, []);

  return (
    <section ref={box} className="opening">
      <div className="stage">
        <svg aria-hidden="true" viewBox="0 40 1600 900" preserveAspectRatio="xMidYMid slice">
          <Building />
          <rect id="light" x="-600" y="-1200" width="2800" height="3000" fill="#f6ede2" opacity="0" />
        </svg>
        <h1 className="say1">Hospitals fill up fast</h1>
        <h2 className="say2">See it four weeks early</h2>
        <h2 className="say3">Step inside</h2>
        <p className="skip">Scroll, or <button className="bare" onClick={() => document.getElementById("entrance")!.scrollIntoView({ behavior: "smooth" })}>go straight in</button></p>
      </div>
    </section>
  );
}
