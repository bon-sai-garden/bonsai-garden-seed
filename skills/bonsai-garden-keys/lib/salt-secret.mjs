// ---
// id: 01M6997QK78G5S1538CFV8EM6Q
// title: Where the keys binary gets a garden's salt secret: derive-key.mjs's deriveSaltSecret, or a refusal that says why
// type: script
// tended-by: baisai
// created: 2026-10-31
// updated: 2026-10-31
// ---
//
// salt-secret.mjs: the one door through which keys.mjs asks for a garden's salt secret Σ (spec-gardeners-keys §6.7).
//
// Σ is DERIVED from the master salt, each time it is needed, by `deriveSaltSecret(masterSaltHex, gardenUlid)` in
// bonsai-garden-sign/lib/derive-key.mjs: a sealed file of the signing foundation, which is Mori-shin's, so the derivation
// is hers to write and is not written here. Until her function is in that file this door REFUSES, naming why, and the
// verbs that need Σ (namespace, identity, check-locks of a keyed pot) halt on it: nothing is searched, nothing is written,
// and no stand-in is ever used by a binary a gardener runs. The suites hand cli() a stand-in through its deps, in process
// only (test-support.mjs), as they hand it a fake origin; that stand-in is not the derivation and is not here.
//
// The module keeps nothing: no cache, no module-scope copy. The caller owns the Buffer it gets and zeroes it in `finally`.

import * as derive from '../../bonsai-garden-sign/lib/derive-key.mjs';

export const NO_DERIVATION = 'NO_SALT_SECRET_DERIVATION';

/** Σ for (master salt, garden), or an Error with code NO_SALT_SECRET_DERIVATION when derive-key.mjs cannot yet give it. */
export function realDeriveSaltSecret(masterSaltHex, gardenUlid) {
  if (typeof derive.deriveSaltSecret !== 'function') {
    throw Object.assign(
      new Error(
        'derive-key.mjs has no deriveSaltSecret, so this garden\'s salt secret cannot be derived: nothing keyed can be planted or read until it can',
      ),
      { code: NO_DERIVATION },
    );
  }
  return derive.deriveSaltSecret(masterSaltHex, gardenUlid);
}
