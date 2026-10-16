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
  default: 'bg-surface border border-border-default shadow-elev-1',
  raised:  'bg-surface-raised border border-border-default shadow-elev-2',
  outline: 'bg-transparent border border-border-strong',
  ghost:   'bg-transparent',
  glass:   'bg-surface/90 border border-border-default shadow-elev-2',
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
      'rounded-xl transition-colors duration-150',
      variantClasses[variant],
      paddingClasses[padding],
      hoverable || onClick ? 'cursor-pointer hover:border-primary-500/30 hover:shadow-elev-2' : '',
      className,
    ].join(' ')}
  >
    {children}
  </Tag>
);

export default Card;
