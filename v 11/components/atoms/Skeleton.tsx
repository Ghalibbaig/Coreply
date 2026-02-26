import React from 'react';

type SkeletonVariant = 'text' | 'circle' | 'rect' | 'card' | 'avatar' | 'badge';

export interface SkeletonProps {
  variant?:  SkeletonVariant;
  width?:    string | number;
  height?:   string | number;
  className?: string;
  lines?:    number;   // for 'text' variant — number of lines
  animated?: boolean;
}

const base = 'bg-white/[0.06] rounded overflow-hidden relative';

const shimmer = `
  before:absolute before:inset-0
  before:bg-gradient-to-r before:from-transparent before:via-white/[0.04] before:to-transparent
  before:animate-[shimmer_1.6s_infinite]
`;

export const Skeleton: React.FC<SkeletonProps> = ({
  variant   = 'rect',
  width,
  height,
  className = '',
  lines     = 3,
  animated  = true,
}) => {
  const animClass = animated ? shimmer : '';
  const style: React.CSSProperties = {};
  if (width)  style.width  = typeof width  === 'number' ? `${width}px`  : width;
  if (height) style.height = typeof height === 'number' ? `${height}px` : height;

  if (variant === 'text') {
    return (
      <div className={`flex flex-col gap-2 ${className}`}>
        {Array.from({ length: lines }).map((_, i) => (
          <div
            key={i}
            style={{ width: i === lines - 1 ? '65%' : '100%', height: '12px' }}
            className={`${base} rounded-full ${animClass}`}
          />
        ))}
      </div>
    );
  }

  if (variant === 'circle' || variant === 'avatar') {
    const sz = width || height || (variant === 'avatar' ? 40 : 32);
    return (
      <div
        style={{ width: sz, height: sz }}
        className={`${base} rounded-full ${animClass} ${className}`}
      />
    );
  }

  if (variant === 'badge') {
    return (
      <div
        style={{ width: width || 64, height: height || 20 }}
        className={`${base} rounded-xl ${animClass} ${className}`}
      />
    );
  }

  if (variant === 'card') {
    return (
      <div className={`${base} rounded-2xl p-4 flex flex-col gap-3 ${animClass} ${className}`} style={style}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-white/5" />
          <div className="flex-1 flex flex-col gap-2">
            <div className="h-3 rounded-full bg-white/5 w-3/4" />
            <div className="h-2.5 rounded-full bg-white/5 w-1/2" />
          </div>
        </div>
        <div className="h-2 rounded-full bg-white/5" />
        <div className="h-2 rounded-full bg-white/5 w-5/6" />
        <div className="h-2 rounded-full bg-white/5 w-2/3" />
      </div>
    );
  }

  // rect (default)
  return (
    <div
      style={style}
      className={`${base} ${animClass} ${className}`}
    />
  );
};

/** Convenience: a row with avatar + text lines */
export const SkeletonRow: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`flex items-center gap-3 ${className}`}>
    <Skeleton variant="avatar" width={40} height={40} />
    <div className="flex-1">
      <Skeleton variant="text" lines={2} />
    </div>
  </div>
);

/** Convenience: a list of skeleton rows */
export const SkeletonList: React.FC<{ count?: number; className?: string }> = ({ count = 5, className = '' }) => (
  <div className={`flex flex-col gap-4 ${className}`}>
    {Array.from({ length: count }).map((_, i) => (
      <SkeletonRow key={i} />
    ))}
  </div>
);

export default Skeleton;
