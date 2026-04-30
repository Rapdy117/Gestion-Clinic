import { cn } from '../../lib/utils';
import { ButtonHTMLAttributes, forwardRef } from 'react';

/**
 * Button Component : Style Futuriste & Adaptabilité
 */
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'neon';
  size?: 'sm' | 'md' | 'lg' | 'xs';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    const variants = {
      primary: 'bg-blue-600 text-white hover:bg-blue-500 shadow-lg shadow-blue-900/40 uppercase tracking-widest font-bold border border-blue-400/20',
      secondary: 'bg-brand-secondary text-text-secondary hover:text-brand-accent border border-brand-border uppercase tracking-widest font-bold',
      ghost: 'bg-transparent text-text-secondary hover:text-text-primary hover:bg-brand-secondary/50 italic font-medium',
      danger: 'bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white border border-rose-500/20 uppercase tracking-widest font-bold',
      neon: 'bg-brand-accent text-[#020617] hover:brightness-110 shadow-[0_0_20px_var(--accent-glow)] uppercase tracking-widest font-black border-none',
    };

    const sizes = {
      xs: 'px-2 py-1 text-[8px]',
      sm: 'px-3 py-1.5 text-[9px]',
      md: 'px-5 py-2.5 text-[10px]',
      lg: 'px-8 py-3 text-xs',
    };

    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center rounded-lg transition-all duration-300 active:scale-95 disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
