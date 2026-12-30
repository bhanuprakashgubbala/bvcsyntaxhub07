'use client';

import { useState } from 'react';

export function SkillRadarChart({
  data = [
    { label: 'Algorithms', value: 82 },
    { label: 'Data Structs', value: 76 },
    { label: 'Python', value: 92 },
    { label: 'C / C++', value: 84 },
    { label: 'Java', value: 68 },
    { label: 'Labs', value: 88 },
  ],
  size = 240,
}) {
  const [hovered, setHovered] = useState(null);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.33;
  const levels = [0.25, 0.5, 0.75, 1];
  const n = data.length;
  const angleFor = (i) => (Math.PI * 2 * i) / n - Math.PI / 2;
  const pointFor = (i, r) => ({
    x: cx + Math.cos(angleFor(i)) * r,
    y: cy + Math.sin(angleFor(i)) * r,
  });

  const polygonPoints = data
    .map((d, i) => {
      const p = pointFor(i, (Math.max(0, Math.min(100, d.value)) / 100) * radius);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible select-none">
        {levels.map((lvl) => {
          const pts = data.map((_, i) => {
            const p = pointFor(i, radius * lvl);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon key={lvl} points={pts} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1" strokeDasharray={lvl === 0.5 ? '3 3' : undefined} />
          );
        })}
        {data.map((_, i) => {
          const p = pointFor(i, radius);
          return <line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke="rgba(255,255,255,0.14)" strokeWidth="1" />;
        })}
        <polygon points={polygonPoints} fill="rgba(212,238,55,0.22)" stroke="#D4EE37" strokeWidth="2" strokeLinejoin="round" />
        {data.map((d, i) => {
          const vp = pointFor(i, (Math.max(0, Math.min(100, d.value)) / 100) * radius);
          const lp = pointFor(i, radius + 24);
          const isActive = hovered === i;
          return (
            <g key={d.label} onMouseEnter={() => setHovered(i)} onMouseLeave={() => setHovered(null)} className="cursor-pointer">
              {isActive && <circle cx={vp.x} cy={vp.y} r="10" fill="rgba(212,238,55,0.24)" />}
              <circle cx={vp.x} cy={vp.y} r={isActive ? 5.5 : 4} fill={isActive ? '#D4EE37' : '#22A055'} stroke="#FFFFFF" strokeWidth="1.5" />
              <text x={lp.x} y={lp.y} textAnchor="middle" dominantBaseline="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" fontWeight={isActive ? '700' : '500'} fill={isActive ? '#D4EE37' : 'rgba(255,255,255,0.82)'}>
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="h-6 flex items-center justify-center">
        {hovered !== null ? (
          <span className="text-[11px] font-mono font-semibold px-3 py-0.5 rounded-full bg-white/12 text-[#D4EE37] border border-[#D4EE37]/40">
            {data[hovered].label}: {data[hovered].value}%
          </span>
        ) : (
          <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-white/50">Hover vertices</span>
        )}
      </div>
    </div>
  );
}

export function MasteryArcGauge({ value = 0, max = 100, label = 'Progress', centerValue, subText, size = 180 }) {
  const pct = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const strokeWidth = 10;
  const r = (size - strokeWidth * 2) / 2;
  const circumference = Math.PI * r;
  const dashOffset = circumference * (1 - pct);
  const gradId = `atlasArc_${label.replace(/\W/g, '')}`;

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size * 0.62} viewBox={`0 0 ${size} ${size * 0.62}`} className="overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22A055" />
            <stop offset="100%" stopColor="#D4EE37" />
          </linearGradient>
        </defs>
        <path d={`M ${strokeWidth} ${size / 2} A ${r} ${r} 0 0 1 ${size - strokeWidth} ${size / 2}`} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth={strokeWidth} strokeLinecap="round" />
        <path
          d={`M ${strokeWidth} ${size / 2} A ${r} ${r} 0 0 1 ${size - strokeWidth} ${size / 2}`}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
        <text x={size / 2} y={size * 0.41} textAnchor="middle" fontSize="34" fontWeight="800" fill="#FFFFFF">
          {centerValue ?? `${Math.round(pct * 100)}%`}
        </text>
        <text x={size / 2} y={size * 0.56} textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="1.6" fill="rgba(255,255,255,0.68)">
          {label.toUpperCase()}
        </text>
      </svg>
      {subText && <p className="text-xs font-mono text-white/65 mt-1">{subText}</p>}
    </div>
  );
}

export function ActivitySplineChart({
  series = [
    { label: 'Mon', value: 24 },
    { label: 'Tue', value: 42 },
    { label: 'Wed', value: 35 },
    { label: 'Thu', value: 68 },
    { label: 'Fri', value: 54 },
    { label: 'Sat', value: 78 },
    { label: 'Sun', value: 91 },
  ],
  height = 152,
}) {
  const [active, setActive] = useState(series.length - 1);
  const w = 360;
  const padX = 20;
  const padTop = 20;
  const padBottom = 26;
  const chartW = w - padX * 2;
  const chartH = height - padTop - padBottom;
  const maxVal = Math.max(10, ...series.map((s) => s.value));
  const coords = series.map((s, i) => ({
    ...s,
    x: padX + (series.length > 1 ? (i / (series.length - 1)) * chartW : chartW / 2),
    y: padTop + chartH - (s.value / maxVal) * chartH,
  }));

  let lineD = '';
  coords.forEach((p, i) => {
    if (i === 0) lineD = `M ${p.x} ${p.y}`;
    else {
      const prev = coords[i - 1];
      lineD += ` C ${prev.x + (p.x - prev.x) * 0.45} ${prev.y}, ${prev.x + (p.x - prev.x) * 0.55} ${p.y}, ${p.x} ${p.y}`;
    }
  });
  const areaD = `${lineD} L ${coords[coords.length - 1].x} ${height - padBottom} L ${coords[0].x} ${height - padBottom} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="w-full h-auto overflow-visible">
      <defs>
        <linearGradient id="atlasSplineFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22A055" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#22A055" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((t) => (
        <line key={t} x1={padX} y1={padTop + chartH * t} x2={w - padX} y2={padTop + chartH * t} stroke="rgba(255,255,255,0.12)" strokeWidth="1" strokeDasharray="3 4" />
      ))}
      <path d={areaD} fill="url(#atlasSplineFill)" />
      <path d={lineD} fill="none" stroke="#D4EE37" strokeWidth="2.4" strokeLinecap="round" />
      {coords.map((p, i) => {
        const isSel = active === i;
        return (
          <g key={p.label} onMouseEnter={() => setActive(i)} className="cursor-pointer">
            <circle cx={p.x} cy={p.y} r={isSel ? 5.5 : 3.5} fill={isSel ? '#D4EE37' : '#22A055'} stroke="#0B1014" strokeWidth="1.5" />
            {isSel && (
              <g transform={`translate(${p.x}, ${Math.max(10, p.y - 17)})`}>
                <rect x="-18" y="-10" width="36" height="17" rx="8" fill="#FFFFFF" />
                <text textAnchor="middle" y="2" fontSize="9" fontFamily="JetBrains Mono, monospace" fontWeight="700" fill="#0B1014">{p.value}</text>
              </g>
            )}
            <text x={p.x} y={height - 8} textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" fill={isSel ? '#D4EE37' : 'rgba(255,255,255,0.6)'} fontWeight={isSel ? '700' : '400'}>
              {p.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function CompilerConstellation() {
  const nodes = [
    { name: 'Default', x: 60, y: 38, ms: '42ms', tag: 'Cluster' },
    { name: 'Local', x: 240, y: 38, ms: '18ms', tag: 'Sandbox' },
    { name: 'CE.Judge0', x: 38, y: 112, ms: '95ms', tag: 'Open' },
    { name: 'Codapi', x: 262, y: 112, ms: '74ms', tag: 'Box' },
    { name: 'OnlineComp', x: 88, y: 170, ms: '61ms', tag: 'Cloud' },
    { name: 'JDoodle', x: 218, y: 170, ms: '88ms', tag: 'API' },
  ];
  const [selected, setSelected] = useState(0);
  const center = { x: 150, y: 102 };

  return (
    <div className="flex flex-col items-center w-full">
      <svg viewBox="0 0 300 200" className="w-full max-w-[280px] h-auto overflow-visible">
        {nodes.map((node, i) => (
          <line key={node.name} x1={center.x} y1={center.y} x2={node.x} y2={node.y} stroke={selected === i ? '#D4EE37' : 'rgba(255,255,255,0.28)'} strokeWidth={selected === i ? 2 : 1.2} className="atlas-signal" />
        ))}
        <circle cx={center.x} cy={center.y} r="23" fill="rgba(11,16,20,0.9)" stroke="#D4EE37" strokeWidth="1.8" />
        <text x={center.x} y={center.y - 2} textAnchor="middle" fontSize="8" fontFamily="JetBrains Mono, monospace" fontWeight="700" fill="#D4EE37">ROUTER</text>
        <text x={center.x} y={center.y + 9} textAnchor="middle" fontSize="6.5" fontFamily="JetBrains Mono, monospace" fill="#FFFFFF">6 NODES</text>
        {nodes.map((node, i) => {
          const isSel = selected === i;
          return (
            <g key={node.name} onMouseEnter={() => setSelected(i)} onClick={() => setSelected(i)} className="cursor-pointer">
              <circle cx={node.x} cy={node.y} r={isSel ? 11.5 : 8} fill={isSel ? '#22A055' : 'rgba(255,255,255,0.12)'} stroke={isSel ? '#D4EE37' : 'rgba(255,255,255,0.5)'} strokeWidth="1.5" />
              <text x={node.x} y={node.y + 21} textAnchor="middle" fontSize="8.5" fontFamily="JetBrains Mono, monospace" fill={isSel ? '#D4EE37' : 'rgba(255,255,255,0.75)'} fontWeight={isSel ? '700' : '400'}>{node.name}</text>
            </g>
          );
        })}
      </svg>
      <div className="mt-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[10px] font-mono text-white flex items-center gap-2">
        <span className="w-1.5 h-1.5 rounded-full bg-[#22A055]" />
        <span className="text-[#D4EE37] font-bold">{nodes[selected].name}</span>
        <span>• {nodes[selected].tag} • ~{nodes[selected].ms}</span>
      </div>
    </div>
  );
}

export function SensoryPips({ level = 2, max = 5, tone = 'emerald' }) {
  const fill = tone === 'lime' ? 'bg-[#D4EE37]' : tone === 'amber' ? 'bg-amber-400' : tone === 'rose' ? 'bg-rose-400' : 'bg-[#22A055]';
  return (
    <div className="inline-flex items-center gap-1">
      {Array.from({ length: max }).map((_, i) => (
        <span key={i} className={`w-2 h-2 rounded-full ${i < level ? fill : 'bg-white/18'}`} />
      ))}
    </div>
  );
}

export function SectionBarChart({ items = [], emptyText = 'No section data yet.' }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <p className="text-xs text-white/55 py-6 text-center font-mono">{emptyText}</p>;
  return (
    <div className="space-y-3.5">
      {items.map((item, idx) => {
        const pct = Math.max(4, Math.round((item.value / max) * 100));
        return (
          <div key={item.label + idx} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white flex items-center gap-2">
                <span className="font-mono text-[10px] text-[#D4EE37]">0{idx + 1}</span>
                {item.label}
              </span>
              <span className="font-mono font-bold text-white/85">{item.value} {item.unit || ''}</span>
            </div>
            <div className="h-2 w-full bg-white/12 rounded-full overflow-hidden">
              <div className="h-full rounded-full atlas-bar-grow bg-gradient-to-r from-[#22A055] to-[#D4EE37]" style={{ width: `${pct}%`, animationDelay: `${idx * 80}ms` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function EvaluationFunnel({ pending = 0, evaluated = 0, activeTasks = 0 }) {
  const total = Math.max(1, pending + evaluated);
  const stages = [
    { label: 'Active Tasks', value: activeTasks, pct: Math.min(100, Math.max(12, activeTasks * 20)), color: 'from-[#22A055] to-[#34D399]' },
    { label: 'Pending Review', value: pending, pct: Math.min(100, Math.max(10, Math.round((pending / total) * 100))), color: 'from-[#D4EE37] to-amber-400' },
    { label: 'Evaluated', value: evaluated, pct: Math.min(100, Math.max(10, Math.round((evaluated / total) * 100))), color: 'from-cyan-400 to-[#22A055]' },
  ];

  return (
    <div className="space-y-4">
      {stages.map((s, idx) => (
        <div key={s.label} className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/70">{s.label}</span>
            <span className="text-2xl font-extrabold text-white leading-none">{s.value}</span>
          </div>
          <div className="h-2.5 w-full bg-white/12 rounded-full overflow-hidden p-0.5">
            <div className={`h-full rounded-full bg-gradient-to-r ${s.color} atlas-bar-grow`} style={{ width: `${s.pct}%`, animationDelay: `${idx * 100}ms` }} />
          </div>
        </div>
      ))}
    </div>
  );
}
