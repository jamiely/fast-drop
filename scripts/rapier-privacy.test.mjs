import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  allowanceFile,
  isAllowedManifestMatch,
  validateRapierAllowance
} from './rapier-privacy.mjs';

const root = new URL('../', import.meta.url);
const allowance = JSON.parse(
  readFileSync(new URL(allowanceFile, root), 'utf8')
);
const wasm = readFileSync(
  new URL('node_modules/@dimforge/rapier3d-compat/rapier_wasm3d_bg.wasm', root)
);

test('reviewed upstream WASM consumes the exact compiler-path inventory', () => {
  assert.equal(validateRapierAllowance(allowance, wasm, '0.19.3').size, 163);
});

test('unknown bytes, versions, wildcard paths and manifest fields fail closed', () => {
  assert.throws(() =>
    validateRapierAllowance(
      allowance,
      Buffer.concat([wasm, Buffer.from('/' + 'Users/someone/private.rs')]),
      '0.19.3'
    )
  );
  assert.throws(() => validateRapierAllowance(allowance, wasm, '0.19.4'));
  for (const invalid of [
    { ...allowance, paths: allowance.paths.slice(1) },
    { ...allowance, paths: [...allowance.paths, allowance.paths[0]] },
    { ...allowance, paths: ['/' + 'Users/sebcrozet/*'] },
    { ...allowance, note: allowance.paths[0] },
    { ...allowance, file: 'other.wasm' },
    { ...allowance, sha256: '0'.repeat(64) }
  ])
    assert.throws(() => validateRapierAllowance(invalid, wasm, '0.19.3'));
});

test('source scanner allowance applies only to validated standalone manifest entries', () => {
  const paths = validateRapierAllowance(allowance, wasm, '0.19.3');
  const entry = `    ${JSON.stringify(allowance.paths[0])},`;
  assert(isAllowedManifestMatch(allowanceFile, entry, paths));
  assert(!isAllowedManifestMatch('src/main.ts', entry, paths));
  assert(
    !isAllowedManifestMatch(
      allowanceFile,
      `"note": ${JSON.stringify(allowance.paths[0])}`,
      paths
    )
  );
  assert(
    !isAllowedManifestMatch(
      allowanceFile,
      JSON.stringify(allowance.paths[0] + '/extra'),
      paths
    )
  );
  assert(
    !isAllowedManifestMatch(
      allowanceFile,
      JSON.stringify('/' + 'Users/someone/private.rs'),
      paths
    )
  );
  assert(
    !isAllowedManifestMatch(allowanceFile, entry + ' // hidden content', paths)
  );
});
