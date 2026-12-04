// Fever frame-time benchmark: a scripted attract, FEVER and finale run at the cabinet's 1050x1680 portrait size.
//
//   npm run build:fever && node scripts/perf-bench.mjs [--runs 3] [--uncapped] [--profile] [--dist dist-fever]
//
// Serves dist-fever, drives the real game loop through the test bridge and records, per phase, the rAF
// interval (what the player sees), the CPU time of each frame callback, and renderer.info from Fever's stats.
// --uncapped turns off vsync so the interval shows the real cost instead of rounding up to the display's rate.
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index === -1 ? fallback : args[index + 1];
};
const runs = Number(option('--runs', 3));
const uncapped = args.includes('--uncapped');
// Prints the top self-time functions of the last run's FEVER phase.
const profile = args.includes('--profile');
const port = Number(option('--port', 4184));
const outDir = option('--dist', 'dist-fever');
const width = 1050;
const height = 1680;

const server = spawn(
  'npx',
  [
    'vite',
    'preview',
    '--outDir',
    outDir,
    '--host',
    '127.0.0.1',
    '--port',
    String(port),
    '--strictPort'
  ],
  { stdio: ['ignore', 'pipe', 'pipe'], detached: true }
);
// npx forks vite; stop the whole group however this script ends.
const stopServer = () => {
  try {
    process.kill(-server.pid);
  } catch {
    // already gone
  }
};
process.on('exit', stopServer);
process.on('SIGINT', () => process.exit(130));
await new Promise((resolve, reject) => {
  server.stdout.on('data', (chunk) => {
    if (String(chunk).includes(String(port))) resolve();
  });
  server.on('exit', (code) => reject(new Error(`preview exited ${code}`)));
});

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
    ...(uncapped ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])
  ]
});

// Times every rAF callback (the game loop is the only one) and the interval between frames.
const recorder = () => {
  const raf = window.requestAnimationFrame.bind(window);
  const bench = { recording: false, intervals: [], work: [], last: 0 };
  window.__perfBench = bench;
  window.requestAnimationFrame = (callback) =>
    raf((now) => {
      const start = performance.now();
      callback(now);
      if (!bench.recording) {
        bench.last = now;
        return;
      }
      const ms = performance.now() - start;
      bench.work.push(ms);
      if (ms > 50) console.log(`[perf-bench] long frame ${ms.toFixed(0)} ms`);
      if (bench.last) bench.intervals.push(now - bench.last);
      bench.last = now;
    });
};

const summarize = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const pick = (q) =>
    sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
  const mean = values.reduce((sum, v) => sum + v, 0) / (values.length || 1);
  return {
    n: values.length,
    avg: mean,
    p50: pick(0.5),
    p95: pick(0.95),
    p99: pick(0.99),
    max: sorted.at(-1) ?? 0,
    over20: values.filter((v) => v > 20).length,
    over33: values.filter((v) => v > 33.4).length
  };
};

const printProfile = ({ nodes, samples, timeDeltas }) => {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const parent = new Map();
  for (const node of nodes)
    for (const child of node.children ?? []) parent.set(child, node);
  const name = ({ callFrame: { functionName, url, lineNumber } }) =>
    `${functionName || '(anon)'} ${url.split('/').pop()}:${lineNumber + 1}`;
  const self = new Map();
  samples.forEach((id, index) => {
    const node = byId.get(id);
    // Native WebGL and canvas calls are named by their JS caller.
    const caller = node.callFrame.url ? null : parent.get(node.id);
    const key = caller ? `${name(node)} < ${name(caller)}` : name(node);
    self.set(key, (self.get(key) ?? 0) + (timeDeltas[index] ?? 0) / 1000);
  });
  const total = [...self.values()].reduce((sum, v) => sum + v, 0);
  console.log('Top self time during FEVER (ms, % of samples):');
  for (const [key, ms] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 30))
    console.log(
      `${ms.toFixed(0).padStart(7)} ${((100 * ms) / total).toFixed(1).padStart(5)}%  ${key}`
    );
};

const runOnce = async (page, cdp) => {
  const record = async (name, seconds, drive) => {
    await page.evaluate(() => {
      Object.assign(window.__perfBench, {
        recording: true,
        intervals: [],
        work: [],
        last: 0
      });
    });
    const statsSamples = [];
    const end = Date.now() + seconds * 1000;
    while (Date.now() < end) {
      if (drive) await page.evaluate(drive);
      await page.waitForTimeout(250);
      statsSamples.push(
        await page.evaluate(
          () => window.__FAST_DROP_TEST_BRIDGE__.getJuiceStats() ?? {}
        )
      );
    }
    const { intervals, work } = await page.evaluate(() => {
      const b = window.__perfBench;
      b.recording = false;
      return { intervals: b.intervals, work: b.work };
    });
    const max = (key) => Math.max(...statsSamples.map((s) => s[key] ?? 0));
    return {
      name,
      frame: summarize(intervals),
      cpu: summarize(work),
      calls: max('calls'),
      triangles: max('triangles'),
      textures: max('textures'),
      particles: max('particles'),
      heat: statsSamples.at(-1)?.board?.screen?.heat
    };
  };

  await page.evaluate(() => {
    const b = window.__FAST_DROP_TEST_BRIDGE__;
    b.restartRound();
    b.setTimeRemaining(0);
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__FAST_DROP_TEST_BRIDGE__.startAttract());
  await page.waitForTimeout(1000);
  const attract = await record('attract', 6);

  await page.evaluate(() => {
    const b = window.__FAST_DROP_TEST_BRIDGE__;
    b.restartRound();
    b.setTimeRemaining(55);
    for (let n = 0; n < 15; n += 1) b.scriptJarHit(n % 5);
  });
  // FEVER: a drop and a jar hit every 250 ms keep the takeover, popups and bursts busy.
  if (cdp) await cdp.send('Profiler.start');
  const fever = await record('fever', 5, () => {
    const b = window.__FAST_DROP_TEST_BRIDGE__;
    b.dropBall();
    b.scriptJarHit(Math.floor(Math.random() * 5));
  });
  if (cdp) printProfile((await cdp.send('Profiler.stop')).profile);

  await page.evaluate(() => {
    const b = window.__FAST_DROP_TEST_BRIDGE__;
    b.setTimeRemaining(0);
  });
  const finale = await record('finale', 4);
  return [attract, fever, finale];
};

const os = await import('node:os');
const results = [];
let gpu = 'unknown';
try {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1
  });
  const page = await context.newPage();
  await page.addInitScript(recorder);
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForFunction(
    () => !!window.__FAST_DROP_TEST_BRIDGE__?.getJuiceStats
  );
  gpu = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown';
  });
  // Warm up shaders and caches.
  await page.waitForTimeout(2000);

  for (let run = 0; run < runs; run += 1) {
    const cdp =
      profile && run === runs - 1 ? await context.newCDPSession(page) : null;
    if (cdp) await cdp.send('Profiler.enable');
    results.push({ load: os.loadavg()[0], phases: await runOnce(page, cdp) });
  }
} finally {
  await browser.close();
  stopServer();
}

const fmt = (v) => v.toFixed(2).padStart(6);
console.log(
  `GPU: ${gpu}  viewport ${width}x${height}  ${uncapped ? 'uncapped' : 'vsync'}`
);
console.log(
  'run load phase   | frame avg   p95    p99    max  >20ms >33ms | cpu avg   p95    p99 | calls  tris   tex  parts'
);
for (const [index, { load, phases }] of results.entries()) {
  for (const p of phases) {
    console.log(
      `${String(index + 1).padStart(3)} ${load.toFixed(1).padStart(4)} ${p.name.padEnd(7)}| ${fmt(p.frame.avg)} ${fmt(p.frame.p95)} ${fmt(p.frame.p99)} ${fmt(p.frame.max)} ${String(p.frame.over20).padStart(5)} ${String(p.frame.over33).padStart(5)} | ${fmt(p.cpu.avg)} ${fmt(p.cpu.p95)} ${fmt(p.cpu.p99)} | ${String(p.calls).padStart(5)} ${String(p.triangles).padStart(6)} ${String(p.textures).padStart(4)} ${String(p.particles).padStart(5)}`
    );
  }
}
if (args.includes('--json')) console.log(JSON.stringify({ gpu, results }));
