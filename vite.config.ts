/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { readdirSync, readFileSync } from 'node:fs';

const repositoryName = process.env.GITHUB_REPOSITORY?.split('/')[1];
const explicitBasePath = process.env.VITE_BASE_PATH;
const shouldUsePagesBase =
  process.env.GITHUB_ACTIONS === 'true' && process.env.GITHUB_PAGES === 'true';
const pagesBase =
  explicitBasePath ??
  (shouldUsePagesBase && repositoryName ? `/${repositoryName}/` : '/');
const isGitHubCI = process.env.GITHUB_ACTIONS === 'true';
const testTimeoutMs = isGitHubCI ? 20_000 : 10_000;

export default defineConfig({
  base: pagesBase,
  plugins: [
    {
      name: 'third-party-notices',
      generateBundle() {
        const directory = new URL('./third-party-notices/', import.meta.url);
        for (const file of readdirSync(directory).sort()) {
          this.emitFile({
            type: 'asset',
            fileName: `third-party-notices/${file}`,
            source: readFileSync(new URL(file, directory))
          });
        }
      }
    }
  ],
  build: {
    rollupOptions: {
      output: {
        // Fever loads during main's top-level await: its Three imports must not point back to main.
        manualChunks: { three: ['three'], jar: ['./src/entities/Jar.ts'] }
      }
    }
  },
  test: {
    environment: 'node',
    globals: true,
    testTimeout: testTimeoutMs,
    hookTimeout: testTimeoutMs,
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      all: true,
      include: ['src/**/*.ts'],
      exclude: [
        'src/main.ts',
        'src/juice/types.ts',
        'src/juice/fever.ts',
        'src/juice/particles.ts',
        'src/juice/bloom.ts',
        'src/juice/ledShow.ts',
        'src/juice/machinery.ts',
        'src/juice/board.ts',
        'src/juice/screen.ts',
        'src/juice/theme.ts',
        'src/juice/sound.ts',
        'src/testhooks/**',
        '**/*.d.ts',
        'src/game/types.ts',
        'src/game/Game.ts',
        'src/scene/SceneRoot.ts',
        'src/scene/lighting.ts',
        'src/ui/debugMenu.ts',
        'src/systems/AudioSystem.ts',
        'src/systems/OrbitSystem.ts',
        'src/ui/hud.ts',
        'src/entities/StatusDisplay.ts',
        'src/entities/ArcadeShell.ts',
        'src/stories/**'
      ],
      reporter: ['text', 'text-summary', 'json-summary', 'html', 'lcov'],
      reportsDirectory: 'coverage',
      thresholds: {
        statements: 90,
        branches: 90,
        functions: 90,
        lines: 90
      }
    }
  }
});
