import type { Look } from '../rings';
import { components } from './komponen';
import { colour } from './warna';
import { guidelines } from './aturan';
import { logo } from './logo';
import { motion } from './gerak';
import { shape } from './bentuk';
import { type } from './tipografi';

export interface Section {
  id: string;
  title: string;
  note: string;
  /** Other words people may type to find this. */
  words?: string;
  body: string;
  start?: (root: HTMLElement) => void;
}

export interface Chapter {
  id: string;
  title: string;
  note: string;
  look: Look;
  sections: Section[];
}

export const chapters: Chapter[] = [logo, colour, type, shape, motion, components, guidelines];
