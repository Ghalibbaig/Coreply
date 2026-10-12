import React from 'react';

type CardVariant = 'default' | 'raised' | 'outline' | 'ghost' | 'glass';
type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps {
  variant?:  CardVariant;
  padding?:  CardPadding;
  hoverable?: boolean;
  className?: string;
  onClick?:  React.MouseEventHandler<HTMLDivElement>;
  children:  React.ReactNode;
  as?: React.ElementType;
}

const variantClasses: Record<CardVariant, string> = {
  default: 'bg-white dark:bg-[#0D1117] border border-gray-200 dark:border-white/5 shadow-sm',
  raised:  'bg-white dark:bg-[#161b22] border border-gray-200 dark:border-white/8 shadow-lg dark:shadow-black/40',
  outline: 'bg-transparent border border-gray-200 dark:border-white/10',
  ghost:   'bg-transparent',
  glass:   'bg-white/5 border border-white/8 backdrop-blur-xl shadow-lg',
};

const paddingClasses: Record<CardPadding, string> = {
  none: '',
  sm:   'p-3',
  md:   'p-4 sm:p-5',
  lg:   'p-6 sm:p-8',
};

export const Card: React.FC<CardProps> = ({
  variant   = 'default',
  padding   = 'md',
  hoverable = false,
  className = '',
  onClick,
  children,
  as: Tag  = 'div',
}) => (
  <Tag
    onClick={onClick}
    className={[
      'rounded-2xl transition-all duration-200',
      variantClasses[variant],
      paddingClasses[padding],
      hoverable || onClick ? 'cursor-pointer hover:border-primary-500/30 hover:shadow-md hover:shadow-primary-500/10' : '',
      className,
    ].join(' ')}
  >
    {children}
  </Tag>
);

export default Card;
