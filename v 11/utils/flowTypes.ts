// ============================================================================
// TRACEABLE AGENT NODE SYSTEM — Type Definitions
// ============================================================================
// MCP-style Agent Node Interface with tracing, reasoning, and connection logging.
// Every agent node automatically inherits visual tracing capability.
// ============================================================================

// ─── Data Type System (distinct visual colors) ──────────────────────────────
export type DataType = 'string' | 'number' | 'boolean' | 'json' | 'image' | 'audio' | 'any';

export const DATA_TYPE_COLORS: Record<DataType, { ring: string; bg: string; text: string; hex: string }> = {
  string:  { ring: 'ring-yellow-400', bg: 'bg-yellow-500',  text: 'text-yellow-400', hex: '#facc15' },
  number:  { ring: 'ring-cyan-400',   bg: 'bg-cyan-500',    text: 'text-cyan-400',   hex: '#22d3ee' },
  boolean: { ring: 'ring-orange-400', bg: 'bg-orange-500',  text: 'text-orange-400', hex: '#fb923c' },
  json:    { ring: 'ring-blue-400',   bg: 'bg-blue-500',    text: 'text-blue-400',   hex: '#60a5fa' },
  image:   { ring: 'ring-purple-400', bg: 'bg-purple-500',  text: 'text-purple-400', hex: '#c084fc' },
  audio:   { ring: 'ring-pink-400',   bg: 'bg-pink-500',    text: 'text-pink-400',   hex: '#f472b6' },
  any:     { ring: 'ring-gray-400',   bg: 'bg-gray-500',    text: 'text-gray-400',   hex: '#9ca3af' },
};

// ─── Pin System (typed input/output ports) ──────────────────────────────────
export interface Pin {
  id: string;
  label: string;
  dataType: DataType;
  required?: boolean;
}

// ─── Edge (connection between pins) ─────────────────────────────────────────
export interface FlowEdge {
  id: string;
  sourceNodeId: string;
  sourcePinId: string;
  targetNodeId: string;
  targetPinId: string;
  dataType: DataType;
}

// ─── Node Types ─────────────────────────────────────────────────────────────
export type AgentNodeType =
  | 'trigger'
  | 'llm_call'
  | 'condition'
  | 'action'
  | 'delay'
  | 'transform'
  | 'webhook'
  | 'human_handoff';

// ─── Position on Canvas ─────────────────────────────────────────────────────
export interface NodePosition {
  x: number;
  y: number;
}

// ─── Trace Records (MCP-style) ─────────────────────────────────────────────

/** <input_trace>: Records incoming data/context */
export interface InputTrace {
  timestamp: number;
  pinId: string;
  dataType: DataType;
  value: unknown;
  sourceNodeId: string;
}

/** <internal_reasoning>: Captures chain-of-thought */
export interface ReasoningStep {
  timestamp: number;
  thought: string;
  confidence: number;   // 0–1
  tokenCount?: number;
  modelId?: string;
  durationMs: number;
}

/** <connection_log>: Map of active/previous connections */
export interface ConnectionLogEntry {
  edgeId: string;
  direction: 'inbound' | 'outbound';
  connectedNodeId: string;
  dataType: DataType;
  lastDataAt: number;
  messagesCount: number;
}

// ─── Execution State ────────────────────────────────────────────────────────
export type NodeExecutionStatus =
  | 'idle'
  | 'waiting'
  | 'running'
  | 'success'
  | 'error'
  | 'skipped';

export interface NodeExecutionState {
  status: NodeExecutionStatus;
  startedAt?: number;
  completedAt?: number;
  error?: string;
  inputTraces: InputTrace[];
  reasoningSteps: ReasoningStep[];
  connectionLog: ConnectionLogEntry[];
  outputData?: Record<string, unknown>;
}

// ─── The Agent Node (full traceable interface) ──────────────────────────────
export interface AgentNode {
  id: string;
  type: AgentNodeType;
  label: string;
  icon: string;
  position: NodePosition;
  config: Record<string, unknown>;

  // Typed I/O pins
  inputs: Pin[];
  outputs: Pin[];

  // Live execution state (populated at runtime)
  execution: NodeExecutionState;

  // Visual
  collapsed?: boolean;
}

// ─── Full Flow Graph ────────────────────────────────────────────────────────
export interface AgentFlow {
  id: string;
  name: string;
  nodes: AgentNode[];
  edges: FlowEdge[];
  version: number;
  createdAt: number;
  updatedAt: number;
}

// ─── Node Template Registry ────────────────────────────────────────────────
export interface NodeTemplate {
  type: AgentNodeType;
  label: string;
  icon: string;
  category: string;
  inputs: Pin[];
  outputs: Pin[];
  defaultConfig: Record<string, unknown>;
}

export const NODE_TEMPLATE_REGISTRY: NodeTemplate[] = [
  // ── Channel Triggers ──
  {
    type: 'trigger', label: 'WhatsApp Incoming', icon: '📱', category: 'Channels',
    inputs: [],
    outputs: [
      { id: 'message', label: 'Message', dataType: 'string' },
      { id: 'sender_phone', label: 'Sender Phone', dataType: 'string' },
      { id: 'media_url', label: 'Media URL', dataType: 'string' },
    ],
    defaultConfig: { phone_number_id: '' },
  },
  {
    type: 'trigger', label: 'Instagram DM', icon: '📸', category: 'Channels',
    inputs: [],
    outputs: [
      { id: 'message', label: 'Message', dataType: 'string' },
      { id: 'sender_id', label: 'Sender ID', dataType: 'string' },
      { id: 'story_mention', label: 'Story Mention', dataType: 'boolean' },
    ],
    defaultConfig: { instagram_business_id: '' },
  },
  {
    type: 'trigger', label: 'Facebook Message', icon: '👤', category: 'Channels',
    inputs: [],
    outputs: [
      { id: 'message', label: 'Message', dataType: 'string' },
      { id: 'sender_psid', label: 'Sender PSID', dataType: 'string' },
      { id: 'postback', label: 'Postback', dataType: 'json' },
    ],
    defaultConfig: { page_id: '' },
  },
  {
    type: 'trigger', label: 'Telegram Message', icon: '✈️', category: 'Channels',
    inputs: [],
    outputs: [
      { id: 'message', label: 'Message', dataType: 'string' },
      { id: 'chat_id', label: 'Chat ID', dataType: 'string' },
      { id: 'sender', label: 'Sender', dataType: 'json' },
    ],
    defaultConfig: { bot_token: '' },
  },
  {
    type: 'action', label: 'Send WhatsApp', icon: '📱', category: 'Channels',
    inputs: [
      { id: 'to', label: 'To (Phone)', dataType: 'string', required: true },
      { id: 'message', label: 'Message', dataType: 'string', required: true },
      { id: 'media_url', label: 'Media URL', dataType: 'string' },
    ],
    outputs: [{ id: 'sent', label: 'Sent', dataType: 'boolean' }],
    defaultConfig: { phone_number_id: '' },
  },
  {
    type: 'action', label: 'Send Instagram DM', icon: '📸', category: 'Channels',
    inputs: [
      { id: 'recipient_id', label: 'Recipient ID', dataType: 'string', required: true },
      { id: 'message', label: 'Message', dataType: 'string', required: true },
    ],
    outputs: [{ id: 'sent', label: 'Sent', dataType: 'boolean' }],
    defaultConfig: { instagram_business_id: '' },
  },
  {
    type: 'action', label: 'Send Facebook DM', icon: '👤', category: 'Channels',
    inputs: [
      { id: 'psid', label: 'Page-Scoped ID', dataType: 'string', required: true },
      { id: 'message', label: 'Message', dataType: 'string', required: true },
    ],
    outputs: [{ id: 'sent', label: 'Sent', dataType: 'boolean' }],
    defaultConfig: { page_id: '' },
  },

  // ── Generic Triggers ──
  {
    type: 'trigger', label: 'New Message', icon: '💬', category: 'Triggers',
    inputs: [],
    outputs: [
      { id: 'message', label: 'Message', dataType: 'string' },
      { id: 'sender', label: 'Sender', dataType: 'json' },
      { id: 'channel', label: 'Channel', dataType: 'string' },
    ],
    defaultConfig: { channel: 'any' },
  },
  {
    type: 'trigger', label: 'Form Submitted', icon: '📝', category: 'Triggers',
    inputs: [],
    outputs: [
      { id: 'formData', label: 'Form Data', dataType: 'json' },
      { id: 'submitter', label: 'Submitter', dataType: 'json' },
    ],
    defaultConfig: { formId: '' },
  },
  {
    type: 'trigger', label: 'Scheduled', icon: '⏰', category: 'Triggers',
    inputs: [],
    outputs: [{ id: 'timestamp', label: 'Timestamp', dataType: 'number' }],
    defaultConfig: { cron: '0 9 * * *' },
  },
  {
    type: 'trigger', label: 'Webhook Received', icon: '🔗', category: 'Triggers',
    inputs: [],
    outputs: [
      { id: 'body', label: 'Body', dataType: 'json' },
      { id: 'headers', label: 'Headers', dataType: 'json' },
    ],
    defaultConfig: { method: 'POST' },
  },

  // ── AI / LLM ──
  {
    type: 'llm_call', label: 'AI Generate', icon: '🧠', category: 'AI',
    inputs: [
      { id: 'prompt', label: 'Prompt', dataType: 'string', required: true },
      { id: 'context', label: 'Context', dataType: 'json' },
    ],
    outputs: [
      { id: 'response', label: 'Response', dataType: 'string' },
      { id: 'reasoning', label: 'Reasoning', dataType: 'json' },
      { id: 'tokens', label: 'Token Count', dataType: 'number' },
    ],
    defaultConfig: { model: 'gemini-3-flash-preview', temperature: 0.7, maxTokens: 1024 },
  },
  {
    type: 'llm_call', label: 'AI Classify', icon: '🏷️', category: 'AI',
    inputs: [
      { id: 'text', label: 'Text', dataType: 'string', required: true },
      { id: 'labels', label: 'Labels', dataType: 'json', required: true },
    ],
    outputs: [
      { id: 'label', label: 'Label', dataType: 'string' },
      { id: 'confidence', label: 'Confidence', dataType: 'number' },
    ],
    defaultConfig: { model: 'gemini-flash-lite-latest' },
  },
  {
    type: 'llm_call', label: 'AI Summarize', icon: '📋', category: 'AI',
    inputs: [
      { id: 'content', label: 'Content', dataType: 'string', required: true },
    ],
    outputs: [
      { id: 'summary', label: 'Summary', dataType: 'string' },
      { id: 'keyPoints', label: 'Key Points', dataType: 'json' },
    ],
    defaultConfig: { model: 'gemini-3-flash-preview', style: 'concise' },
  },

  // ── Conditions ──
  {
    type: 'condition', label: 'If / Else', icon: '🔀', category: 'Logic',
    inputs: [{ id: 'value', label: 'Value', dataType: 'any', required: true }],
    outputs: [
      { id: 'true', label: 'True', dataType: 'any' },
      { id: 'false', label: 'False', dataType: 'any' },
    ],
    defaultConfig: { field: '', operator: 'equals', compareTo: '' },
  },
  {
    type: 'condition', label: 'Switch', icon: '🔃', category: 'Logic',
    inputs: [{ id: 'value', label: 'Value', dataType: 'string', required: true }],
    outputs: [
      { id: 'case_1', label: 'Case 1', dataType: 'any' },
      { id: 'case_2', label: 'Case 2', dataType: 'any' },
      { id: 'default', label: 'Default', dataType: 'any' },
    ],
    defaultConfig: { cases: {} },
  },

  // ── Actions ──
  {
    type: 'action', label: 'Send Reply', icon: '💬', category: 'Actions',
    inputs: [
      { id: 'message', label: 'Message', dataType: 'string', required: true },
      { id: 'channel', label: 'Channel', dataType: 'string' },
    ],
    outputs: [{ id: 'sent', label: 'Sent', dataType: 'boolean' }],
    defaultConfig: {},
  },
  {
    type: 'action', label: 'Send Email', icon: '📧', category: 'Actions',
    inputs: [
      { id: 'to', label: 'To', dataType: 'string', required: true },
      { id: 'subject', label: 'Subject', dataType: 'string', required: true },
      { id: 'body', label: 'Body', dataType: 'string', required: true },
    ],
    outputs: [{ id: 'sent', label: 'Sent', dataType: 'boolean' }],
    defaultConfig: {},
  },
  {
    type: 'action', label: 'HTTP Request', icon: '⚡', category: 'Actions',
    inputs: [
      { id: 'url', label: 'URL', dataType: 'string', required: true },
      { id: 'body', label: 'Body', dataType: 'json' },
    ],
    outputs: [
      { id: 'response', label: 'Response', dataType: 'json' },
      { id: 'status', label: 'Status', dataType: 'number' },
    ],
    defaultConfig: { method: 'POST', headers: {} },
  },
  {
    type: 'action', label: 'Add Tag', icon: '🏷️', category: 'Actions',
    inputs: [{ id: 'tag', label: 'Tag', dataType: 'string', required: true }],
    outputs: [{ id: 'done', label: 'Done', dataType: 'boolean' }],
    defaultConfig: {},
  },
  {
    type: 'action', label: 'Notify Team', icon: '🔔', category: 'Actions',
    inputs: [{ id: 'message', label: 'Message', dataType: 'string', required: true }],
    outputs: [{ id: 'done', label: 'Done', dataType: 'boolean' }],
    defaultConfig: {},
  },

  // ── Transform ──
  {
    type: 'transform', label: 'JSON Extract', icon: '🔧', category: 'Transform',
    inputs: [{ id: 'input', label: 'JSON Input', dataType: 'json', required: true }],
    outputs: [{ id: 'value', label: 'Value', dataType: 'any' }],
    defaultConfig: { path: '$.data' },
  },
  {
    type: 'transform', label: 'Template', icon: '📄', category: 'Transform',
    inputs: [{ id: 'variables', label: 'Variables', dataType: 'json', required: true }],
    outputs: [{ id: 'text', label: 'Text', dataType: 'string' }],
    defaultConfig: { template: 'Hello {{name}}!' },
  },

  // ── Flow Control ──
  {
    type: 'delay', label: 'Wait', icon: '⏲️', category: 'Flow Control',
    inputs: [{ id: 'trigger', label: 'Trigger', dataType: 'any' }],
    outputs: [{ id: 'continue', label: 'Continue', dataType: 'any' }],
    defaultConfig: { minutes: 5 },
  },
  {
    type: 'human_handoff', label: 'Human Handoff', icon: '🙋', category: 'Flow Control',
    inputs: [
      { id: 'context', label: 'Context', dataType: 'json', required: true },
      { id: 'reason', label: 'Reason', dataType: 'string' },
    ],
    outputs: [{ id: 'resolved', label: 'Resolved', dataType: 'boolean' }],
    defaultConfig: { team: 'support' },
  },
];

// ─── Helper: Create an AgentNode from a template ────────────────────────────
let _nodeIdSeq = 0;
export function createNodeFromTemplate(
  template: NodeTemplate,
  position: NodePosition,
): AgentNode {
  return {
    id: `node_${++_nodeIdSeq}_${Date.now()}`,
    type: template.type,
    label: template.label,
    icon: template.icon,
    position,
    config: { ...template.defaultConfig },
    inputs: template.inputs.map(p => ({ ...p })),
    outputs: template.outputs.map(p => ({ ...p })),
    execution: {
      status: 'idle',
      inputTraces: [],
      reasoningSteps: [],
      connectionLog: [],
    },
  };
}

// ─── Helper: Validate an edge's type compatibility ──────────────────────────
export function validateEdge(
  sourcePin: Pin,
  targetPin: Pin,
): { valid: boolean; reason?: string } {
  if (sourcePin.dataType === 'any' || targetPin.dataType === 'any') {
    return { valid: true };
  }
  if (sourcePin.dataType !== targetPin.dataType) {
    return {
      valid: false,
      reason: `Type mismatch: ${sourcePin.dataType} → ${targetPin.dataType}`,
    };
  }
  return { valid: true };
}

// ─── Helper: Detect cycles in the graph ─────────────────────────────────────
export function hasCycle(nodes: AgentNode[], edges: FlowEdge[]): boolean {
  const adj = new Map<string, string[]>();
  for (const n of nodes) adj.set(n.id, []);
  for (const e of edges) {
    adj.get(e.sourceNodeId)?.push(e.targetNodeId);
  }

  const visited = new Set<string>();
  const stack = new Set<string>();

  function dfs(nodeId: string): boolean {
    if (stack.has(nodeId)) return true;
    if (visited.has(nodeId)) return false;
    visited.add(nodeId);
    stack.add(nodeId);
    for (const neighbor of adj.get(nodeId) || []) {
      if (dfs(neighbor)) return true;
    }
    stack.delete(nodeId);
    return false;
  }

  for (const n of nodes) {
    if (dfs(n.id)) return true;
  }
  return false;
}

// ─── Helper: Topological sort for execution order ───────────────────────────
export function topologicalSort(nodes: AgentNode[], edges: FlowEdge[]): AgentNode[] {
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  const nodeMap = new Map<string, AgentNode>();

  for (const n of nodes) {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
    nodeMap.set(n.id, n);
  }
  for (const e of edges) {
    adj.get(e.sourceNodeId)?.push(e.targetNodeId);
    inDegree.set(e.targetNodeId, (inDegree.get(e.targetNodeId) || 0) + 1);
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree) {
    if (deg === 0) queue.push(id);
  }

  const sorted: AgentNode[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    sorted.push(nodeMap.get(current)!);
    for (const neighbor of adj.get(current) || []) {
      const newDeg = (inDegree.get(neighbor) || 1) - 1;
      inDegree.set(neighbor, newDeg);
      if (newDeg === 0) queue.push(neighbor);
    }
  }

  return sorted;
}
