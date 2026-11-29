import assert from 'node:assert/strict';
import {
  mkdtemp,
  cp,
  rename,
  readFile,
  readdir,
  rm,
  writeFile
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';
import afterPack from './after-pack-notices.mjs';
import afterExtract from './after-extract-notices.mjs';

const root = new URL('../', import.meta.url);
const buildRoot = fileURLToPath(root);
const json = async (file) =>
  JSON.parse(await readFile(new URL(file, root), 'utf8'));

test('Vite root is a native filesystem path, including Windows drive letters', () => {
  assert.equal(pathToFileURL(buildRoot).href, root.href);
  // Reproduce the CI drive-letter URL on every host: pathname incorrectly
  // retains a leading slash, which Vite resolves relative to the Windows cwd.
  const windowsRoot = new URL('file:///D:/a/fast-drop/fast-drop/');
  assert.equal(
    fileURLToPath(windowsRoot, { windows: true }),
    'D:\\a\\fast-drop\\fast-drop\\'
  );
  assert.notEqual(
    windowsRoot.pathname,
    fileURLToPath(windowsRoot, { windows: true })
  );
});

test('both edition builds emit exact source notices and configure readable desktop resources', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'fast-drop-notices-'));
  try {
    const configs = [
      (await json('package.json')).build,
      await json('electron-builder.fever.json')
    ];
    for (const [index, mode] of ['production', 'fever'].entries()) {
      const config = configs[index];
      assert.deepEqual(config.extraResources, [
        { from: 'third-party-notices', to: 'third-party-notices' }
      ]);
      assert.equal(config.afterPack, 'scripts/after-pack-notices.mjs');
      assert.equal(config.afterExtract, 'scripts/after-extract-notices.mjs');
      const outDir = path.join(temp, mode);
      await build({
        root: buildRoot,
        mode,
        logLevel: 'error',
        build: { outDir }
      });
      for (const file of await readdir(new URL('third-party-notices/', root))) {
        assert.deepEqual(
          await readFile(path.join(outDir, 'third-party-notices', file)),
          await readFile(new URL(`third-party-notices/${file}`, root))
        );
      }
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('hook copies target bytes for macOS, Windows and Linux and fails on absent Chromium', async () => {
  for (const electronPlatformName of ['darwin', 'win32', 'linux']) {
    const appOutDir = await mkdtemp(
      path.join(os.tmpdir(), 'fast-drop-runtime-')
    );
    try {
      const context = {
        appOutDir,
        electronPlatformName,
        packager: {
          appInfo: { productFilename: 'Fast Drop Fever' },
          info: { framework: { distMacOsAppName: 'Electron.app' } }
        }
      };
      const mit =
        electronPlatformName === 'darwin' ? 'LICENSE' : 'LICENSE.electron.txt';
      await writeFile(
        path.join(appOutDir, mit),
        `target ${electronPlatformName} MIT`
      );
      await assert.rejects(afterExtract(context), /LICENSES.chromium.html/);
      await writeFile(
        path.join(appOutDir, 'LICENSES.chromium.html'),
        `target ${electronPlatformName} Chromium`
      );
      const resources =
        electronPlatformName === 'darwin'
          ? path.join(appOutDir, 'Fast Drop Fever.app', 'Contents', 'Resources')
          : path.join(appOutDir, 'resources');
      await afterExtract(context);
      if (electronPlatformName === 'darwin') {
        await rename(
          path.join(appOutDir, 'Electron.app'),
          path.join(appOutDir, 'Fast Drop Fever.app')
        );
      }
      await cp(
        new URL('third-party-notices/', root),
        path.join(resources, 'third-party-notices'),
        { recursive: true }
      );
      await afterPack(context);
      for (const [source, target] of [
        [mit, 'LICENSE.electron.txt'],
        ['LICENSES.chromium.html', 'LICENSES.chromium.html']
      ]) {
        assert.deepEqual(
          await readFile(path.join(resources, 'third-party-notices', target)),
          await readFile(path.join(appOutDir, source))
        );
      }
      await rm(path.join(appOutDir, mit));
      await assert.rejects(afterExtract(context), /LICENSE/);
      await rm(
        path.join(resources, 'third-party-notices', 'LICENSES.chromium.html')
      );
      await assert.rejects(afterPack(context), /LICENSES.chromium.html/);
    } finally {
      await rm(appOutDir, { recursive: true, force: true });
    }
  }
});
