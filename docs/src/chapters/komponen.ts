import type { Chapter, Section } from '.';

// One file per component, in the order of its number.
const files = import.meta.glob<{ order: number; section: Section }>('./komponen/*.ts', { eager: true });

export const components: Chapter = {
  id: 'komponen',
  title: 'Komponen',
  note: 'Dibangun dari semua token tadi. Satu file CSS per komponen, tanpa JavaScript.',
  look: 'button',
  sections: Object.values(files)
    .sort((a, b) => a.order - b.order)
    .map(({ section }) => section),
};
