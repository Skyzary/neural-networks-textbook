import { Lecture } from '../types/textbook';
import { SECTIONS } from './sections';
import { LECTURES_1_TO_5 } from './lectures1to5';
import { LECTURES_6_TO_10 } from './lectures6to10';
import { LECTURES_11_TO_15 } from './lectures11to15';
import { LECTURES_16_TO_20 } from './lectures16to20';

export { SECTIONS };

export const LECTURES: Lecture[] = [
  ...LECTURES_1_TO_5,
  ...LECTURES_6_TO_10,
  ...LECTURES_11_TO_15,
  ...LECTURES_16_TO_20,
];
