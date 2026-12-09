export type BlueprintBlockId = 'reasoning' | 'orchestration' | 'tools' | 'context' | 'evals';
export type BlueprintIconName = 'cpu' | 'layers' | 'server' | 'database' | 'shield';

export interface BlueprintBlock {
  id: BlueprintBlockId;
  num: string;
  shortLabel: string;
  iconName: BlueprintIconName;
  tagline: string;
  title: string;
  description: string;
  role: string;
  example: string;
  specs: readonly string[];
}

export const BLUEPRINT_BLOCKS: readonly BlueprintBlock[] = [
  {
    id: 'reasoning',
    num: '01',
    shortLabel: 'Reasoning LLMs',
    iconName: 'cpu',
    tagline: 'COMPONENT 01 // COGNITION ENGINE',
    title: 'Reasoning LLMs & Multi-Step Planning',
    description:
      'Decomposes complex manufacturing goals into verifiable sub-tasks, interprets unstructured engineering specs, and evaluates policy constraints before acting.',
    role: 'Acts as the analytical brain, translating ambiguous RFQs, shift logs and maintenance alerts into structured execution plans.',
    example:
      'Parses a long customer RFQ PDF, extracts material tolerances, and identifies missing commercial terms automatically.',
    specs: [
      'Sovereign On-Prem Models (Llama / Mistral / Qwen)',
      'Deterministic JSON Schema Outputs',
      'Chain-of-Thought Reasoning',
      'Constraint & Policy Validation',
    ],
  },
  {
    id: 'orchestration',
    num: '02',
    shortLabel: 'Orchestration',
    iconName: 'layers',
    tagline: 'COMPONENT 02 // CONTROL & ROUTING',
    title: 'Agent Orchestration & State Layer',
    description:
      'Coordinates specialized sub-agents (Extractor, Pricer, Validator), manages state and retries, enforces guardrails, and routes exceptions to human operators.',
    role: 'Acts as the plant floor supervisor, sequencing specialist agents, handling handoffs and enforcing human-in-the-loop gates.',
    example:
      'Routes extracted RFQ specs in parallel to Inventory and Pricing agents, then pauses at a manager sign-off gate if margin falls below policy.',
    specs: [
      'Multi-Agent Supervisor Routing',
      'Parallel Sub-Agent Execution',
      'Human-in-the-Loop Escalation Gates',
      'Deterministic State & Retry Recovery',
    ],
  },
  {
    id: 'tools',
    num: '03',
    shortLabel: 'Tools & APIs',
    iconName: 'server',
    tagline: 'COMPONENT 03 // EXECUTION & INTEGRATION',
    title: 'Tools & ERP / MES API Connectors',
    description:
      'Gives agents governed read/write capabilities across SAP, Oracle, custom SQL databases, inventory tables and shop-floor MES endpoints.',
    role: 'Acts as the hands of the system, safely querying live enterprise records and staging transactions without brittle screen scraping.',
    example:
      'Executes live SAP RFC/OData calls to check bar stock, fetch CNC machine hour rates and reserve spare parts.',
    specs: [
      'Role-Based API Permission Scopes',
      'Read-First / Write-After-Approval Guardrails',
      'REST / OData / SAP RFC Connectors',
      'Schema-Validated Tool Calling',
    ],
  },
  {
    id: 'context',
    num: '04',
    shortLabel: 'Enterprise Context',
    iconName: 'database',
    tagline: 'COMPONENT 04 // INSTITUTIONAL MEMORY',
    title: 'Enterprise Context & Domain Knowledge',
    description:
      "Grounds agent reasoning in your plant's live operational context: past winning quotes, SOP manuals, BOM revisions, material tolerances and supplier history.",
    role: 'Replaces generic AI guesswork with verified engineering standards, customer tier rules and historical plant memory.',
    example:
      'Cross-references the latest CAD drawing revision against ISO quality SOPs and historical customer discount thresholds.',
    specs: [
      'Hybrid Semantic + Structured Context Retrieval',
      'CAD & SOP Revision Version Awareness',
      'Customer & Vendor History Graph',
      'Zero External Data Retention',
    ],
  },
  {
    id: 'evals',
    num: '05',
    shortLabel: 'Agent Evals & Observability',
    iconName: 'shield',
    tagline: 'COMPONENT 05 // TRUST & TELEMETRY',
    title: 'Agent Evals & Observability',
    description:
      'Continuously evaluates reasoning accuracy, latency and hallucination guardrails while providing end-to-end trace telemetry and human-override audit logs.',
    role: 'Gives engineering leadership full visibility into why an agent made a recommendation and demonstrates production reliability.',
    example:
      'Tracks extraction accuracy over time, logs every manager margin adjustment, and alerts on model drift or latency spikes.',
    specs: [
      'Automated Accuracy & Regression Evals',
      'Step-by-Step Execution Traceability',
      'Human Override & Audit Trail Logs',
      'Latency, Cost & Drift Alerting',
    ],
  },
] as const;
