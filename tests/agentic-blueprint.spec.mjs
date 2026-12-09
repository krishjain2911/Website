import assert from 'node:assert/strict';
import { BLUEPRINT_BLOCKS } from '../src/components/playground/agenticBlueprint.ts';

assert.equal(BLUEPRINT_BLOCKS.length, 5);
assert.deepEqual(
  BLUEPRINT_BLOCKS.map((b) => b.num),
  ['01', '02', '03', '04', '05'],
);
assert.deepEqual(
  BLUEPRINT_BLOCKS.map((b) => b.id),
  ['reasoning', 'orchestration', 'tools', 'context', 'evals'],
);

for (const block of BLUEPRINT_BLOCKS) {
  assert.ok(block.tagline.startsWith(`COMPONENT ${block.num} // `));
  assert.ok(block.title.length > 0);
  assert.ok(block.description.length > 0);
  assert.ok(block.role.length > 0);
  assert.ok(block.example.length > 0);
  assert.equal(block.specs.length, 4);
}

// Block 05 must contain no specific numeric pass-rate percentage claims
const evalsBlock = BLUEPRINT_BLOCKS[4];
assert.ok(!/\d+%/.test(`${evalsBlock.description} ${evalsBlock.role} ${evalsBlock.example}`));

console.log('ALL AGENTIC BLUEPRINT UNIT ASSERTIONS PASSED');
