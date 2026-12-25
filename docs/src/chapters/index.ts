import type { Look } from '../rings';
import { components } from './components';
import { colour } from './color';
import { guidelines } from './guidelines';
import { logo } from './logo';
import { motion } from './motion';
import { shape } from './shape';
import { type } from './typography';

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
