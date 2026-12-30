"use client";
// The 3D chart: every state, every week. Height and colour both show how full hospitals were
import { useEffect, useRef } from "react";
import { useAnswer, type History } from "@/lib/api";
import { day } from "@/lib/format";
import { nameOf } from "@/lib/states";

const axis = { color: "#5f5146", gridcolor: "#d8ccba", zerolinecolor: "#d8ccba" };

export function Landscape() {
  const box = useRef<HTMLDivElement>(null);
  const { data } = useAnswer<History>("/history");

  useEffect(() => {
    const element = box.current;
    if (!data || !element) return;
    let left = false;
    const phone = element.clientWidth < 600; // on a phone, a finger must scroll the page and not turn the chart
    // Plotly is large, so it loads only when this page opens
    const loading = import("plotly.js-gl3d-dist-min").then(({ default: Plotly }) => {
      if (left) return;
      Plotly.newPlot(element, [{
        type: "surface", connectgaps: true, showscale: false,
        z: data.places.map((p) => p.values),
        text: data.places.map((p) => data.weeks.map((week) => `${nameOf(p.place)}, ${day(week)}`)),
        hovertemplate: "%{text}<br>%{z:.1f}% full<extra></extra>",
        colorscale: [[0, "#e6efe6"], [0.4, "#82b8a0"], [0.7, "#2c7a62"], [1, "#11392e"]], cmin: 45, cmax: 90,
      }], {
        paper_bgcolor: "rgba(0,0,0,0)", margin: { l: 0, r: 0, t: 0, b: 0 }, font: { color: "#11241d" },
        scene: {
          xaxis: { ...axis, title: { text: "" }, tickvals: [0, 13, 26, 39, 51], ticktext: [0, 13, 26, 39, 51].map((i) => day(data.weeks[i])) },
          yaxis: { ...axis, title: { text: "" }, tickvals: [0, 13, 26, 39, 51], ticktext: [0, 13, 26, 39, 51].map((i) => data.places[i].place) },
          zaxis: { ...axis, title: { text: "% full" } }, camera: { eye: phone ? { x: -2.3, y: -2.5, z: 1.4 } : { x: -1.55, y: -1.65, z: 0.9 } }, dragmode: phone ? false : "turntable",
          aspectratio: { x: 1.5, y: 1.3, z: 0.7 },
        },
      }, { displayModeBar: false, responsive: true, scrollZoom: false });
    });
    return () => { left = true; loading.then(() => import("plotly.js-gl3d-dist-min")).then(({ default: Plotly }) => Plotly.purge(element)); };
  }, [data]);

  return <div ref={box} className="landscape" role="img" aria-label="3D chart of how full hospitals were in every state over the past year" />;
}
