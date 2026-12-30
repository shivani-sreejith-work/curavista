declare module "plotly.js-gl3d-dist-min" {
  const Plotly: { newPlot: (box: HTMLElement, data: object[], layout: object, config: object) => Promise<void>; purge: (box: HTMLElement) => void };
  export default Plotly;
}
