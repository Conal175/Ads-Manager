import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mediaAdName } from '../src/lib/launcher-naming';
test('ad name matches Sheet convention and preserves filename casing', () => {
  assert.equal(mediaAdName('gi', 'M159', 'video', 'M159_Kb4nam.mp4'), 'GI_M159_Kb4nam_VID');
  assert.equal(mediaAdName('GI', 'M160', 'VIDEO', 'M160_Kb1 nam nu.MP4'), 'GI_M160_Kb1 nam nu_VID');
  assert.equal(mediaAdName('GI', 'M159', 'VIDEO', 'M160_other.mp4'), null);
  assert.equal(mediaAdName('GI', 'M159', 'VIDEO', ''), null);
  assert.equal(mediaAdName('GI', 'M159', 'unknown', 'M159_file.mp4'), null);
});
