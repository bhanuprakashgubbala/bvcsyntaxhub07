'use client';

export default function AtlasBackdrop({ image = '/showcase/campus.jpg', blur = 'md', dim = 0.72 }) {
  const blurCls = blur === 'lg' ? 'blur-[10px]' : blur === 'sm' ? 'blur-[3px]' : blur === 'none' ? '' : 'blur-[6px]';
  return (
    <div aria-hidden="true" className="atlas-backdrop fixed inset-0 z-0 pointer-events-none overflow-hidden print:hidden transform-gpu">
      <img
        src={image}
        alt=""
        decoding="async"
        className={`w-full h-full object-cover object-center scale-105 transform-gpu will-change-transform ${blurCls}`}
      />
      <div
        className="absolute inset-0"
        style={{ background: `rgba(8, 13, 17, ${dim})` }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 18% 0%, rgba(212,238,55,0.08) 0%, transparent 45%), radial-gradient(circle at 82% 8%, rgba(34,160,85,0.12) 0%, transparent 50%)',
        }}
      />
      {/* Top lime accent hairline */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#D4EE37]/80 via-[#22A055]/60 to-transparent" />
    </div>
  );
}
