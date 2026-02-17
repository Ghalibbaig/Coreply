import { useState, useCallback, useRef } from 'react';
import {
  AgentNode,
  FlowEdge,
  NodeExecutionStatus,
  InputTrace,
  ReasoningStep,
  ConnectionLogEntry,
} from '../utils/flowTypes';

// ============================================================================
// useFlowTracing — Live Trace Engine
// ============================================================================
// Real-time execution tracing for the Visual Flow Builder.
// Provides push-based trace events that render without blocking the canvas.
// Uses batched state updates so high-frequency tool calls don't cause lag.
// ============================================================================

export interface TraceEvent {
  id: string;
  nodeId: string;
  type: 'status_change' | 'input_received' | 'reasoning' | 'output_emitted' | 'error';
  timestamp: number;
  data: Record<string, unknown>;
}

interface FlowTracingState {
  isTracing: boolean;
  nodeStates: Map<string, NodeExecutionStatus>;
  activeNodeId: string | null;
  traceLog: TraceEvent[];
  executionOrder: string[];
}

export function useFlowTracing() {
  const [state, setState] = useState<FlowTracingState>({
    isTracing: false,
    nodeStates: new Map(),
    activeNodeId: null,
    traceLog: [],
    executionOrder: [],
  });

  const traceIdRef = useRef(0);
  const batchRef = useRef<TraceEvent[]>([]);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Batched flush — aggregates rapid events into 16ms frames for smooth rendering
  const flushBatch = useCallback(() => {
    if (batchRef.current.length === 0) return;
    const events = [...batchRef.current];
    batchRef.current = [];
    setState(prev => ({
      ...prev,
      traceLog: [...prev.traceLog, ...events].slice(-500), // keep last 500
    }));
  }, []);

  const pushEvent = useCallback((event: Omit<TraceEvent, 'id' | 'timestamp'>) => {
    const full: TraceEvent = {
      ...event,
      id: `trace_${++traceIdRef.current}`,
      timestamp: Date.now(),
    };
    batchRef.current.push(full);

    // Debounce flush to ~16ms (1 frame)
    if (!flushTimerRef.current) {
      flushTimerRef.current = setTimeout(() => {
        flushBatch();
        flushTimerRef.current = null;
      }, 16);
    }
  }, [flushBatch]);

  const setNodeStatus = useCallback((nodeId: string, status: NodeExecutionStatus) => {
    setState(prev => {
      const next = new Map(prev.nodeStates);
      next.set(nodeId, status);
      return {
        ...prev,
        nodeStates: next,
        activeNodeId: status === 'running' ? nodeId : prev.activeNodeId,
        executionOrder: status === 'running'
          ? [...prev.executionOrder, nodeId]
          : prev.executionOrder,
      };
    });
    pushEvent({ nodeId, type: 'status_change', data: { status } });
  }, [pushEvent]);

  const recordInput = useCallback((nodeId: string, trace: InputTrace) => {
    pushEvent({ nodeId, type: 'input_received', data: trace as unknown as Record<string, unknown> });
  }, [pushEvent]);

  const recordReasoning = useCallback((nodeId: string, step: ReasoningStep) => {
    pushEvent({ nodeId, type: 'reasoning', data: step as unknown as Record<string, unknown> });
  }, [pushEvent]);

  const recordOutput = useCallback((nodeId: string, output: Record<string, unknown>) => {
    pushEvent({ nodeId, type: 'output_emitted', data: output });
  }, [pushEvent]);

  const recordError = useCallback((nodeId: string, error: string) => {
    setNodeStatus(nodeId, 'error');
    pushEvent({ nodeId, type: 'error', data: { error } });
  }, [pushEvent, setNodeStatus]);

  const startTracing = useCallback((nodes: AgentNode[]) => {
    const nodeStates = new Map<string, NodeExecutionStatus>();
    nodes.forEach(n => nodeStates.set(n.id, 'idle'));
    setState({
      isTracing: true,
      nodeStates,
      activeNodeId: null,
      traceLog: [],
      executionOrder: [],
    });
  }, []);

  const stopTracing = useCallback(() => {
    setState(prev => ({ ...prev, isTracing: false, activeNodeId: null }));
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    flushBatch();
  }, [flushBatch]);

  const resetTracing = useCallback(() => {
    setState({
      isTracing: false,
      nodeStates: new Map(),
      activeNodeId: null,
      traceLog: [],
      executionOrder: [],
    });
    batchRef.current = [];
  }, []);

  return {
    ...state,
    setNodeStatus,
    recordInput,
    recordReasoning,
    recordOutput,
    recordError,
    startTracing,
    stopTracing,
    resetTracing,
  };
}
