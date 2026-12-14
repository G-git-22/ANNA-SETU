import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { usePreferences } from './PreferencesProvider';

export function Reveal({ children, className = '', delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const systemReduced = useReducedMotion();
  const { reducedMotion } = usePreferences();
  const reduce = systemReduced || reducedMotion;
  return <motion.div className={className} initial={reduce ? false : { opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.12 }} transition={{ duration: reduce ? 0 : 0.6, delay, ease: [0.16, 1, 0.3, 1] }}>{children}</motion.div>;
}
