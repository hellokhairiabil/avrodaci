import type { Chapter, Section } from '.';

// One file per component, in the order of its number.
const files = import.meta.glob<{ order: number; section: Section }>('./components/*.ts', { eager: true });

export const components: Chapter = {
  id: 'components',
  title: 'Components',
  note: 'Dibangun dari semua token tadi. Satu file CSS per component, dan cuma Tooltip yang butuh sedikit JavaScript.',
  look: 'button',
  sections: Object.values(files)
    .sort((a, b) => a.order - b.order)
    .map(({ section }) => section),
};
