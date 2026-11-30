import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendMediaFilename } from '../src/lib/launcher-naming';
test('append original filename without extension to ad name', () => {
  assert.equal(appendMediaFilename('GI_M159_VID', 'M159_Kb4nam.mp4'), 'GI_M159_VID_M159_Kb4nam');
  assert.equal(appendMediaFilename('GI_M160_VID', 'M160_Kb1 nam nu.MP4'), 'GI_M160_VID_M160_Kb1 nam nu');
  assert.equal(appendMediaFilename('name', ''), 'name');
  assert.equal(appendMediaFilename('name', undefined), 'name');
});
