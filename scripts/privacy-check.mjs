// Check committed source, not ignored files or the developer's working tree.
// An optional tree-ish allows verifying a candidate tree before committing.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import {
  allowanceFile,
  isAllowedManifestMatch,
  validateRapierAllowance
} from './rapier-privacy.mjs';

const cwd = fileURLToPath(new URL('..', import.meta.url));
const tree = process.argv[2] ?? 'HEAD';
const git = (args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
const files = git(['ls-tree', '-r', '--name-only', tree]).trim().split('\n');
const dependency = new URL(
  '../node_modules/@dimforge/rapier3d-compat/',
  import.meta.url
);
const exactPaths = validateRapierAllowance(
  JSON.parse(git(['show', `${tree}:${allowanceFile}`])),
  readFileSync(new URL('rapier_wasm3d_bg.wasm', dependency)),
  JSON.parse(readFileSync(new URL('package.json', dependency), 'utf8')).version
);
const scratch = files.filter((file) =>
  /(^|\/)(\.agents|\.playwright-mcp)\//.test(file)
);
if (scratch.length)
  console.error(`Tracked private scratch: ${scratch.join(', ')}`);
const patterns =
  '/Users/|/home/[^/[:space:]]+/|[A-Za-z]:\\\\(Users|arcade)\\\\|[[:alnum:]]+-arcade-backup|@gmail[.]com|[.]localdomain|tailscale[.]com|JoyToKey[^[:space:]]*[.](cfg|ahk)';
let matches = false;
try {
  const output = git([
    'grep',
    '-n',
    '-I',
    '-i',
    '-E',
    patterns,
    tree,
    '--',
    '.',
    ':!scripts/privacy-check.mjs'
  ]);
  const unexpected = output
    .trimEnd()
    .split('\n')
    .filter((match) => {
      const parsed = /^[^:]+:([^:]+):\d+:(.*)$/.exec(match);
      return (
        !parsed || !isAllowedManifestMatch(parsed[1], parsed[2], exactPaths)
      );
    });
  if (unexpected.length) {
    console.error(unexpected.join('\n'));
    matches = true;
  }
} catch (error) {
  if (error.status !== 1) throw error;
}
if (scratch.length || matches) process.exitCode = 1;
else
  console.log(
    `Privacy check passed (${tree} tracked source; pinned Rapier WASM, ${exactPaths.size} exact upstream compiler paths).`
  );
