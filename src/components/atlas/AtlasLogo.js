'use client';

export default function AtlasLogo({ size = 'md', showSub = false, label = 'BVC SYNTAX HUB', subLabel = 'Autonomous' }) {
  const dims = size === 'sm' ? 'w-8 h-8 rounded-full' : size === 'lg' ? 'w-12 h-12 rounded-2xl' : 'w-9 h-9 rounded-full';

  return (
    <div className="flex items-center gap-2.5 min-w-0 select-none">
      <div className={`${dims} bg-white/15 backdrop-blur-md border border-white/30 p-1 flex items-center justify-center shrink-0 shadow-lg`}>
        <img
          src="/bvc-logo.png"
          alt="BVCEC Logo"
          className="w-full h-full object-contain drop-shadow"
        />
      </div>
      {(label || showSub) && (
        <div className="min-w-0 leading-tight">
          {label && (
            <div className="text-sm font-bold text-white tracking-tight truncate drop-shadow-sm">
              {label}
            </div>
          )}
          {showSub && (
            <div className="text-[10px] font-mono text-white/75 truncate uppercase tracking-wider">
              {subLabel}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
