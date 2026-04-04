/**
 * flowExecutor.ts — Visual Flow Execution Engine (E-2).
 *
 * Executes a node-graph flow built in VisualFlowBuilder.
 * Each flow is a directed acyclic graph stored as:
 *   - nodes: array of { id, type, data }
 *   - edges: array of { source, target, sourceHandle? }
 *
 * Node types supported:
 *   trigger    — entry point; matched by triggerType
 *   condition  — evaluates a field from context, branches yes/no
 *   action     — executes an action (same action types as automationEngine)
 *   delay      — records a deferred execution (fire-and-forget for now)
 *   send_message — sends a message back via channel provider
 *
 * Flows are stored in the `automation_flows` table with columns:
 *   id, workspace_id, name, active, nodes (jsonb), edges (jsonb)
 */

import { getSupabase } from '../lib/supabase.js';
import { fireAutomationEvent } from './automationEngine.js';

// ── Node types ────────────────────────────────────────────────────────────────
interface FlowNode {
  id: string;
  type: 'trigger' | 'condition' | 'action' | 'delay' | 'send_message' | string;
  data: Record<string, any>;
}

interface FlowEdge {
  source: string;
  target: string;
  sourceHandle?: string; // 'yes' | 'no' for condition nodes
}

interface Flow {
  id: string;
  workspace_id: string;
  name: string;
  active: boolean;
  nodes: FlowNode[];
  edges: FlowEdge[];
}

// ── Context passed through the graph ─────────────────────────────────────────
interface ExecutionContext {
  workspaceId: string;
  triggerType: string;
  payload: Record<string, any>;
}

// ── Condition evaluation ──────────────────────────────────────────────────────
function evalFlowCondition(node: FlowNode, ctx: ExecutionContext): boolean {
  const { field, operator, value } = node.data as {
    field: string;
    operator: string;
    value: string;
  };
  const fieldVal = String(ctx.payload[field] ?? '');
  const compare  = String(value ?? '');
  switch (operator) {
    case 'equals':        return fieldVal === compare;
    case 'not_equals':    return fieldVal !== compare;
    case 'contains':      return fieldVal.toLowerCase().includes(compare.toLowerCase());
    case 'not_contains':  return !fieldVal.toLowerCase().includes(compare.toLowerCase());
    case 'greater_than':  return Number(fieldVal) > Number(compare);
    case 'less_than':     return Number(fieldVal) < Number(compare);
    case 'exists':        return fieldVal !== '' && fieldVal !== 'undefined';
    default:              return true;
  }
}

// ── Action execution ──────────────────────────────────────────────────────────
async function executeActionNode(node: FlowNode, ctx: ExecutionContext): Promise<void> {
  const supabase = getSupabase();
  const cfg = node.data;

  switch (cfg.actionType) {
    case 'webhook': {
      if (!cfg.url) break;
      await fetch(String(cfg.url), {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ ...ctx.payload, _flow_id: ctx.payload._flow_id }),
      }).catch(err => console.error('[FlowExecutor] webhook failed:', err.message));
      break;
    }

    case 'create_task': {
      await supabase.from('tasks').insert([{
        workspace_id: ctx.workspaceId,
        title:        cfg.title || `Follow-up: ${ctx.payload.contact_name || 'Contact'}`,
        customer:     ctx.payload.contact_name || '',
        tag:          cfg.tag       || 'flow',
        tag_color:    cfg.tag_color || 'bg-purple-100 text-purple-700',
        status:       cfg.status    || 'new-lead',
        priority:     cfg.priority  || 'Medium',
        due_date:     cfg.due_date  || new Date(Date.now() + 86_400_000).toISOString().split('T')[0],
        created_at:   new Date().toISOString(),
      }]);
      break;
    }

    case 'update_contact': {
      const contactId = ctx.payload.contact_id;
      if (!contactId) break;
      const updates: Record<string, string> = {};
      if (cfg.status) updates.status = cfg.status;
      if (cfg.stage)  updates.stage  = cfg.stage;
      if (Object.keys(updates).length > 0) {
        await supabase.from('contacts')
          .update(updates)
          .eq('id', contactId)
          .eq('workspace_id', ctx.workspaceId);
      }
      break;
    }

    case 'add_tag': {
      const contactId = ctx.payload.contact_id;
      if (!contactId || !cfg.tag) break;
      const { data: existing } = await supabase
        .from('contacts')
        .select('tags')
        .eq('id', contactId)
        .eq('workspace_id', ctx.workspaceId)
        .maybeSingle();
      const tags: string[] = Array.isArray(existing?.tags) ? existing.tags : [];
      const newTag = String(cfg.tag);
      if (!tags.includes(newTag)) {
        await supabase.from('contacts')
          .update({ tags: [...tags, newTag] })
          .eq('id', contactId)
          .eq('workspace_id', ctx.workspaceId);
      }
      break;
    }

    case 'send_notification': {
      await supabase.from('notifications').insert([{
        workspace_id: ctx.workspaceId,
        title:        cfg.title   || 'Flow Alert',
        message:      cfg.message || `Flow triggered by ${ctx.triggerType}`,
        type:         'flow',
        read:         false,
        metadata:     ctx.payload,
        created_at:   new Date().toISOString(),
      }]);
      break;
    }

    default:
      console.log(`[FlowExecutor] Unhandled action type: "${cfg.actionType}"`);
  }
}

// ── Graph traversal ───────────────────────────────────────────────────────────
async function traverseGraph(
  nodes: FlowNode[],
  edges: FlowEdge[],
  currentNodeId: string,
  ctx: ExecutionContext,
  visited: Set<string> = new Set()
): Promise<void> {
  if (visited.has(currentNodeId)) return; // prevent cycles
  visited.add(currentNodeId);

  const node = nodes.find(n => n.id === currentNodeId);
  if (!node) return;

  let outHandle: string | undefined;

  switch (node.type) {
    case 'trigger':
      // Entry point — just continue to children
      outHandle = undefined;
      break;

    case 'condition': {
      const result = evalFlowCondition(node, ctx);
      outHandle = result ? 'yes' : 'no';
      break;
    }

    case 'action':
      await executeActionNode(node, ctx);
      outHandle = undefined;
      break;

    case 'send_message':
      // Store as notification (actual channel send would require provider context)
      void Promise.resolve(
        getSupabase().from('notifications').insert([{
          workspace_id: ctx.workspaceId,
          title:        'Flow Message',
          message:      String(node.data.message || ''),
          type:         'flow_message',
          read:         false,
          metadata:     ctx.payload,
          created_at:   new Date().toISOString(),
        }])
      ).catch(() => {});
      outHandle = undefined;
      break;

    case 'delay':
      // Deferred execution: log intent but don't actually wait server-side
      console.log(`[FlowExecutor] Delay node ${node.id}: ${node.data.delay_seconds}s (deferred)`);
      outHandle = undefined;
      break;

    default:
      outHandle = undefined;
  }

  // Find all outgoing edges that match the outHandle (or any edge if outHandle is undefined)
  const nextEdges = edges.filter(e =>
    e.source === currentNodeId &&
    (outHandle === undefined || e.sourceHandle === outHandle || e.sourceHandle === undefined)
  );

  for (const edge of nextEdges) {
    await traverseGraph(nodes, edges, edge.target, ctx, visited);
  }
}

// ── Public API ────────────────────────────────────────────────────────────────
/**
 * Execute all active flows for the given workspace whose trigger matches triggerType.
 *
 * @example
 *   await executeFlows(workspaceId, 'booking_created', { contact_name: 'Alice', date: '2026-04-10' });
 */
export async function executeFlows(
  workspaceId: string,
  triggerType: string,
  payload: Record<string, any>
): Promise<void> {
  try {
    const supabase = getSupabase();

    const { data: flows } = await supabase
      .from('automation_flows')
      .select('id, workspace_id, name, active, nodes, edges')
      .eq('workspace_id', workspaceId)
      .eq('active', true);

    if (!flows || flows.length === 0) return;

    const enriched = { ...payload, _trigger: triggerType, workspace_id: workspaceId };

    for (const flow of flows as Flow[]) {
      const nodes: FlowNode[] = Array.isArray(flow.nodes) ? flow.nodes : [];
      const edges: FlowEdge[] = Array.isArray(flow.edges) ? flow.edges : [];

      // Find trigger nodes that match this triggerType
      const triggerNodes = nodes.filter(n =>
        n.type === 'trigger' &&
        (String(n.data.triggerType || n.data.trigger || '').toLowerCase() === triggerType.toLowerCase() ||
         String(n.data.triggerType || n.data.trigger || '').toLowerCase() === '*')
      );

      if (triggerNodes.length === 0) continue;

      const ctx: ExecutionContext = {
        workspaceId,
        triggerType,
        payload: { ...enriched, _flow_id: flow.id },
      };

      for (const triggerNode of triggerNodes) {
        await traverseGraph(nodes, edges, triggerNode.id, ctx);
      }
    }
  } catch (err: any) {
    console.error('[FlowExecutor] executeFlows error:', err.message);
  }
}
