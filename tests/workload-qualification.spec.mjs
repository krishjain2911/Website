import assert from 'node:assert/strict';
import { evaluateWorkload, WORKLOAD_DEFAULTS } from '../src/components/playground/workloadQualification.ts';

// (0,0,0,*,*) -> rpa
assert.equal(evaluateWorkload({ entropy: 0, branching: 0, context: 0, delayCost: 1, blastRadius: 2 }).branchId, 'rpa');
assert.equal(evaluateWorkload({ entropy: 0, branching: 0, context: 0, delayCost: 0, blastRadius: 0 }).score, 0);
assert.equal(evaluateWorkload({ entropy: 0, branching: 0, context: 0, delayCost: 0, blastRadius: 0 }).branchId, 'rpa');

// (0,0,2,*,*) -> rpa regardless of context
assert.equal(evaluateWorkload({ entropy: 0, branching: 0, context: 2, delayCost: 1, blastRadius: 2 }).branchId, 'rpa');
assert.equal(evaluateWorkload({ entropy: 0, branching: 0, context: 2, delayCost: 2, blastRadius: 2 }).branchId, 'rpa');

// (1,0,*,*,*) and (2,0,*,*,*) -> extraction
assert.equal(evaluateWorkload({ entropy: 1, branching: 0, context: 0, delayCost: 0, blastRadius: 0 }).branchId, 'extraction');
assert.equal(evaluateWorkload({ entropy: 2, branching: 0, context: 2, delayCost: 2, blastRadius: 2 }).branchId, 'extraction');

// (*,1,0,*,2) and (*,2,1,*,2) -> copilot
assert.equal(evaluateWorkload({ entropy: 0, branching: 1, context: 0, delayCost: 1, blastRadius: 2 }).branchId, 'copilot');
assert.equal(evaluateWorkload({ entropy: 2, branching: 2, context: 1, delayCost: 2, blastRadius: 2 }).branchId, 'copilot');

// (*,1,2,*,2) -> agent (with guardrail banner)
const midAgent = evaluateWorkload({ entropy: 0, branching: 1, context: 2, delayCost: 1, blastRadius: 2 });
assert.equal(midAgent.branchId, 'agent');
assert.equal(midAgent.showGuardrail, true);

// defaults (2,2,2,1,2) -> agent, score 92, guardrail true
const defRes = evaluateWorkload(WORKLOAD_DEFAULTS);
assert.equal(defRes.branchId, 'agent');
assert.equal(defRes.score, 92);
assert.equal(defRes.showGuardrail, true);

console.log('ALL WORKLOAD QUALIFICATION UNIT ASSERTIONS PASSED');
