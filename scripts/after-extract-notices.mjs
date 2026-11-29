import { copyFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';

export default async function afterExtractNotices(context) {
  const { appOutDir, electronPlatformName, packager } = context;
  // Preserve macOS target legal files BEFORE createMacApp deletes the originals.
  // The .app is still named Electron.app at this stage; builder renames it later.
  const resources =
    electronPlatformName === 'darwin'
      ? path.join(
          appOutDir,
          packager.info.framework.distMacOsAppName,
          'Contents',
          'Resources'
        )
      : path.join(appOutDir, 'resources');
  const notices = path.join(resources, 'third-party-notices');
  const sources = [
    [
      electronPlatformName === 'darwin' ? 'LICENSE' : 'LICENSE.electron.txt',
      'LICENSE.electron.txt'
    ],
    ['LICENSES.chromium.html', 'LICENSES.chromium.html']
  ];
  for (const [source] of sources) {
    const file = await stat(path.join(appOutDir, source));
    if (!file.isFile() || file.size === 0) {
      throw new Error(`Missing target runtime notice: ${source}`);
    }
  }
  await mkdir(notices, { recursive: true });
  for (const [source, target] of sources) {
    await copyFile(path.join(appOutDir, source), path.join(notices, target));
  }
}
