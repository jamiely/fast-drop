import { stat } from 'node:fs/promises';
import path from 'node:path';

export default async function afterPackNotices(context) {
  const { appOutDir, electronPlatformName, packager } = context;
  const resources =
    electronPlatformName === 'darwin'
      ? path.join(
          appOutDir,
          `${packager.appInfo.productFilename}.app`,
          'Contents',
          'Resources'
        )
      : path.join(appOutDir, 'resources');
  // Verify preservation survived app renaming and extraResources copying. Never
  // substitute the host runtime, even when packaging a different target.
  for (const name of [
    'README.txt',
    'THREE-LICENSE.txt',
    'RAPIER-LICENSE.txt',
    'LICENSE.electron.txt',
    'LICENSES.chromium.html'
  ]) {
    const file = await stat(path.join(resources, 'third-party-notices', name));
    if (!file.isFile() || file.size === 0) {
      throw new Error(`Missing packaged notice: ${name}`);
    }
  }
}
