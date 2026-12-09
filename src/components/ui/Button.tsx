import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  icon?: ReactNode
  fullWidth?: boolean
  size?: 'md' | 'lg'
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-brand text-brand-ink shadow-[0_8px_20px_-10px_var(--brand)] hover:brightness-110 active:brightness-95 disabled:opacity-45 disabled:shadow-none',
  secondary:
    'border border-line bg-surface text-ink hover:border-brand/50 hover:bg-brand-soft/50 disabled:opacity-45',
  ghost: 'text-brand hover:bg-brand-soft disabled:opacity-45',
  danger: 'border border-danger/30 bg-danger-soft text-danger hover:brightness-95 disabled:opacity-45',
}

export function Button({
  variant = 'primary',
  icon,
  fullWidth = false,
  size = 'md',
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  const height = size === 'lg' ? 'min-h-14 px-5 text-base' : 'min-h-12 px-4 text-sm'

  return (
    <button
      type={type}
      className={`inline-flex min-w-12 items-center justify-center gap-2 rounded-xl font-semibold transition-[filter,background-color,border-color] duration-150 ${height} ${VARIANTS[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {icon}
      {children}
    </button>
  )
}
