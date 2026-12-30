// The night hospital: a drawing with 52 windows. Their lights go on and off, and an ambulance comes and goes

const glow = ["#a08a66", "#cbb089", "#ecd5b0", "#fff1d6", "#ecd5b0"];
const stars = Array.from({ length: 90 }, (_, i) => [((i * i * 37 + i * 613) % 2200) - 300, ((i * i * 53 + i * 29) % 900) - 560, 1 + (i % 3) / 2]);
const trees = [[330, 808, 54], [1290, 812, 64], [190, 820, 72], [1430, 824, 80]];
const sideWindows = [0, 1, 2, 3].flatMap((row) => [0, 1, 2].map((column) => [row, column]));
export const windowAt = (i: number) => [446 + (i % 13) * 55.5, 396 + Math.floor(i / 13) * 92];

function Window({ index }: { index: number }) {
  const [x, y] = windowAt(index);
  return (
    <g>
      <rect x={x} y={y} width="42" height="62" rx="3" fill="#0b2a22" />
      <g className="lit" style={{ animationDelay: `-${(index * index * 7 + index * 5) % 16}s` }}>
        <rect x={x} y={y} width="42" height="62" rx="3" fill={glow[(index * index * 7 + index * 3) % 5]} />
        <path d={`M${x + 5} ${y + 56}v-9h32v9M${x + 7} ${y + 47}q0-6 7-6h4v6`} fill="none" stroke="#8c7a5e" strokeWidth="2.2" />
      </g>
      <path d={`M${x + 21} ${y}v62M${x} ${y + 24}h42`} stroke="#123a30" strokeWidth="2.5" />
    </g>
  );
}

export function Building() {
  return (
    <>
      <g fill="#f6ede2" opacity="0.5">{stars.map(([x, y, r]) => <circle key={`${x} ${y}`} cx={x} cy={y} r={r} />)}</g>
      <g id="camera">
        <path d="M-2000 780H-600C-200 640 160 700 420 760S1100 640 1500 720S2000 700 2200 690H3600V1400H-2000Z" fill="#0f342b" />
        <path d="M250 520h170v260H250ZM1180 470h190v310h-190Z" fill="#0e3329" />
        <g fill="#2a6051">{sideWindows.map(([r, c]) => <path key={`${r}${c}`} d={`M${272 + c * 46} ${545 + r * 52}h26v28h-26ZM${1204 + c * 52} ${500 + r * 60}h30v32h-30Z`} />)}</g>
        <rect x="420" y="360" width="760" height="430" fill="#174338" />
        <rect x="404" y="346" width="792" height="18" fill="#2f7d68" />
        <rect x="735" y="262" width="130" height="84" rx="6" fill="#1a4a3e" />
        <path d="M788 276h24v17h17v24h-17v17h-24v-17h-17v-24h17z" fill="#8fd3b6" />
        {Array.from({ length: 52 }, (_, i) => <Window key={i} index={i} />)}
        <path d="M-2000 790H3600V1700H-2000Z" fill="#0a241d" />
        <path d="M700 752h200v38h-200Z" fill="#0b2a22" />
        <path d="M715 756h80v34h-80ZM805 756h80v34h-80Z" fill="#ffe9c4" />
        <rect x="672" y="740" width="256" height="13" rx="3" fill="#8fd3b6" />
        <path d="M690 790L560 980H1040L910 790Z" fill="#ffe9c4" opacity="0.16" />
        <Ambulance />
        <g fill="#0c2c24">{trees.map(([x, y, r]) => <g key={x}><rect x={x - 5} y={y - 20} width="10" height="50" /><circle cx={x} cy={y - r * 0.8} r={r} /><circle cx={x + r * 0.6} cy={y - r * 0.3} r={r * 0.65} /></g>)}</g>
      </g>
    </>
  );
}

function Ambulance() {
  return (
    <g transform="translate(1000 772)"><g className="ambulance">
      <rect width="122" height="52" rx="6" fill="#f6ede2" />
      <path d="M122 14h26l20 20v18h-46z" fill="#f6ede2" />
      <path d="M130 20h15l12 13h-27z" fill="#0f3a30" />
      <path d="M0 30h168v7H0ZM55 7h9v7h7v9h-7v7h-9v-7h-7v-9h7z" fill="#2f7d68" />
      <circle cx="32" cy="54" r="12" fill="#06130f" /><circle cx="134" cy="54" r="12" fill="#06130f" />
      <rect className="siren" x="100" y="-7" width="16" height="7" rx="3" fill="#f1a96e" />
    </g></g>
  );
}
