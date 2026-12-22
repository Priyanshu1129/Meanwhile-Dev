import { DsaQuestion } from '../types';
import { arrays } from './arrays';
import { backtracking } from './backtracking';
import { binarySearch } from './binarySearch';
import { dp } from './dp';
import { graphs } from './graphs';
import { greedy } from './greedy';
import { heaps } from './heaps';
import { linkedList } from './linkedList';
import { slidingWindow } from './slidingWindow';
import { stack } from './stack';
import { trees } from './trees';
import { twoPointers } from './twoPointers';

export const DSA_BANK: DsaQuestion[] = [
  ...arrays,
  ...twoPointers,
  ...slidingWindow,
  ...stack,
  ...binarySearch,
  ...linkedList,
  ...trees,
  ...heaps,
  ...graphs,
  ...backtracking,
  ...dp,
  ...greedy,
];
