import { useTheme } from './ThemeProvider';
import { motion } from 'motion/react';

/**
 * AnimatedBackground : Fond technique discret
 */
export const AnimatedBackground = () => {
  const { theme } = useTheme();

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div
        className="absolute inset-0 transition-colors duration-700"
        style={{
          background:
            theme === 'dark'
              ? 'linear-gradient(145deg, #0c1222 0%, #0a0f1a 45%, #0b1120 100%)'
              : 'linear-gradient(145deg, #f1f5f9 0%, #f8fafc 50%, #f1f5f9 100%)',
        }}
      />

      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{
          opacity: theme === 'dark' ? 0.32 : 0.08,
          backgroundImage: `
            linear-gradient(to right, ${theme === 'dark' ? '#1e293b' : '#cbd5e1'} 1px, transparent 1px),
            linear-gradient(to bottom, ${theme === 'dark' ? '#1e293b' : '#cbd5e1'} 1px, transparent 1px)
          `,
          backgroundSize: '40px 40px',
          maskImage: 'radial-gradient(ellipse 120% 100% at 50% 45%, black 0%, black 55%, transparent 100%)',
        }}
      />

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: theme === 'dark' ? 0.03 : 0.05 }}
        className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]"
      />

      <motion.div
        animate={{
          x: [0, 100, 0],
          y: [0, 50, 0],
          scale: [1, 1.2, 1],
        }}
        transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
        className="absolute right-[-5%] top-[-10%] h-[40%] w-[40%] rounded-full bg-blue-500/10 blur-[120px]"
      />

      <motion.div
        animate={{
          x: [0, -80, 0],
          y: [0, 100, 0],
          scale: [1, 1.1, 1],
        }}
        transition={{ duration: 25, repeat: Infinity, ease: 'linear' }}
        className="absolute bottom-[-10%] left-[-5%] h-[30%] w-[30%] rounded-full bg-cyan-500/5 blur-[100px]"
      />

      {theme === 'dark' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.07]">
          {[1, 2, 3].map((i) => (
            <motion.div
              key={i}
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 2, opacity: [0, 0.5, 0] }}
              transition={{ duration: 8, delay: i * 2, repeat: Infinity, ease: 'easeOut' }}
              className="absolute h-[400px] w-[400px] rounded-full border border-brand-accent/20"
            />
          ))}
        </div>
      )}
    </div>
  );
};
