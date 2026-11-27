import React from 'react';
import { Sliders } from 'lucide-react';
import { SimulationId } from '../types/textbook';
import {
  NeuronActivationSim,
  HebbLearningSim,
  PerceptronXorSim,
  MlpBackpropSim,
  OptimizerRaceSim,
} from './FoundationsSims';
import {
  OverfittingRegSim,
  HammingMaxnetSim,
  RbfPnnSim,
  HopfieldMemorySim,
  ElmanJordanSim,
} from './ClassicNetSims';
import {
  BoltzmannAnnealingSim,
  KohonenSomSim,
  Art1VigilanceSim,
  DeepGradientsSim,
  CnnConvolutionSim,
} from './UnsupervisedDeepSims';
import {
  CnnPoolingCalcSim,
  LstmGatesSim,
  AutoencoderDenoiseSim,
  TransformerAttentionSim,
  AdversarialFgsmSim,
} from './ModernDeepSims';

interface SimulationHostProps {
  id: SimulationId;
  title: string;
  hint: string;
}

const SIM_MAP: Record<SimulationId, React.FC> = {
  'neuron-activation': NeuronActivationSim,
  'hebb-learning': HebbLearningSim,
  'perceptron-xor': PerceptronXorSim,
  'mlp-backprop': MlpBackpropSim,
  'optimizer-race': OptimizerRaceSim,
  'overfitting-reg': OverfittingRegSim,
  'hamming-maxnet': HammingMaxnetSim,
  'rbf-pnn': RbfPnnSim,
  'hopfield-memory': HopfieldMemorySim,
  'elman-jordan': ElmanJordanSim,
  'boltzmann-annealing': BoltzmannAnnealingSim,
  'kohonen-som': KohonenSomSim,
  'art1-vigilance': Art1VigilanceSim,
  'deep-gradients': DeepGradientsSim,
  'cnn-convolution': CnnConvolutionSim,
  'cnn-pooling-calc': CnnPoolingCalcSim,
  'lstm-gates': LstmGatesSim,
  'autoencoder-denoise': AutoencoderDenoiseSim,
  'transformer-attention': TransformerAttentionSim,
  'adversarial-fgsm': AdversarialFgsmSim,
};

export const SimulationHost: React.FC<SimulationHostProps> = ({ id, title, hint }) => {
  const Component = SIM_MAP[id];
  return (
    <div className="rounded-2xl border border-indigo-200/80 bg-white shadow-sm overflow-hidden">
      <div className="flex items-start gap-3 border-b border-indigo-100 bg-gradient-to-r from-indigo-50/90 to-stone-50 px-6 py-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
          <Sliders className="h-4.5 w-4.5" />
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
            Інтерактивна симуляція
          </div>
          <h3 className="text-base font-semibold text-stone-900">{title}</h3>
          <p className="text-xs text-stone-600 mt-0.5">{hint}</p>
        </div>
      </div>
      <div className="p-6">
        <Component />
      </div>
    </div>
  );
};
