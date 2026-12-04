// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/edition', () => ({ EDITION: 'fever' }));

const { SceneRoot } = await import('../../src/scene/SceneRoot');

describe('SceneRoot under Fever', () => {
  it('repaints the covered status display only every fourth frame, but at once when its data changes', () => {
    const host = document.createElement('div');
    Object.defineProperty(host, 'clientWidth', { value: 1050 });
    Object.defineProperty(host, 'clientHeight', { value: 1680 });
    const root = new SceneRoot(host, 5);
    const display = (
      root as unknown as {
        statusDisplay: { updateData: (data: { score: number }) => void };
      }
    ).statusDisplay;
    const painted: number[] = [];
    display.updateData = (data) => painted.push(data.score);

    for (let frame = 0; frame < 9; frame += 1)
      root.setStatusDisplayState(20, 30, 5, 50, false, 0, 0);
    // The first call paints the new data, then the animation repaints on every fourth unchanged frame.
    expect(painted).toHaveLength(3);

    // One sync that changes the score, as setScore/setTimeRemaining do, paints even off the cadence.
    painted.length = 0;
    root.setStatusDisplayState(20, 30, 5, 50, false, 10, 0);
    expect(painted).toEqual([10]);
  });
});
