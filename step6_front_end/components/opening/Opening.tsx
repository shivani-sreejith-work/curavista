"use client";
// The first screen: a hospital at night and one big button. It flies you in through a window, to the way in
import { useEffect, useRef } from "react";
import { Building, windowAt } from "./Building";

const door = 20, seconds = 1.7; // the window we fly into, and how long that takes

// Turns the time into a smooth 0 to 1, between two points of the flight
function part(at: number, from: number, to: number) {
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function draw(box: HTMLElement, at: number) {
  const phone = innerWidth < innerHeight * 0.8, fly = part(at, 0, 0.9), size = Math.exp(fly * 3.9), turn = Math.min(1, fly * 1.25);
  const [x, y] = windowAt(door), [midX, midY] = [800, phone ? 220 : 240];
  const [toX, toY] = [midX + (x + 21 - midX) * turn, midY + (y + 31 - midY) * turn];
  const [top, height] = phone ? [-560, 1560] : [-380, 1240], width = (height * innerWidth) / box.offsetHeight; // the roof always starts just below the button
  box.querySelector("svg")!.setAttribute("viewBox", `${midX - width / 2} ${top} ${width} ${height}`);
  box.querySelector("#camera")!.setAttribute("transform", `translate(${midX} ${midY}) scale(${size}) translate(${-toX} ${-toY})`);
  box.querySelector<SVGElement>("#light")!.style.opacity = String(part(at, 0.55, 0.9));
  box.querySelector<HTMLElement>(".welcome")!.style.opacity = String(1 - part(at, 0, 0.25));
}

export function Opening() {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const still = () => draw(box.current!, 0);
    const seen = new IntersectionObserver(([e]) => box.current?.classList.toggle("away", !e.isIntersecting)); // nothing moves when you can't see it
    still();
    seen.observe(box.current!);
    addEventListener("resize", still);
    return () => { seen.disconnect(); removeEventListener("resize", still); };
  }, []);

  function stepInside() {
    const start = performance.now(), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = (now: number) => {
      if (!box.current) return;
      const at = calm ? 1 : Math.min(1, (now - start) / 1000 / seconds);
      draw(box.current, at);
      if (at < 1) return requestAnimationFrame(next);
      document.getElementById("entrance")!.scrollIntoView({ behavior: "instant" });
      draw(box.current, 0); // ready for the next visitor
    };
    requestAnimationFrame(next);
  }
  return (
    <section ref={box} className="opening">
      <svg aria-hidden="true" viewBox="-300 -380 2200 1240" preserveAspectRatio="xMidYMid slice">
        <Building />
        <rect id="light" x="-2000" y="-1200" width="5600" height="3200" fill="#f6ede2" opacity="0" />
      </svg>
      <div className="welcome">
        <h1>Hospitals fill up fast</h1>
        <p>See which weeks will be short of staff, and fix them four weeks early.</p>
        <button className="go inside" onClick={stepInside}>Step inside</button>
      </div>
    </section>
  );
}
