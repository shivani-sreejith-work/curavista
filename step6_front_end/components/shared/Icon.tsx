// Our own icons. Each one has thin lines and one solid part, so they look like one family
const icons = {
  rota: ["M4 21V8l8-5 8 5v13M4 21h16M8 12h3M8 16h3", "M14 11h3v10h-3z"],
  care: ["M6 4v5a5 5 0 0 0 10 0V4M11 14v2a4 4 0 0 0 8 0v-2", "M19 9a2.5 2.5 0 1 0 .1 0z"],
  analyst: ["M4 4v16h16M8 14l4-4 3 2 5-6", "M8 12.4a1.6 1.6 0 1 0 .1 0zM12 8.4a1.6 1.6 0 1 0 .1 0zM15 10.4a1.6 1.6 0 1 0 .1 0z"],
  past: ["M4 12a8 8 0 1 0 2.6-5.9M4 4v4h4M12 8v4l3 2", "M12 10.6a1.4 1.4 0 1 0 .1 0z"],
  place: ["M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z", "M11 7h2v2h2v2h-2v2h-2v-2H9V9h2z"],
  list: ["M5 3h14v18H5zM11 8h5M11 12h5M11 16h5", "M7.5 7h2v2h-2zM7.5 11h2v2h-2zM7.5 15h2v2h-2z"],
  dial: ["M4 17a8 8 0 1 1 16 0M12 17l4-6", "M12 15a2 2 0 1 0 .1 0z"],
  notes: ["M4 4h11v7M4 4v16h7M7 8h5M7 12h3M19 19l2.500 2.500", "M16 12a4 4 0 1 0 .1 0z"],
  target: ["M12 3a9 9 0 1 0 .1 0zM12 7a5 5 0 1 0 .1 0z", "M12 10a2 2 0 1 0 .1 0z"],
  test: ["M9 3h6M10 3v6l-5 9q-1 3 2 3h10q3 0 2-3l-5-9V3", "M8 15h8l1.800 3.500q.4 1.200-1 1.200H7.200q-1.400 0-1-1.200z"],
  map: ["M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15", "M15 6l6-3v15l-6 3z"],
  extra: ["M12 4a8 8 0 1 0 .1 0zM12 8v4l-3 2", "M18 2h2v3h3v2h-3v3h-2V7h-3V5h3z"],
  move: ["M4 5h6v14H4zM14 5h6v14h-6z", "M8 11h5V8l4 4-4 4v-3H8z"],
  temp: ["M4 8h16v11H4zM9 8V5h6v3", "M11 10.500h2v2h2v2h-2v2h-2v-2H9v-2h2z"],
  fix: ["M5 19L15 9M17 3v4M15 5h4M20 11v3M18.500 12.500h3M8 3v3M6.500 4.500h3", "M13.500 8.500l2 2L6 20l-2-2z"],
  send: ["M12 15V4M8 8l4-4 4 4", "M4 13h3v4h10v-4h3v7H4z"],
  why: ["M12 3a9 9 0 1 0 .1 0zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300q-1 .5-1 1.700", "M12 15.600a1.200 1.200 0 1 0 .1 0z"],
  away: ["M4 20h16M12 8v12M12 8q-5-1-7 3M12 8q5-1 7 3M12 8q-3-4-6-3M12 8q3-4 6-3", "M8 17h8v3H8z"],
  call: ["M6 3h4l2 5-3 2q2 4 5 5l2-3 5 2v4q-9 2-15-5T6 3z", "M15 3h2v2h2v2h-2v2h-2V7h-2V5h2z"],
  check: ["M12 3a9 9 0 1 0 .1 0z", "M7 12l1.500-1.500 2.500 2.500 5-5L17.500 9.500 11 16z"],
  skip: ["M5 12h12M13 7l5 5-5 5", "M20 6h2v12h-2z"],
  close: ["M6 6l12 12M18 6L6 18", "M0 0"],
  file: ["M6 3h8l4 4v14H6zM14 3v4h4", "M11 11h2v2h2v2h-2v2h-2v-2H9v-2h2z"],
  lock: ["M8 11V8a4 4 0 0 1 8 0v3", "M5 11h14v10H5zM11 14v4h2v-4z"],
  calm: ["M4 14q4-3 8 0t8 0", "M4 17h16v1.500H4z"], usual: ["M4 14l4-5 4 6 4-6 4 5", "M4 18h16v1.500H4z"], busy: ["M4 15l4-9 3 12 4-14 3 11 2-4", "M4 19h16v1.500H4z"],
} as const;
export type IconName = keyof typeof icons;

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  const [lines, solid] = icons[name];
  return <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={lines} /><path className="solid" d={solid} /></svg>;
}
