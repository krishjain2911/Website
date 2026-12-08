export type ParamKey = 'entropy' | 'branching' | 'context' | 'delayCost' | 'blastRadius';
export type LevelValue = 0 | 1 | 2;
export type BranchId = 'rpa' | 'extraction' | 'copilot' | 'agent';

export interface QualificationState {
  entropy: LevelValue | number;
  branching: LevelValue | number;
  context: LevelValue | number;
  delayCost: LevelValue | number;
  blastRadius: LevelValue | number;
}

export interface BranchSpec {
  id: BranchId;
  pill: string;
  title: string;
  advice: string;
  tags: readonly string[];
}

export interface QualificationResult {
  score: number;
  branchId: BranchId;
  branch: BranchSpec;
  showGuardrail: boolean;
}

export const WORKLOAD_DEFAULTS: QualificationState = {
  entropy: 2,
  branching: 2,
  context: 2,
  delayCost: 1,
  blastRadius: 2,
};

export const WORKLOAD_BRANCHES: readonly BranchSpec[] = [
  {
    id: 'rpa',
    pill: 'DO NOT USE AI — USE RPA',
    title: 'Deterministic Rules & Scripted API / RPA Pipeline',
    advice:
      'Skip the LLM entirely. Your inputs are structured and logic is deterministic—use scheduled SQL jobs, SAP RFC connectors, or traditional RPA to eliminate hallucination risk and token cost.',
    tags: [
      'Deterministic Python / Node',
      'Direct SAP OData / RFC',
      'Zero Token Latency',
      '100% Rule Predictability',
    ],
  },
  {
    id: 'extraction',
    pill: 'LLM EXTRACTION PIPELINE',
    title: 'Single-Pass Structured Extraction (No Agent Loop Needed)',
    advice:
      'Skip the Agent. Deploy a lightweight LLM Extraction pipeline (e.g., open-source Llama/Qwen via vLLM + Instructor/Outlines) to save 70% on token latency while enforcing strict JSON schemas.',
    tags: [
      'Llama / Qwen via vLLM',
      'Instructor / Outlines JSON',
      '70% Lower Token Latency',
      'Single-Pass Validation',
    ],
  },
  {
    id: 'copilot',
    pill: 'HUMAN-COPILOT',
    title: 'Interactive Operator Copilot with Supervised Drafts',
    advice:
      'Deploy a Human-Copilot workbench (OutSystems UI + Sovereign RAG). The model synthesizes SOPs, highlights anomalies, and drafts recommendations while an engineer executes the final step.',
    tags: [
      'Sovereign RAG + Reranker',
      'OutSystems Operator UI',
      'Side-by-Side Evidence View',
      'Operator-Triggered Action',
    ],
  },
  {
    id: 'agent',
    pill: 'AUTONOMOUS AGENT',
    title: 'Governed Multi-Agent Orchestration + HITL Sign-Off',
    advice:
      'High entropy, dynamic branching, and multi-system lookups justify a full Agentic System: LangGraph/OutSystems orchestrator coordinating specialist sub-agents with Sovereign vLLM inference and human sign-off gates.',
    tags: [
      'Multi-Agent Supervisor',
      'vLLM + Outlines + SAP APIs',
      'OutSystems HITL Workbench',
      'Langfuse / OTel Tracing',
    ],
  },
] as const;

const BRANCH_BY_ID: Record<BranchId, BranchSpec> = {
  rpa: WORKLOAD_BRANCHES[0],
  extraction: WORKLOAD_BRANCHES[1],
  copilot: WORKLOAD_BRANCHES[2],
  agent: WORKLOAD_BRANCHES[3],
};

export function evaluateWorkload(state: QualificationState): QualificationResult {
  const score = Math.min(
    100,
    Math.round(
      state.entropy * 14 +
        state.branching * 14 +
        state.context * 11 +
        state.delayCost * 8 +
        state.blastRadius * 3,
    ),
  );

  let branchId: BranchId;
  if (state.entropy === 0 && state.branching === 0) {
    branchId = 'rpa';
  } else if (state.entropy >= 1 && state.branching === 0) {
    branchId = 'extraction';
  } else if (state.branching >= 1 && state.blastRadius === 2 && state.context <= 1) {
    branchId = 'copilot';
  } else {
    branchId = 'agent';
  }

  return {
    score,
    branchId,
    branch: BRANCH_BY_ID[branchId],
    showGuardrail: state.blastRadius === 2,
  };
}

export function scoreToHue(score: number): number {
  const s = Math.max(0, Math.min(100, score));
  if (s <= 40) return 10 + (s / 40) * 28;
  if (s <= 70) return 38 + ((s - 40) / 30) * 54;
  return 92 + ((s - 70) / 30) * 48;
}
