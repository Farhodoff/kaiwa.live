import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

type PrimaryActionVariant = 'primary' | 'secondary' | 'outline' | 'danger';
type PrimaryActionSize = 'md' | 'lg';

export interface PrimaryActionProps {
  children: React.ReactNode;
  to?: string;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  variant?: PrimaryActionVariant;
  size?: PrimaryActionSize;
  fullWidthOnMobile?: boolean;
  type?: 'button' | 'submit' | 'reset';
  className?: string;
  ariaLabel?: string;
}

const variantToButtonVariant: Record<
  PrimaryActionVariant,
  'default' | 'secondary' | 'outline' | 'destructive'
> = {
  primary: 'default',
  secondary: 'secondary',
  outline: 'outline',
  danger: 'destructive',
};

/**
 * Primary call-to-action button or router link with guaranteed >= 44px touch target.
 */
export function PrimaryAction({
  children,
  to,
  onClick,
  icon,
  trailingIcon,
  loading = false,
  disabled = false,
  variant = 'primary',
  size = 'lg',
  fullWidthOnMobile = true,
  type = 'button',
  className,
  ariaLabel,
}: PrimaryActionProps) {
  const buttonVariant = variantToButtonVariant[variant];
  const sizeClasses = size === 'lg' ? 'min-h-12 px-6 text-sm font-semibold' : 'min-h-11 px-4';
  const layoutClasses = fullWidthOnMobile ? 'w-full sm:w-auto' : '';
  const content = (
    <>
      {loading ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : (
        icon && (
          <span className="inline-flex shrink-0 items-center" aria-hidden="true">
            {icon}
          </span>
        )
      )}
      <span className="min-w-0 truncate">{children}</span>
      {!loading && trailingIcon && (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {trailingIcon}
        </span>
      )}
    </>
  );

  if (to && !disabled && !loading) {
    return (
      <Button
        asChild
        variant={buttonVariant}
        className={cn('rounded-md', sizeClasses, layoutClasses, className)}
      >
        <Link to={to} aria-label={ariaLabel}>
          {content}
        </Link>
      </Button>
    );
  }

  return (
    <Button
      type={type}
      variant={buttonVariant}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-label={ariaLabel}
      onClick={onClick}
      className={cn('rounded-md', sizeClasses, layoutClasses, className)}
    >
      {content}
    </Button>
  );
}
