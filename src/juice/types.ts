import type { Vector3 } from 'three';
import type { JuiceState } from './state';

export type JuiceEvent =
  | 'drop'
  | 'rim-bounce'
  | 'jar-hit'
  | 'bonus-jar'
  | 'miss'
  | 'combo-milestone'
  | 'fever-start'
  | 'time-warning'
  | 'last-ball'
  | 'round-end';

export type QualityTier = 'balanced' | 'low';

export interface JuiceStats {
  bloom: boolean;
  particles?: number;
  /** Draw calls of the last rendered frame, post passes included. */
  calls: number;
  /** Triangles of the last rendered frame, and the GPU textures and geometries alive. */
  triangles?: number;
  textures?: number;
  geometries?: number;
  /** The renderer's transmission target size relative to the canvas. */
  transmissionScale?: number;
  /** Smoothed CPU time of `update`, in ms. */
  juiceMs: number;
  /** The score the board's reels show and the one they roll toward. */
  board?: {
    screen: {
      takeover: string;
      instrumentsVisible: boolean;
      seconds: number;
      balls: number;
      combo: number;
      multiplier: number;
      heat: string;
      points: number;
      missed: boolean;
    };
    shown: number;
    score: number;
    maxNdc: number;
    /** The last-10 s alarm is on the dial. */
    countdown: boolean;
    /** 0 intact, 1 cracked (hot), 2 cracked through (FEVER). */
    cracks: number;
  };
}

export interface JuiceSink {
  emit(event: JuiceEvent, weight: number, worldPos?: Vector3): void;
  /** `ballsRemaining` drives the ball-counter tube; `score` the board's rolling score; `timeRemaining` its countdown. */
  update(
    realDt: number,
    ballsRemaining: number,
    score?: number,
    timeRemaining?: number
  ): void;
  setQuality(tier: QualityTier): void;
  /** Fever-only demo banner and quieter audio. */
  setAttract?(active: boolean): void;
  getStats(): JuiceStats | null;
  timeScale(): number;
  reset(): void;
  finishRound?(score: number, hits: number): void;
  skipFinale?(): void;
  getState(): JuiceState | null;
  destroy(): void;
}
