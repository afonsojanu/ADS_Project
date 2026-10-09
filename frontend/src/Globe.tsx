import { useEffect, useRef } from "react";
type Point = [number, number];
const land: Point[][] = [
  [
    [-168, 70],
    [-140, 72],
    [-124, 60],
    [-130, 49],
    [-124, 33],
    [-110, 24],
    [-98, 17],
    [-85, 10],
    [-77, 8],
    [-82, 25],
    [-66, 46],
    [-53, 49],
    [-65, 61],
    [-98, 76],
    [-130, 72],
  ],
  [
    [-81, 12],
    [-62, 10],
    [-49, 1],
    [-35, -7],
    [-40, -23],
    [-52, -34],
    [-68, -55],
    [-76, -42],
    [-73, -20],
    [-81, -5],
  ],
  [
    [-17, 36],
    [10, 37],
    [34, 31],
    [43, 12],
    [51, 11],
    [42, -12],
    [32, -29],
    [18, -35],
    [10, -18],
    [-1, 4],
    [-16, 14],
  ],
  [
    [-11, 36],
    [-10, 58],
    [8, 71],
    [28, 70],
    [40, 61],
    [55, 70],
    [100, 77],
    [150, 64],
    [180, 65],
    [163, 51],
    [144, 47],
    [140, 33],
    [122, 18],
    [105, 3],
    [96, 20],
    [80, 7],
    [68, 23],
    [50, 29],
    [35, 35],
    [26, 42],
    [14, 38],
  ],
  [
    [112, -11],
    [132, -11],
    [153, -23],
    [146, -39],
    [116, -34],
  ],
  [
    [-52, 60],
    [-43, 61],
    [-20, 77],
    [-40, 84],
    [-60, 77],
  ],
  [
    [45, -13],
    [50, -14],
    [48, -25],
    [44, -23],
  ],
  [
    [130, 31],
    [142, 35],
    [146, 44],
    [140, 45],
  ],
  [
    [95, 5],
    [106, -6],
    [122, -9],
    [135, -4],
    [120, 0],
    [108, 7],
  ],
];
function inside([x, y]: Point, polygon: Point[]) {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i],
      [xj, yj] = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      result = !result;
  }
  return result;
}
const dots: Point[] = [];
for (let lat = -56; lat <= 80; lat += 3.8)
  for (let lon = -180; lon < 180; lon += 3.8)
    if (land.some((polygon) => inside([lon, lat], polygon)))
      dots.push([lon, lat]);
const hubs: Point[] = [
  [12, 48],
  [-74, 41],
  [-47, -23],
  [139, 36],
  [151, -33],
  [18, -34],
  [77, 28],
];
export default function Globe({
  running,
  active,
}: {
  running: boolean;
  active: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  useEffect(() => {
    const element = canvas.current!;
    const ctx = element.getContext("2d");
    if (!ctx) return;
    let frame = 0,
      previous = 0,
      width = 0,
      height = 0;
    const project = ([lon, lat]: Point, rotation: number) => {
      const phi = (lat * Math.PI) / 180,
        theta = (lon * Math.PI) / 180 + rotation;
      return {
        x: Math.cos(phi) * Math.sin(theta),
        y: -Math.sin(phi),
        z: Math.cos(phi) * Math.cos(theta),
      };
    };
    function draw(now: number) {
      if (!ctx) return;
      if (previous && running) elapsed.current += Math.min(now - previous, 64);
      previous = now;
      const radius = Math.min(width * 0.32, height * 0.42),
        cx = width * 0.5,
        cy = height * 0.49;
      const rotation = elapsed.current * 0.000055 - 0.28;
      ctx.clearRect(0, 0, width, height);
      const halo = ctx.createRadialGradient(
        cx,
        cy,
        radius * 0.5,
        cx,
        cy,
        radius * 1.4,
      );
      halo.addColorStop(0, "#559c8340");
      halo.addColorStop(1, "#559c8300");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);
      const sphere = ctx.createRadialGradient(
        cx - radius * 0.4,
        cy - radius * 0.4,
        0,
        cx,
        cy,
        radius * 1.1,
      );
      sphere.addColorStop(0, "#315e52");
      sphere.addColorStop(0.7, "#183f38");
      sphere.addColorStop(1, "#102f2b");
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = sphere;
      ctx.fill();
      ctx.strokeStyle = "#a5cfb83b";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.lineWidth = 0.6;
      const line = (points: Point[]) => {
        ctx.beginPath();
        let drawing = false;
        for (const p of points) {
          const v = project(p, rotation);
          if (v.z < 0) {
            drawing = false;
            continue;
          }
          const x = cx + v.x * radius,
            y = cy + v.y * radius;
          if (drawing) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
          drawing = true;
        }
        ctx.strokeStyle = "#a4c6b523";
        ctx.stroke();
      };
      for (let lat = -60; lat <= 60; lat += 30)
        line(Array.from({ length: 181 }, (_, i) => [i * 2 - 180, lat]));
      for (let lon = -180; lon < 180; lon += 30)
        line(Array.from({ length: 91 }, (_, i) => [lon, i * 2 - 90]));
      for (const p of dots) {
        const v = project(p, rotation);
        if (v.z < 0) continue;
        ctx.beginPath();
        ctx.arc(
          cx + v.x * radius,
          cy + v.y * radius,
          Math.max(0.65, 1.5 * v.z),
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = `rgba(180,217,181,${0.2 + 0.65 * v.z})`;
        ctx.fill();
      }
      const accent =
        active === "compare"
          ? "#e6bd76"
          : active === "prepare"
            ? "#87c4d0"
            : "#badd9b";
      hubs.forEach((hub, i) => {
        const a = project(hub, rotation),
          b = project(hubs[(i + 1) % hubs.length], rotation);
        if (a.z < 0.08) return;
        const ax = cx + a.x * radius,
          ay = cy + a.y * radius;
        ctx.beginPath();
        ctx.arc(ax, ay, 3, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ax, ay, 6, 0, Math.PI * 2);
        ctx.strokeStyle = accent + "55";
        ctx.lineWidth = 1;
        ctx.stroke();
        if (b.z < 0.08) return;
        const bx = cx + b.x * radius,
          by = cy + b.y * radius,
          qx = (ax + bx) / 2,
          qy = (ay + by) / 2 - radius * 0.35;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(qx, qy, bx, by);
        ctx.strokeStyle = accent + "60";
        ctx.lineWidth = 0.8;
        ctx.stroke();
        const t = (elapsed.current * 0.00007 + i * 0.19) % 1,
          x = (1 - t) ** 2 * ax + 2 * (1 - t) * t * qx + t * t * bx,
          y = (1 - t) ** 2 * ay + 2 * (1 - t) * t * qy + t * t * by;
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fillStyle = "#fff3cf";
        ctx.shadowColor = accent;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
      });
      if (running) frame = requestAnimationFrame(draw);
    }
    const resize = new ResizeObserver(() => {
      const rect = element.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const ratio = Math.min(devicePixelRatio, 2);
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (!running) draw(performance.now());
    });
    resize.observe(element);
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, [running, active]);
  return <canvas ref={canvas} className="map-globe" aria-hidden="true" />;
}
