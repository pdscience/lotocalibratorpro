import type {CalibrationResult} from './utils/lotofacilMath';

export type AppTab = 'calibrador' | 'fechamento' | 'historico';

export interface BaseGameItem {
  id: string;
  numbers: number[];
  lastCalibration?: CalibrationResult;
}

export interface ConsultorContext {
  mode: 'calibrador' | 'fechamento';
  games: number[][];
  selected18?: number[];
  strategyLabel?: string;
}
