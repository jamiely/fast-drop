Fast Drop / Fast Drop Fever — third-party notices

These notices describe third-party components, not a license for this project.

THREE 0.180.0 — MIT
THREE-LICENSE.txt is copied verbatim from the installed three@0.180.0 package.
https://github.com/mrdoob/three.js

@dimforge/rapier3d-compat 0.19.3 — Apache-2.0
RAPIER-LICENSE.txt is the upstream LICENSE (including Dimforge's copyright).
The npm registry identifies this exact version's gitHead as
0fd32c1cbbc7018af36f09b190c16ce72fbb9301 in dimforge/rapier.js.
Source: https://github.com/dimforge/rapier.js/blob/0fd32c1cbbc7018af36f09b190c16ce72fbb9301/builds/prepare_builds/templates/LICENSE
SHA256: 4c05555705e3efde601fb1252ae48f1d63992af8a8fb8947745b7fa834e8f519
That commit's root LICENSE and package template LICENSE are identical; no
upstream NOTICE file was present in its recursive tree.

Desktop distributions additionally contain LICENSE.electron.txt (Electron MIT)
and LICENSES.chromium.html (Chromium and third-party components) here, copied
by the afterExtract hook from the exact target runtime in appOutDir, not from
the host's node_modules. This precedes builder's deletion of macOS originals;
afterPack verifies preservation in the final resources. Missing notices fail packaging.

This directory is the single source for web notices (emitted by Vite) and
readable desktop resources/third-party-notices (electron-builder extraResources).
Browser distributions do not contain Electron or Chromium runtime copies.
When updating dependencies, review and refresh their exact notices as well.
