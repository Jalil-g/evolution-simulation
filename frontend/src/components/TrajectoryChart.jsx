import { useEffect, useId, useMemo, useRef, useState } from 'react';

const M = { top: 12, right: 16, bottom: 36, left: 56 };

/** Track the rendered width so labels keep their real pixel size at any width. */
function useWidth(ref, fallback) {
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

function niceTicks(max, count) {
  if (max <= 0) return [0];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const ticks = [];
  for (let v = 0; v <= max + 1e-9; v += step) ticks.push(Math.round(v));
  return ticks;
}

/**
 * Allele frequency over generations, one line per SNP.
 * `selected` is drawn on top in the highlight colour; `focused` (from the
 * table) is drawn emphasised too.
 */
export default function TrajectoryChart({ generations, trajectory, loci, selected, focused }) {
  const finals = trajectory[trajectory.length - 1];
  const svgRef = useRef(null);
  const W = useWidth(svgRef, 720);
  const H = W < 520 ? 220 : 300;
  const IW = W - M.left - M.right;
  const IH = H - M.top - M.bottom;
  const titleId = useId();
  const descId = useId();
  const maxGen = generations[generations.length - 1] || 1;
  const x = (g) => M.left + (g / maxGen) * IW;
  const y = (f) => M.top + (1 - f) * IH;

  const paths = useMemo(
    () =>
      loci.map((_, j) =>
        generations.map((g, t) => `${t ? 'L' : 'M'}${x(g).toFixed(1)},${y(trajectory[t][j]).toFixed(1)}`).join(''),
      ),
    // x and y depend only on maxGen (from generations) and the measured size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [generations, trajectory, loci, W, H],
  );

  const xTicks = niceTicks(maxGen, W < 520 ? 3 : 5);
  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const emphasis = [focused, selected].filter((v, i, a) => v != null && a.indexOf(v) === i);
  const selectedId = selected != null ? loci[selected]?.id : null;

  return (
    <svg
      ref={svgRef}
      className="chart"
      width="100%"
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-labelledby={`${titleId} ${descId}`}
      preserveAspectRatio="xMidYMid meet"
    >
      <title id={titleId}>ALT allele frequency by generation</title>
      <desc id={descId}>
        {`${loci.length} SNPs over ${maxGen} generations.`}
        {selectedId ? ` ${selectedId}, the SNP under selection, is highlighted.` : ''}
        {' The table below lists every SNP’s start and final frequency.'}
      </desc>

      <g className="chart-grid" aria-hidden="true">
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} />
            <text x={M.left - 8} y={y(v)} dy="0.32em" textAnchor="end">
              {v === 0 || v === 1 ? v : v.toFixed(2)}
            </text>
          </g>
        ))}
        {xTicks.map((g) => (
          <text key={g} x={x(g)} y={H - M.bottom + 18} textAnchor="middle">
            {g.toLocaleString()}
          </text>
        ))}
        <text className="chart-axis-label" x={M.left + IW / 2} y={H - 2} textAnchor="middle">
          Generation
        </text>
        <text
          className="chart-axis-label"
          transform={`translate(12 ${M.top + IH / 2}) rotate(-90)`}
          textAnchor="middle"
        >
          ALT allele frequency
        </text>
      </g>

      <g className="chart-lines" aria-hidden="true">
        {paths.map((d, j) =>
          emphasis.includes(j) ? null : (
            <path key={j} d={d} data-end={finals[j] >= 1 ? 'fixed' : finals[j] <= 0 ? 'lost' : undefined} />
          ),
        )}
      </g>
      {emphasis.map((j) => (
        <path
          key={`e${j}`}
          d={paths[j]}
          className={j === selected ? 'chart-line-selected' : 'chart-line-focused'}
          aria-hidden="true"
        />
      ))}
    </svg>
  );
}
