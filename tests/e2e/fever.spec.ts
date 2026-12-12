import { expect, test } from '@playwright/test';

for (const viewport of [
  { width: 720, height: 1280 },
  { width: 720, height: 1680 }
]) {
  test(`big text fits ${viewport.width}x${viewport.height}`, async ({
    page
  }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect
      .poll(() =>
        page.evaluate(() => !!window.__FAST_DROP_TEST_BRIDGE__?.getJuiceState)
      )
      .toBe(true);
    await page.evaluate(() => {
      const b = window.__FAST_DROP_TEST_BRIDGE__!;
      b.dropBall();
      b.stepFrames(20);
      for (let n = 0; n < 15; n++) b.scriptJarHit!();
      b.stepFrames(12);
    });
    const fit = async (selector: string) => {
      const boxes = await page.locator(selector).evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, width: r.width, height: r.height };
        })
      );
      expect(boxes.length).toBeGreaterThan(0);
      for (const box of boxes) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
      }
    };
    await fit('.fever-popup, .fever-edition, .fever-meter-label');
    // The board's score plate and marquee are 3D, so they are checked in NDC.
    const board = await page.evaluate(
      () => window.__FAST_DROP_TEST_BRIDGE__!.getJuiceStats!()!.board!
    );
    expect(board.score).toBeGreaterThan(0);
    expect(board.maxNdc).toBeLessThan(1);
    const game = await page.evaluate(() =>
      window.__FAST_DROP_TEST_BRIDGE__!.getGameState!()
    );
    expect(board.screen).toMatchObject({
      balls: game.ballsRemaining,
      seconds: Math.ceil(game.timeRemaining),
      takeover: 'fever',
      instrumentsVisible: true
    });
    await page.evaluate(() => {
      const b = window.__FAST_DROP_TEST_BRIDGE__!;
      b.setTimeRemaining!(0);
      b.stepFrames(1);
    });
    await expect(page.locator('.fever-finale')).toBeVisible();
    await expect(page.locator('.fever-hud')).toBeHidden();
    await expect(page.locator('.fever-finale small').first()).toHaveText(
      'ROUND COMPLETE'
    );
    await fit('.fever-rank, .fever-tally, .fever-finale small');
  });
}

test('gold bonus jars add a second and say so', async ({ page }) => {
  await page.goto('/');
  await expect
    .poll(() =>
      page.evaluate(() => !!window.__FAST_DROP_TEST_BRIDGE__?.getJuiceState)
    )
    .toBe(true);
  const result = await page.evaluate(() => {
    const b = window.__FAST_DROP_TEST_BRIDGE__!;
    b.restartRound!();
    b.setTimeRemaining!(10);
    b.scriptJarHit!(3, false);
    const plain = b.getGameState!().timeRemaining;
    b.scriptJarHit!(0, true);
    const bonus = b.getGameState!().timeRemaining;
    return { plain, bonus };
  });
  expect(result.plain).toBe(10);
  expect(result.bonus).toBe(11);
  await expect(
    page.locator('.fever-popup', { hasText: '+1 SEC!' }).first()
  ).toBeVisible();
});

test('screen takeovers expire on the low quality tier', async ({ page }) => {
  await page.goto('/');
  await expect
    .poll(() =>
      page.evaluate(() => !!window.__FAST_DROP_TEST_BRIDGE__?.getJuiceState)
    )
    .toBe(true);
  const takeovers = await page.evaluate(() => {
    const b = window.__FAST_DROP_TEST_BRIDGE__!;
    b.setQualityTier!('low');
    for (let n = 0; n < 15; n++) b.scriptJarHit!();
    b.stepFrames(1);
    const during = b.getJuiceStats!()!.board!.screen.takeover;
    // FEVER's takeover lasts 2.6 s: 4 s of frames must end it, even with decorative motion frozen.
    b.stepFrames(240);
    return { during, after: b.getJuiceStats!()!.board!.screen.takeover };
  });
  expect(takeovers).toEqual({ during: 'fever', after: 'none' });
});

test('restart is fresh through Space and attract', async ({ page }) => {
  await page.goto('/');
  await expect
    .poll(() =>
      page.evaluate(() => !!window.__FAST_DROP_TEST_BRIDGE__?.getJuiceState)
    )
    .toBe(true);
  for (const attract of [false, true]) {
    await page.evaluate(() => {
      const b = window.__FAST_DROP_TEST_BRIDGE__!;
      for (let n = 0; n < 15; n++) b.scriptJarHit!();
      b.setTimeRemaining!(5);
      b.stepFrames(1);
    });
    expect(
      await page.evaluate(
        () =>
          window.__FAST_DROP_TEST_BRIDGE__!.getJuiceStats!()!.board!.countdown
      )
    ).toBe(true);
    await page.evaluate(() => {
      const b = window.__FAST_DROP_TEST_BRIDGE__!;
      b.setTimeRemaining!(0);
      b.stepFrames(1);
    });
    if (attract)
      await page.evaluate(() =>
        window.__FAST_DROP_TEST_BRIDGE__!.startAttract!()
      );
    else await page.waitForTimeout(3100);
    await page.keyboard.press('Space');
    const fresh = await page.evaluate(() => {
      const b = window.__FAST_DROP_TEST_BRIDGE__!;
      b.stepFrames(1);
      return {
        game: b.getGameState!(),
        juice: b.getJuiceState!(),
        stats: b.getJuiceStats!()
      };
    });
    expect(fresh.game).toMatchObject({ score: 0, ballsRemaining: 50 });
    expect(fresh.juice).toMatchObject({
      combo: 0,
      meter: 0,
      heat: 'calm',
      multiplier: 1
    });
    expect(fresh.stats?.particles).toBe(0);
    // The board's reels start again from zero, not from the last round's score.
    expect(fresh.stats?.board).toMatchObject({
      shown: 0,
      score: 0,
      countdown: false,
      cracks: 0
    });
    await expect(page.locator('.fever-hud')).toBeVisible();
    expect(fresh.stats?.board?.screen).toMatchObject({
      multiplier: 1,
      balls: 50,
      seconds: Math.ceil(fresh.game.timeRemaining),
      combo: 0,
      points: 0,
      missed: false,
      takeover: 'none',
      instrumentsVisible: true
    });
    await expect(page.locator('.fever-popup, .fever-finale')).toHaveCount(0);
    await expect(page.locator('.fever-badge')).toHaveCount(0);
  }
});

test('attract plays itself, then the first Space starts a full real round without dropping', async ({
  page
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect
    .poll(() =>
      page.evaluate(() =>
        Boolean(window.__FAST_DROP_TEST_BRIDGE__?.startAttract)
      )
    )
    .toBe(true);
  await page.evaluate(() => {
    const bridge = window.__FAST_DROP_TEST_BRIDGE__!;
    bridge.setTimeRemaining!(0);
    bridge.stepFrames(1);
    bridge.startAttract!();
  });
  await expect(page.locator('.fever-attract')).toBeVisible();
  await expect(page.locator('.fever-attract b')).toHaveText('PRESS DROP');
  const demo = await page.evaluate(() => {
    const bridge = window.__FAST_DROP_TEST_BRIDGE__!;
    bridge.stepFrames(180);
    return {
      attract: bridge.getAttractState!(),
      game: bridge.getGameState!(),
      framing: bridge.getFraming!()
    };
  });
  expect(demo.attract.phase).toBe('attract');
  expect(demo.game.ballsDropped).toBeGreaterThan(0);
  expect(demo.framing).toMatchObject({ layout: 'portrait' });
  expect(demo.framing.maxNdc).toBeLessThan(1);
  await page.keyboard.press('Space');
  const real = await page.evaluate(() => {
    const bridge = window.__FAST_DROP_TEST_BRIDGE__!;
    return {
      attract: bridge.getAttractState!(),
      game: bridge.getGameState!(),
      framing: bridge.getFraming!()
    };
  });
  expect(real.attract.phase).toBe('round');
  expect(real.game).toMatchObject({
    phase: 'playing',
    ballsRemaining: 50,
    ballsDropped: 0,
    hits: 0,
    misses: 0,
    score: 0
  });
  expect(real.framing.maxNdc).toBeLessThan(1);
  await expect(page.locator('.fever-attract')).toBeHidden();
  // A full mouse gesture must not restart on mousedown and then drop on pointerup.
  await page.evaluate(() => {
    const bridge = window.__FAST_DROP_TEST_BRIDGE__!;
    bridge.setTimeRemaining!(0);
    bridge.stepFrames(1);
    bridge.startAttract!();
  });
  await page.mouse.click(525, 1400);
  expect(
    await page.evaluate(() => window.__FAST_DROP_TEST_BRIDGE__!.getGameState!())
  ).toMatchObject({ phase: 'playing', ballsRemaining: 50, ballsDropped: 0 });
  await expect(page.locator('.fever-attract')).toBeHidden();
  expect(errors).toEqual([]);
});

test('scripted jar hits build combo into FEVER without losing portrait framing', async ({
  page
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  // Observe the real Fever context without adding a production debug surface.
  await page.addInitScript(() => {
    const contexts: AudioContext[] = [];
    Object.assign(window, { feverAudioContexts: contexts });
    window.AudioContext = new Proxy(window.AudioContext, {
      construct(target, args) {
        const context = Reflect.construct(target, args) as AudioContext;
        contexts.push(context);
        return context;
      }
    });
  });
  await page.goto('/');
  await expect(page.locator('#app > canvas')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        Boolean(window.__FAST_DROP_TEST_BRIDGE__?.getJuiceState)
      )
    )
    .toBe(true);

  // A non-drop key proves Fever itself unlocks, independently of classic's drop cue.
  await page.keyboard.press('KeyA');
  const audioStates = () =>
    page.evaluate(() =>
      (
        window as typeof window & { feverAudioContexts: AudioContext[] }
      ).feverAudioContexts.map((context) => context.state)
    );
  await expect.poll(audioStates).toEqual(['running']);

  const result = await page.evaluate(() => {
    const bridge = window.__FAST_DROP_TEST_BRIDGE__!;
    // Simulate without drawing, and draw only where the stats need a rendered frame: CI's software renderer
    // takes most of a second per frame at 1050x1680, and 140 drawn steps ran past the test timeout.
    const step = (n: number) => bridge.stepFrames(n, false);
    bridge.restartRound!();
    let milestoneSeparated = false;
    for (let i = 0; i < 15; i += 1) {
      bridge.scriptJarHit!(i % 5);
      step(8);
      if (i === 4) {
        const screen = bridge.getJuiceStats!()!.board!.screen;
        milestoneSeparated =
          screen.takeover === 'streak' && screen.instrumentsVisible;
      }
    }
    const milestone = [...document.querySelectorAll('.fever-popup')].find(
      (p) => p.firstChild?.textContent === '15 COMBO!'
    );
    const milestoneText = milestone?.textContent;
    const milestoneTags =
      milestone?.querySelectorAll('.fever-popup__tag').length;
    // 15 hits 8 frames apart: without the cap about ten callouts and three milestones would still be on screen.
    const live = [
      ...document.querySelectorAll<HTMLElement>(
        '.fever-popup:not(.fever-popup--hero):not([data-dismissed])'
      )
    ].map((p) => p.textContent);
    const state = bridge.getJuiceState!();
    const game = bridge.getGameState!();
    const tag = [...document.querySelectorAll('.fever-popup')]
      .filter((p) => p.querySelector('.fever-popup__tag'))
      .at(-1);
    let maxNdc = 0;
    // Sample during peak shake and the FOV punch, not just after effects have decayed.
    for (let i = 0; i < 60; i += 1) {
      step(1);
      maxNdc = Math.max(maxNdc, bridge.getFraming!().maxNdc);
    }
    // A weight-4 hit punches the FOV; sample every frame of the 100 ms punch.
    bridge.scriptJarHit!(0, true);
    for (let i = 0; i < 7; i += 1) {
      step(1);
      maxNdc = Math.max(maxNdc, bridge.getFraming!().maxNdc);
    }
    // One drawn frame for the draw-call stats.
    bridge.stepFrames(1);
    maxNdc = Math.max(maxNdc, bridge.getFraming!().maxNdc);
    const feverStats = bridge.getJuiceStats!();
    // The bonus hit's "+30" is still flying to the board; the reels wait for it, then roll to the score.
    const flying = bridge.getJuiceStats!()!.board!.score;
    step(60);
    const board = bridge.getJuiceStats!()!.board;
    bridge.setQualityTier!('low');
    bridge.stepFrames(1);
    const lowStats = bridge.getJuiceStats!();
    bridge.setQualityTier!('balanced');
    bridge.stepFrames(1);
    return {
      state,
      game,
      maxNdc,
      milestoneSeparated,
      milestoneText,
      milestoneTags,
      live,
      points: tag?.firstChild?.textContent,
      tag: tag?.querySelector('.fever-popup__tag')?.textContent,
      feverStats,
      board,
      flying,
      score: bridge.getGameState!().score,
      lowStats,
      balancedStats: bridge.getJuiceStats!(),
      layout: bridge.getFraming!().layout
    };
  });

  expect(result.state).toMatchObject({
    combo: 15,
    heat: 'fever',
    multiplier: 5,
    orbitScale: 1.25
  });
  expect(result.state!.feverRemaining).toBeGreaterThan(0);
  // 4×10 + 5×20 + 5×30, then the FEVER-starting 15th hit pays ×5.
  expect(result.game.score).toBe(340);
  expect(result.board).toMatchObject({
    shown: result.score,
    score: result.score
  });
  expect(result.board!.maxNdc).toBeLessThan(1);
  // FEVER cracks the board through.
  expect(result.board!.cracks).toBe(2);
  expect(result.score).toBe(390);
  expect(result.flying).toBe(340);
  expect(result.game.hits).toBe(15);
  expect(result.milestoneSeparated).toBe(true);
  expect(result.milestoneText).toBeUndefined();
  expect(result.milestoneTags).toBeUndefined();
  expect(result.feverStats!.board!.screen).toMatchObject({
    takeover: 'fever',
    instrumentsVisible: true,
    combo: 16
  });
  // Fast hits keep at most four score callouts, and the newest milestone replaced the older ones.
  expect(
    result.live.filter((text) => !text?.endsWith('COMBO!')).length
  ).toBeLessThanOrEqual(4);
  expect(result.live.filter((text) => text?.endsWith('COMBO!'))).toEqual([]);
  // The popup shows the awarded points, with the multiplier as a separate tag.
  expect(result.points).toBe('+50');
  expect(result.tag).toBe('×5');
  // Bloom is on in FEVER, within the draw-call budget, and the low tier drops it.
  expect(result.feverStats).toMatchObject({ bloom: true });
  // Glass transmission renders its scene copy at quarter size: full size was half of every FEVER frame.
  expect(result.feverStats!.transmissionScale).toBe(0.25);
  expect(result.feverStats!.calls).toBeGreaterThan(0);
  expect(result.feverStats!.calls).toBeLessThanOrEqual(150);
  expect(result.feverStats!.juiceMs).toBeLessThan(1);
  expect(result.lowStats).toMatchObject({ bloom: false });
  expect(result.lowStats!.calls).toBeLessThan(result.feverStats!.calls);
  expect(result.balancedStats).toMatchObject({ bloom: true });
  expect(result.layout).toBe('portrait');
  expect(result.maxNdc).toBeLessThan(1);
  await expect(page.locator('.fever-overlay')).toHaveAttribute(
    'data-heat',
    'fever'
  );
  // 15 scripted hits, plus the bonus hit that exercised the FOV punch.
  expect(
    await page.evaluate(
      () =>
        window.__FAST_DROP_TEST_BRIDGE__!.getJuiceStats!()!.board!.screen.combo
    )
  ).toBe(16);
  await expect(page.locator('.fever-badge')).toHaveCount(0);
  await expect(page.getByRole('meter', { name: 'Fever' })).toBeVisible();
  expect(errors).toEqual([]);
  console.log(
    'Fever audio proof:',
    JSON.stringify({
      combo: result.state!.combo,
      heat: result.state!.heat,
      audioContexts: await audioStates(),
      consoleErrors: errors
    })
  );
});
