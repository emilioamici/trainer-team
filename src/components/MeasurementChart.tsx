import { fmtDay } from '../lib/dates'
import { chartGeometry, fmtNumber, type Series } from '../lib/measurements'

const W = 300, H = 104, PAD = { l: 8, r: 8, t: 10, b: 22 }

/** Grafico a linee di una serie di misurazioni (SVG, nessuna libreria): punti, linea, area e, sotto, la data della prima e dell'ultima. */
export function MeasurementChart({ series }: { series: Series }) {
  const g = chartGeometry(series.points, W, H, PAD)
  const first = series.points[0], last = series.latest
  const summary = `${series.label}: ${fmtNumber(first.value, series.decimals)} ${series.unit} → ${fmtNumber(last.value, series.decimals)} ${series.unit}`
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-primary" role="img" aria-label={summary} preserveAspectRatio="none" style={{ height: 104 }}>
      <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke="currentColor" strokeOpacity={0.18} />
      {g.area && <path d={g.area} fill="currentColor" fillOpacity={0.1} />}
      {g.points.length > 1 && <path d={g.path} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
      {g.points.map((p, i) => (
        <circle key={p.m.id} cx={p.x} cy={p.y} r={i === g.points.length - 1 ? 4 : 2.6} fill={i === g.points.length - 1 ? 'currentColor' : 'rgb(var(--surface))'} stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke">
          <title>{`${fmtDay(p.m.date, { day: 'numeric', month: 'short', year: 'numeric' })}: ${fmtNumber(p.m.value, series.decimals)} ${series.unit}`}</title>
        </circle>
      ))}
      <text x={PAD.l} y={H - 6} fontSize={10} fill="currentColor" fillOpacity={0.6} textAnchor="start">{fmtDay(first.date, { day: 'numeric', month: 'short' })}</text>
      {series.points.length > 1 && <text x={W - PAD.r} y={H - 6} fontSize={10} fill="currentColor" fillOpacity={0.6} textAnchor="end">{fmtDay(last.date, { day: 'numeric', month: 'short' })}</text>}
    </svg>
  )
}
