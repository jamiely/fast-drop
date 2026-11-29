import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

// Reviewed official npm 0.19.3 bytes, also byte-identical in release extraction.
// Changing this pin requires a fresh upstream/privacy review, not a broad ignore.
const upstreamSha256 =
  '1ce1c8c4036b4dcd3bde86c6efdb0f270cf5e274979b1de6ab8052947ef166c5';
export const allowanceFile = 'scripts/rapier-privacy-allowlist.json';

export function validateRapierAllowance(allowance, wasm, installedVersion) {
  assert.equal(installedVersion, '0.19.3', 'Unreviewed Rapier version');
  assert.deepEqual(Object.keys(allowance).sort(), [
    'file',
    'package',
    'paths',
    'sha256',
    'version'
  ]);
  assert.equal(allowance.package, '@dimforge/rapier3d-compat');
  assert.equal(allowance.version, installedVersion);
  assert.equal(allowance.file, 'rapier_wasm3d_bg.wasm');
  assert.equal(allowance.sha256, upstreamSha256);
  assert.equal(
    createHash('sha256').update(wasm).digest('hex'),
    upstreamSha256,
    'Unreviewed Rapier WASM bytes'
  );
  const text = wasm.toString('latin1');
  const occurrences = text.match(/\/Users\//g) ?? [];
  const paths = text.match(/\/Users\/[A-Za-z0-9_./-]+?\.rs/g) ?? [];
  assert.equal(
    paths.length,
    occurrences.length,
    'Unrecognized home path in Rapier WASM'
  );
  const exactPaths = [...new Set(paths)].sort();
  assert.deepEqual(
    allowance.paths,
    exactPaths,
    'Allowlist must enumerate exactly the pinned WASM paths'
  );
  return new Set(exactPaths);
}

// Only exact standalone JSON string entries in the validated manifest qualify.
// The same path in application source, comments, or any other file still fails.
export function isAllowedManifestMatch(file, line, exactPaths) {
  if (file !== allowanceFile || !/^\s*"[^"\\]+",?\s*$/.test(line)) return false;
  return exactPaths.has(JSON.parse(line.trim().replace(/,$/, '')));
}
