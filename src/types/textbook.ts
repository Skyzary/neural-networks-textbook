export interface SectionInfo {
  id: string;
  number: number;
  title: string;
  shortTitle: string;
  accent: string;
}

export interface FormulaItem {
  label: string;
  latex: string;
  explanation?: string;
}

export interface ContentBlock {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  formulas?: FormulaItem[];
  callout?: {
    type: 'insight' | 'warning' | 'example';
    title: string;
    text: string;
  };
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface QuizQuestion {
  id: string;
  question: string;
  formula?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export type SimulationId =
  | 'neuron-activation'
  | 'hebb-learning'
  | 'perceptron-xor'
  | 'mlp-backprop'
  | 'optimizer-race'
  | 'overfitting-reg'
  | 'hamming-maxnet'
  | 'rbf-pnn'
  | 'hopfield-memory'
  | 'elman-jordan'
  | 'boltzmann-annealing'
  | 'kohonen-som'
  | 'art1-vigilance'
  | 'deep-gradients'
  | 'cnn-convolution'
  | 'cnn-pooling-calc'
  | 'lstm-gates'
  | 'autoencoder-denoise'
  | 'transformer-attention'
  | 'adversarial-fgsm';

export interface Lecture {
  id: string;
  number: number;
  sectionId: string;
  sourceFile: string;
  title: string;
  subtitle: string;
  readingMinutes: number;
  objectives: string[];
  keyTerms: { term: string; def: string }[];
  blocks: ContentBlock[];
  simulationId: SimulationId;
  simulationTitle: string;
  simulationHint: string;
  quiz: QuizQuestion[];
}
