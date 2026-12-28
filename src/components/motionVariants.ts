import type { Transition, Variants } from 'motion/react';

export const MOTION_EASE = [0.16, 1, 0.3, 1] as const;

export const TAB_SPRING: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 34,
};

export const SLOT_SPRING: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 28,
  mass: 0.7,
};

export const CARD_HOVER_SHADOW =
  '0 10px 24px -10px rgba(20, 83, 67, 0.24), 0 4px 10px -4px rgba(15, 23, 42, 0.09)';

export const EMPTY_SLOT_HOVER_SHADOW =
  '0 6px 14px -6px rgba(20, 83, 67, 0.18)';

export const viewPanelVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 12,
    scale: 0.992,
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.24,
      ease: MOTION_EASE,
      when: 'beforeChildren',
    },
  },
  exit: {
    opacity: 0,
    y: -8,
    scale: 0.995,
    transition: {
      duration: 0.14,
      ease: MOTION_EASE,
    },
  },
};

export const gridContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.02,
    },
  },
};

export const gridCardVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 14,
    scale: 0.965,
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.26,
      ease: MOTION_EASE,
    },
  },
};

export const tableBodyVariants: Variants = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.026,
      delayChildren: 0.02,
    },
  },
};

export const timetableBodyVariants: Variants = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

export const timetableRowVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 10,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.22,
      ease: MOTION_EASE,
      staggerChildren: 0.015,
    },
  },
};

export const tableRowVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 8,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.2,
      ease: MOTION_EASE,
    },
  },
};

export const tableRowSlideVariants: Variants = {
  hidden: {
    opacity: 0,
    x: -8,
  },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.19,
      ease: MOTION_EASE,
    },
  },
};

export const gridCellVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 10,
    scale: 0.94,
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.22,
      ease: MOTION_EASE,
    },
  },
};

export const compactCellVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 6,
    scale: 0.94,
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.18,
      ease: MOTION_EASE,
    },
  },
};
