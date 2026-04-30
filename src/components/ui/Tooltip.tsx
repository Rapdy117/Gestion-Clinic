import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

interface TooltipProps {
  children: React.ReactNode;
  content: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
  disabled?: boolean;
  key?: React.Key;
}

/**
 * Tooltip (Flyover) component for clickable elements
 */
export const Tooltip = ({ children, content, position = 'top', className, disabled = false }: TooltipProps) => {
  const [isVisible, setIsVisible] = useState(false);

  const positions = {
    top: '-top-8 left-1/2 -translate-x-1/2',
    bottom: '-bottom-8 left-1/2 -translate-x-1/2',
    left: 'top-1/2 -right-2 translate-x-full -translate-y-1/2',
    right: 'top-1/2 -left-2 -translate-x-full -translate-y-1/2',
  };

  return (
    <div 
      className={cn("relative inline-block", className)}
      onMouseEnter={() => !disabled && setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
    >
      {children}
      <AnimatePresence>
        {isVisible && !disabled && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 5 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 5 }}
            className={cn(
              "absolute z-50 px-2 py-1 bg-slate-900 border border-blue-500/30 rounded shadow-lg text-[9px] font-bold text-blue-400 uppercase tracking-widest pointer-events-none whitespace-nowrap",
              positions[position]
            )}
          >
            {content}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
