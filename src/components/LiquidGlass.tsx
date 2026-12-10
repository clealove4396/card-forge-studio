import React, { useRef } from 'react';
import { motion, type HTMLMotionProps } from 'motion/react';

export const IOS_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.78,
};

export const IOS_BOUNCY = {
  type: 'spring' as const,
  stiffness: 350,
  damping: 24,
  mass: 0.72,
};

export const IOS_SHEET = {
  type: 'spring' as const,
  stiffness: 330,
  damping: 30,
  mass: 0.88,
};

export const LiquidGlassSvgDefs: React.FC = () => (
  <svg
    width="0"
    height="0"
    style={{ position: 'absolute', pointerEvents: 'none' }}
    aria-hidden="true"
  >
    <defs>
      <filter id="liquid-glass-refract" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.015 0.015"
          numOctaves="2"
          seed="4"
          result="noise"
        />
        <feGaussianBlur in="noise" stdDeviation="1.2" result="softNoise" />
        <feDisplacementMap
          in="SourceGraphic"
          in2="softNoise"
          scale="8"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </defs>
  </svg>
);

interface GlassPanelProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  sheen?: boolean;
  className?: string;
}

export const GlassPanel: React.FC<GlassPanelProps> = ({
  children,
  sheen = true,
  className = '',
  onMouseMove,
  ...rest
}) => {
  const ref = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (sheen && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      ref.current.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      ref.current.style.setProperty('--my', `${e.clientY - rect.top}px`);
    }
    onMouseMove?.(e);
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      className={`liquid-glass ${sheen ? 'liquid-sheen' : ''} ${className}`}
      {...rest}
    >
      {children}
    </motion.div>
  );
};

interface GlassButtonProps extends HTMLMotionProps<'button'> {
  children: React.ReactNode;
  variant?: 'default' | 'primary' | 'danger' | 'ghost';
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

export const GlassButton: React.FC<GlassButtonProps> = ({
  children,
  variant = 'default',
  size = 'sm',
  className = '',
  ...rest
}) => {
  const sizeCls =
    size === 'xs'
      ? 'px-2.5 py-1 text-xs rounded-full gap-1'
      : size === 'md'
        ? 'px-4 py-2 text-sm rounded-2xl gap-2'
        : 'px-3.5 py-1.5 text-xs rounded-full gap-1.5';

  const variantCls =
    variant === 'primary'
      ? 'liquid-btn-primary'
      : variant === 'danger'
        ? 'bg-rose-500/20 text-rose-400 border border-rose-400/25 hover:bg-rose-500/30'
        : variant === 'ghost'
          ? 'opacity-75 hover:opacity-100 hover:bg-white/10'
          : 'liquid-pill';

  return (
    <motion.button
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.95 }}
      transition={IOS_SPRING}
      className={`inline-flex items-center justify-center font-medium cursor-pointer select-none disabled:opacity-40 disabled:pointer-events-none ${sizeCls} ${variantCls} ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  );
};
