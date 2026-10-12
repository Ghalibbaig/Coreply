import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import { PlusIcon } from './icons/PlusIcon';
import { TrashIcon } from './icons/TrashIcon';
import { CloseIcon } from './icons/CloseIcon';
import {
  AgentNode,
  AgentNodeType,
  FlowEdge,
  NodePosition,
  Pin,
  NodeTemplate,
  NODE_TEMPLATE_REGISTRY,
  DATA_TYPE_COLORS,
  DataType,
  createNodeFromTemplate,
  validateEdge,
  hasCycle,
  topologicalSort,
  NodeExecutionStatus,
} from '../utils/flowTypes';
import { useFlowTracing, TraceEvent } from '../hooks/useFlowTracing';

// ─── Backwards-compat re-export ─────────────────────────────────────────────
// AutomationsTab still imports `FlowNode` — alias to new AgentNode
export type FlowNode = AgentNode;

// ─── Props ──────────────────────────────────────────────────────────────────
interface VisualFlowBuilderProps {
  nodes: AgentNode[];
  edges?: FlowEdge[];
  onNodesChange: (nodes: AgentNode[]) => void;
  onEdgesChange?: (edges: FlowEdge[]) => void;
  onSave: (nodes: AgentNode[], edges: FlowEdge[]) => void;
  onClose: () => void;
  readOnly?: boolean;
}

// ─── Layout constants ───────────────────────────────────────────────────────
const NODE_WIDTH = 280;
const NODE_HEADER_H = 48;
const PIN_ROW_H = 28;
const GRID_SIZE = 20;
const CANVAS_PADDING = 80;

// ─── Node type visual styles ────────────────────────────────────────────────
const NODE_TYPE_STYLES: Record<AgentNodeType, { accent: string; bg: string; ring: string; glow: string }> = {
  trigger:       { accent: '#10b981', bg: 'bg-emerald-500/8',  ring: 'ring-emerald-500/30', glow: 'shadow-emerald-500/20' },
  llm_call:      { accent: '#8b5cf6', bg: 'bg-violet-500/8',   ring: 'ring-violet-500/30',  glow: 'shadow-violet-500/20' },
  condition:     { accent: '#f59e0b', bg: 'bg-amber-500/8',    ring: 'ring-amber-500/30',   glow: 'shadow-amber-500/20' },
  action:        { accent: '#3b82f6', bg: 'bg-blue-500/8',     ring: 'ring-blue-500/30',    glow: 'shadow-blue-500/20' },
  delay:         { accent: '#a855f7', bg: 'bg-purple-500/8',   ring: 'ring-purple-500/30',  glow: 'shadow-purple-500/20' },
  transform:     { accent: '#06b6d4', bg: 'bg-cyan-500/8',     ring: 'ring-cyan-500/30',    glow: 'shadow-cyan-500/20' },
  webhook:       { accent: '#ec4899', bg: 'bg-pink-500/8',     ring: 'ring-pink-500/30',    glow: 'shadow-pink-500/20' },
  human_handoff: { accent: '#f97316', bg: 'bg-orange-500/8',   ring: 'ring-orange-500/30',  glow: 'shadow-orange-500/20' },
};

const STATUS_INDICATORS: Record<NodeExecutionStatus, { color: string; label: string; pulse: boolean }> = {
  idle:    { color: 'bg-gray-400',    label: 'Idle',    pulse: false },
  waiting: { color: 'bg-yellow-400',  label: 'Waiting', pulse: true },
  running: { color: 'bg-blue-500',    label: 'Running', pulse: true },
  success: { color: 'bg-emerald-500', label: 'Done',    pulse: false },
  error:   { color: 'bg-red-500',     label: 'Error',   pulse: false },
  skipped: { color: 'bg-gray-500',    label: 'Skipped', pulse: false },
};

// ─── Helpers ────────────────────────────────────────────────────────────────
const snap = (v: number) => Math.round(v / GRID_SIZE) * GRID_SIZE;

function getNodeHeight(node: AgentNode): number {
  return NODE_HEADER_H + node.inputs.length * PIN_ROW_H + 8 + node.outputs.length * PIN_ROW_H + 16;
}

function getInputPinPos(node: AgentNode, pinIndex: number) {
  return {
    x: node.position.x,
    y: node.position.y + NODE_HEADER_H + pinIndex * PIN_ROW_H + PIN_ROW_H / 2,
  };
}

function getOutputPinPos(node: AgentNode, pinIndex: number) {
  const inputOffset = node.inputs.length * PIN_ROW_H;
  return {
    x: node.position.x + NODE_WIDTH,
    y: node.position.y + NODE_HEADER_H + inputOffset + 8 + pinIndex * PIN_ROW_H + PIN_ROW_H / 2,
  };
}

function edgePath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.abs(x2 - x1) * 0.5;
  return `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
}

const TEMPLATE_CATEGORIES = Array.from(new Set(NODE_TEMPLATE_REGISTRY.map(t => t.category)));

// ════════════════════════════════════════════════════════════════════════════
// VISUAL FLOW BUILDER COMPONENT
// ════════════════════════════════════════════════════════════════════════════
const VisualFlowBuilder: React.FC<VisualFlowBuilderProps> = ({
  nodes: initialNodes,
  edges: initialEdges,
  onNodesChange,
  onEdgesChange,
  onSave,
  onClose,
  readOnly = false,
}) => {
  // ── Core graph state ──────────────────────────────────────────────────
  const [nodes, setNodes] = useState<AgentNode[]>(initialNodes);
  const [edges, setEdges] = useState<FlowEdge[]>(initialEdges || []);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // ── UI state ──────────────────────────────────────────────────────────
  const [showCatalog, setShowCatalog] = useState(false);
  const [catalogFilter, setCatalogFilter] = useState('');
  const [catalogCategory, setCatalogCategory] = useState('All');
  const [showMinimap, setShowMinimap] = useState(true);
  const [showTracePanel, setShowTracePanel] = useState(false);
  const [lightTheme, setLightTheme] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(() => typeof window !== 'undefined' && window.innerWidth < 640);

  // ── Theme helper ──────────────────────────────────────────────────────
  const t = {
    outer:       lightTheme ? 'bg-gray-300/95' : 'bg-black/90 backdrop-blur-xl',
    base:        lightTheme ? 'bg-gray-100' : 'bg-[#0a0b0f]',
    panel:       lightTheme ? 'bg-white' : 'bg-[#0f1014]',
    panelBdr:    lightTheme ? 'border-gray-200' : 'border-white/5',
    text:        lightTheme ? 'text-gray-900' : 'text-white',
    textMuted:   lightTheme ? 'text-gray-500' : 'text-gray-400',
    nodeBg:      lightTheme ? 'bg-white' : 'bg-[#13151a]',
    nodeBdrBase: lightTheme ? 'border-gray-200' : 'border-white/[0.06]',
    nodeHover:   lightTheme ? 'hover:border-gray-300' : 'hover:border-white/10',
    nodeRing:    lightTheme ? 'ring-gray-200' : 'ring-white/5',
    pinBdr:      lightTheme ? 'border-white' : 'border-[#13151a]',
    sep:         lightTheme ? 'bg-gray-100' : 'bg-white/[0.04]',
    btnNeutral:  lightTheme ? 'bg-gray-100' : 'bg-white/5',
    inputBg:     lightTheme ? 'bg-gray-100 border-gray-200' : 'bg-white/5 border-white/5',
    catalogItem: lightTheme ? 'border-gray-100 hover:border-gray-200 bg-gray-50 hover:bg-gray-100' : 'border-white/5 hover:border-white/10 bg-white/[0.02] hover:bg-white/[0.04]',
    inspecRow:   lightTheme ? 'bg-gray-50' : 'bg-white/[0.02]',
    minimapBg:   lightTheme ? 'bg-white/90 border-gray-200' : 'bg-[#0f1014]/90 border-white/5',
    emptyIcon:   lightTheme ? 'bg-gray-100 border-gray-200' : 'bg-white/[0.03] border-white/5',
    pinLabel:    lightTheme ? 'text-gray-700' : 'text-gray-300',
    gridFill:    lightTheme ? '#000' : '#fff',
    gridOpacity: lightTheme ? 0.05 : 0.03,
  };

  // ── Canvas pan / zoom ─────────────────────────────────────────────────
  const [pan, setPan] = useState({ x: CANVAS_PADDING, y: CANVAS_PADDING });
  const [zoom, setZoom] = useState(1);

  // ── Drag / connect state ──────────────────────────────────────────────
  const [dragging, setDragging] = useState<{ nodeId: string; offsetX: number; offsetY: number } | null>(null);
  const [drawingEdge, setDrawingEdge] = useState<{
    sourceNodeId: string;
    sourcePinId: string;
    sourcePos: { x: number; y: number };
    mousePos: { x: number; y: number };
    dataType: DataType;
  } | null>(null);

  // ── Validation ────────────────────────────────────────────────────────
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // ── Tracing engine ────────────────────────────────────────────────────
  const tracing = useFlowTracing();

  const canvasRef = useRef<HTMLDivElement>(null);
  const isPanning = useRef(false);
  const panStart = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleResize = () => {
      setIsMobileViewport(window.innerWidth < 640);
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // ── Sync state upward ─────────────────────────────────────────────────
  useEffect(() => { onNodesChange(nodes); }, [nodes]);
  useEffect(() => { onEdgesChange?.(edges); }, [edges]);

  // ════════════════════════════════════════════════════════════════════════
  // NODE CRUD (functional updates — fixes stale closure bug #2)
  // ════════════════════════════════════════════════════════════════════════
  const addNode = useCallback((template: NodeTemplate) => {
    setNodes(prev => {
      const maxY = prev.length > 0
        ? Math.max(...prev.map(n => n.position.y + getNodeHeight(n)))
        : 100;
      const centerX = prev.length > 0
        ? prev.reduce((s, n) => s + n.position.x, 0) / prev.length
        : 300;
      const pos: NodePosition = { x: snap(centerX), y: snap(maxY + 60) };
      const newNode = createNodeFromTemplate(template, pos);
      // We can't set selectedNodeId inside functional update, do it after
      setTimeout(() => setSelectedNodeId(newNode.id), 0);
      return [...prev, newNode];
    });
    setShowCatalog(false);
  }, []);

  const removeNode = useCallback((id: string) => {
    setNodes(prev => prev.filter(n => n.id !== id));
    setEdges(prev => prev.filter(e => e.sourceNodeId !== id && e.targetNodeId !== id));
    setSelectedNodeId(prev => prev === id ? null : prev);
  }, []);

  const updateNodePosition = useCallback((id: string, pos: NodePosition) => {
    setNodes(prev => prev.map(n => n.id === id ? { ...n, position: pos } : n));
  }, []);

  // ════════════════════════════════════════════════════════════════════════
  // EDGE CRUD
  // ════════════════════════════════════════════════════════════════════════
  const addEdge = useCallback((edge: Omit<FlowEdge, 'id'>) => {
    const sourceNode = nodes.find(n => n.id === edge.sourceNodeId);
    const targetNode = nodes.find(n => n.id === edge.targetNodeId);
    if (!sourceNode || !targetNode) return;

    const sourcePin = sourceNode.outputs.find(p => p.id === edge.sourcePinId);
    const targetPin = targetNode.inputs.find(p => p.id === edge.targetPinId);
    if (!sourcePin || !targetPin) return;

    const check = validateEdge(sourcePin, targetPin);
    if (!check.valid) {
      setValidationErrors([check.reason!]);
      setTimeout(() => setValidationErrors([]), 3000);
      return;
    }

    // Prevent duplicate
    const exists = edges.some(
      e => e.sourceNodeId === edge.sourceNodeId && e.sourcePinId === edge.sourcePinId &&
           e.targetNodeId === edge.targetNodeId && e.targetPinId === edge.targetPinId
    );
    if (exists) return;

    const newEdge: FlowEdge = {
      ...edge,
      id: `edge_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      dataType: sourcePin.dataType,
    };

    // Prevent cycles
    if (hasCycle(nodes, [...edges, newEdge])) {
      setValidationErrors(['Cannot create cycle in flow']);
      setTimeout(() => setValidationErrors([]), 3000);
      return;
    }

    setEdges(prev => [...prev, newEdge]);
  }, [nodes, edges]);

  const removeEdge = useCallback((edgeId: string) => {
    setEdges(prev => prev.filter(e => e.id !== edgeId));
  }, []);

  // ════════════════════════════════════════════════════════════════════════
  // MOUSE / INTERACTION
  // ════════════════════════════════════════════════════════════════════════
  const toCanvasCoords = useCallback((clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  }, [pan, zoom]);

  const handleCanvasMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.target === canvasRef.current || (e.target as HTMLElement).dataset?.canvas) {
      isPanning.current = true;
      panStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
      setSelectedNodeId(null);
    }
  }, [pan]);

  const handleCanvasMouseMove = useCallback((e: React.MouseEvent) => {
    if (isPanning.current) {
      setPan({ x: e.clientX - panStart.current.x, y: e.clientY - panStart.current.y });
    }
    if (dragging) {
      const coords = toCanvasCoords(e.clientX, e.clientY);
      updateNodePosition(dragging.nodeId, {
        x: snap(coords.x - dragging.offsetX),
        y: snap(coords.y - dragging.offsetY),
      });
    }
    if (drawingEdge) {
      const coords = toCanvasCoords(e.clientX, e.clientY);
      setDrawingEdge(prev => prev ? { ...prev, mousePos: coords } : null);
    }
  }, [dragging, drawingEdge, toCanvasCoords, updateNodePosition]);

  const handleCanvasMouseUp = useCallback(() => {
    isPanning.current = false;
    setDragging(null);
    setDrawingEdge(null);
  }, []);

  const handleWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.95 : 1.05;
    setZoom(prev => Math.min(2, Math.max(0.25, prev * delta)));
  }, []);

  useEffect(() => {
    const node = canvasRef.current;
    if (!node) return;

    const onWheel = (event: WheelEvent) => handleWheel(event);
    node.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      node.removeEventListener('wheel', onWheel);
    };
  }, [handleWheel]);

  // ── Pin interaction ───────────────────────────────────────────────────
  const handleOutputPinMouseDown = useCallback((e: React.MouseEvent, nodeId: string, pin: Pin, pinIndex: number) => {
    e.stopPropagation();
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;
    const pos = getOutputPinPos(node, pinIndex);
    const coords = toCanvasCoords(e.clientX, e.clientY);
    setDrawingEdge({
      sourceNodeId: nodeId,
      sourcePinId: pin.id,
      sourcePos: pos,
      mousePos: coords,
      dataType: pin.dataType,
    });
  }, [nodes, toCanvasCoords]);

  const handleInputPinMouseUp = useCallback((e: React.MouseEvent, nodeId: string, pin: Pin) => {
    e.stopPropagation();
    if (!drawingEdge) return;
    if (drawingEdge.sourceNodeId === nodeId) return;
    addEdge({
      sourceNodeId: drawingEdge.sourceNodeId,
      sourcePinId: drawingEdge.sourcePinId,
      targetNodeId: nodeId,
      targetPinId: pin.id,
      dataType: drawingEdge.dataType,
    });
    setDrawingEdge(null);
  }, [drawingEdge, addEdge]);

  // ── Node drag ─────────────────────────────────────────────────────────
  const handleNodeMouseDown = useCallback((e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;
    const coords = toCanvasCoords(e.clientX, e.clientY);
    setDragging({
      nodeId,
      offsetX: coords.x - node.position.x,
      offsetY: coords.y - node.position.y,
    });
    setSelectedNodeId(nodeId);
  }, [nodes, toCanvasCoords]);

  // ════════════════════════════════════════════════════════════════════════
  // VALIDATION
  // ════════════════════════════════════════════════════════════════════════
  const validate = useCallback((): string[] => {
    const errs: string[] = [];
    if (nodes.filter(n => n.type === 'trigger').length === 0) errs.push('Flow needs at least one trigger node');
    if (nodes.filter(n => n.type === 'action' || n.type === 'llm_call').length === 0) errs.push('Flow needs at least one action or AI node');

    for (const node of nodes) {
      for (const pin of node.inputs) {
        if (pin.required && !edges.some(e => e.targetNodeId === node.id && e.targetPinId === pin.id)) {
          errs.push(`"${node.label}" missing required input "${pin.label}"`);
        }
      }
    }

    if (nodes.length > 1) {
      for (const node of nodes) {
        if (node.type === 'trigger') continue;
        if (!edges.some(e => e.sourceNodeId === node.id || e.targetNodeId === node.id)) {
          errs.push(`"${node.label}" is disconnected`);
        }
      }
    }
    return errs;
  }, [nodes, edges]);

  const handleSave = useCallback(() => {
    const errs = validate();
    if (errs.length > 0) {
      setValidationErrors(errs);
      setTimeout(() => setValidationErrors([]), 5000);
      return;
    }
    onSave(nodes, edges);
  }, [nodes, edges, validate, onSave]);

  // ════════════════════════════════════════════════════════════════════════
  // DEMO LIVE TRACE (simulated execution preview)
  // ════════════════════════════════════════════════════════════════════════
  const runDemoTrace = useCallback(async () => {
    const sorted = topologicalSort(nodes, edges);
    if (sorted.length === 0) return;

    tracing.startTracing(nodes);
    setShowTracePanel(true);

    for (const node of sorted) {
      tracing.setNodeStatus(node.id, 'waiting');
      await new Promise(r => setTimeout(r, 300));
      tracing.setNodeStatus(node.id, 'running');

      for (const pin of node.inputs) {
        tracing.recordInput(node.id, {
          timestamp: Date.now(),
          pinId: pin.id,
          dataType: pin.dataType,
          value: pin.dataType === 'string' ? 'Hello from user' : { sample: true },
          sourceNodeId: 'upstream',
        });
      }

      if (node.type === 'llm_call') {
        tracing.recordReasoning(node.id, {
          timestamp: Date.now(),
          thought: `Analyzing input with ${(node.config.model as string) || 'default'} model...`,
          confidence: 0.85,
          tokenCount: 142,
          modelId: (node.config.model as string) || 'gemini-flash',
          durationMs: 450,
        });
        await new Promise(r => setTimeout(r, 500));
        tracing.recordReasoning(node.id, {
          timestamp: Date.now(),
          thought: 'Generated response based on context and knowledge base.',
          confidence: 0.92,
          tokenCount: 89,
          durationMs: 280,
        });
      }

      await new Promise(r => setTimeout(r, 400 + Math.random() * 400));
      tracing.recordOutput(node.id, { result: 'ok' });
      tracing.setNodeStatus(node.id, 'success');
    }

    await new Promise(r => setTimeout(r, 600));
    tracing.stopTracing();
  }, [nodes, edges, tracing]);

  // ════════════════════════════════════════════════════════════════════════
  // COMPUTED VALUES
  // ════════════════════════════════════════════════════════════════════════
  const filteredTemplates = useMemo(() => {
    return NODE_TEMPLATE_REGISTRY.filter(t => {
      const matchCat = catalogCategory === 'All' || t.category === catalogCategory;
      const matchQ = !catalogFilter || t.label.toLowerCase().includes(catalogFilter.toLowerCase());
      return matchCat && matchQ;
    });
  }, [catalogFilter, catalogCategory]);

  const bounds = useMemo(() => {
    if (nodes.length === 0) return { minX: 0, minY: 0, maxX: 800, maxY: 600 };
    const xs = nodes.map(n => n.position.x);
    const ys = nodes.map(n => n.position.y);
    return {
      minX: Math.min(...xs) - 40,
      minY: Math.min(...ys) - 40,
      maxX: Math.max(...xs) + NODE_WIDTH + 40,
      maxY: Math.max(...nodes.map(n => n.position.y + getNodeHeight(n))) + 40,
    };
  }, [nodes]);

  const selectedNode = useMemo(() => nodes.find(n => n.id === selectedNodeId), [nodes, selectedNodeId]);

  // ════════════════════════════════════════════════════════════════════════
  // RENDER
  // ════════════════════════════════════════════════════════════════════════
  return (
    <div className={`fixed inset-0 z-[999] flex ${t.outer} animate-in fade-in duration-300`}>
      <div className={`flex-1 flex flex-col ${t.base} overflow-hidden`}>

        {/* ═══ HEADER ════════════════════════════════════════════════════════ */}
        <div className={`flex flex-wrap items-center justify-between gap-3 px-3 sm:px-5 py-3 border-b ${t.panelBdr} ${t.panel} shrink-0`}>
          <div className="flex items-center gap-4 min-w-0">
            <button onClick={onClose} className={`p-2 rounded-xl text-gray-400 transition-colors ${lightTheme ? 'hover:bg-gray-100 hover:text-gray-900' : 'hover:bg-white/5 hover:text-white'}`}>
              <CloseIcon className="w-5 h-5" />
            </button>
            <div>
              <h2 className={`text-sm font-black ${t.text} uppercase tracking-wider`}>Visual Flow Builder</h2>
              <p className="text-[10px] text-gray-500">{nodes.length} nodes · {edges.length} connections</p>
            </div>
          </div>

          <div className="flex max-w-full flex-wrap items-center justify-end gap-2">
            {/* Zoom controls */}
            <div className={`flex items-center gap-1 ${t.btnNeutral} rounded-lg px-2 py-1 mr-2`}>
              <button onClick={() => setZoom(z => Math.max(0.25, z - 0.1))} className={`${t.textMuted} ${lightTheme ? 'hover:text-gray-900' : 'hover:text-white'} text-xs font-bold px-1`}>−</button>
              <span className={`text-[10px] font-mono ${t.textMuted} w-10 text-center`}>{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom(z => Math.min(2, z + 0.1))} className={`${t.textMuted} ${lightTheme ? 'hover:text-gray-900' : 'hover:text-white'} text-xs font-bold px-1`}>+</button>
            </div>

            {/* Light / Dark theme toggle */}
            <button
              onClick={() => setLightTheme(l => !l)}
              title={lightTheme ? 'Switch to dark theme' : 'Switch to light theme'}
              className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${t.btnNeutral} ${t.textMuted}`}
            >
              {lightTheme ? '🌙' : '☀️'}
            </button>

            <button onClick={() => setShowMinimap(m => !m)}
              className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${showMinimap ? 'bg-primary-500/20 text-primary-400' : `${t.btnNeutral} text-gray-500 ${lightTheme ? 'hover:text-gray-800' : 'hover:text-gray-300'}`}`}>
              Map
            </button>

            <button onClick={runDemoTrace} disabled={nodes.length === 0 || tracing.isTracing}
              className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${tracing.isTracing ? 'bg-emerald-400 animate-pulse' : 'bg-emerald-600'}`} />
              {tracing.isTracing ? 'Tracing...' : 'Live Trace'}
            </button>

            <button onClick={() => setShowTracePanel(p => !p)}
              className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${showTracePanel ? 'bg-violet-500/20 text-violet-400' : `${t.btnNeutral} text-gray-500 ${lightTheme ? 'hover:text-gray-800' : 'hover:text-gray-300'}`}`}>
              Trace Log
            </button>

            {!readOnly && (
              <>
                {(() => {
                  const liveErrors = validate();
                  return liveErrors.length > 0 ? (
                    <button
                      onClick={() => setValidationErrors(liveErrors)}
                      className="px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 text-[10px] font-bold uppercase tracking-wider rounded-lg flex items-center gap-1.5 transition-all"
                      title="Click to see validation errors"
                    >
                      <span>⚠</span>
                      <span>{liveErrors.length} Problem{liveErrors.length !== 1 ? 's' : ''}</span>
                    </button>
                  ) : nodes.length > 0 ? (
                    <span className="px-3 py-1.5 bg-emerald-500/10 text-emerald-400 text-[10px] font-bold uppercase tracking-wider rounded-lg">
                      ✓ Valid
                    </span>
                  ) : null;
                })()}
                <button onClick={() => setShowCatalog(c => !c)}
                  className={`px-4 py-1.5 ${t.btnNeutral} ${lightTheme ? 'hover:bg-gray-200' : 'hover:bg-white/10'} ${t.text} text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all flex items-center gap-1.5`}>
                  <PlusIcon className="w-3.5 h-3.5" /> Add Node
                </button>
                <button onClick={handleSave}
                  className="px-5 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-[10px] font-bold uppercase tracking-wider rounded-lg shadow-lg shadow-primary-500/20 transition-all active:scale-95">
                  Save Flow
                </button>
              </>
            )}
          </div>
        </div>

        {/* ═══ VALIDATION TOAST ══════════════════════════════════════════ */}
        {validationErrors.length > 0 && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 bg-red-500/90 text-white px-6 py-3 rounded-2xl shadow-2xl backdrop-blur-sm max-w-lg animate-in slide-in-from-top duration-200">
            <p className="text-xs font-bold uppercase tracking-wider mb-1">Validation Errors</p>
            {validationErrors.map((err, i) => (
              <p key={i} className="text-sm">• {err}</p>
            ))}
          </div>
        )}

        {/* ═══ MAIN AREA ═════════════════════════════════════════════════ */}
        <div className="flex-1 flex overflow-hidden relative">

          {/* ── CANVAS ─────────────────────────────────────────────────── */}
          <div
            ref={canvasRef}
            data-canvas="true"
            className="flex-1 overflow-hidden cursor-grab active:cursor-grabbing relative"
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            onMouseLeave={handleCanvasMouseUp}
          >
            {/* Dot grid */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ opacity: t.gridOpacity }}>
              <defs>
                <pattern id="vfb-grid" width={GRID_SIZE * zoom} height={GRID_SIZE * zoom} patternUnits="userSpaceOnUse"
                  x={pan.x % (GRID_SIZE * zoom)} y={pan.y % (GRID_SIZE * zoom)}>
                  <circle cx="1" cy="1" r="1" fill={t.gridFill} />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#vfb-grid)" />
            </svg>

            {/* Pan+Zoom transform layer */}
            <div style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: '0 0' }} className="absolute top-0 left-0">

              {/* ── SVG Edges ────────────────────────────────────────── */}
              <svg className="absolute top-0 left-0 pointer-events-none overflow-visible" style={{ width: 1, height: 1 }}>
                {edges.map(edge => {
                  const srcNode = nodes.find(n => n.id === edge.sourceNodeId);
                  const tgtNode = nodes.find(n => n.id === edge.targetNodeId);
                  if (!srcNode || !tgtNode) return null;
                  const srcIdx = srcNode.outputs.findIndex(p => p.id === edge.sourcePinId);
                  const tgtIdx = tgtNode.inputs.findIndex(p => p.id === edge.targetPinId);
                  if (srcIdx === -1 || tgtIdx === -1) return null;

                  const srcPos = getOutputPinPos(srcNode, srcIdx);
                  const tgtPos = getInputPinPos(tgtNode, tgtIdx);
                  const typeColor = DATA_TYPE_COLORS[edge.dataType]?.hex || '#9ca3af';
                  const isActive = tracing.isTracing && (
                    tracing.nodeStates.get(edge.sourceNodeId) === 'running' ||
                    tracing.nodeStates.get(edge.targetNodeId) === 'running'
                  );

                  return (
                    <g key={edge.id}>
                      {isActive && (
                        <path d={edgePath(srcPos.x, srcPos.y, tgtPos.x, tgtPos.y)} fill="none"
                          stroke={typeColor} strokeWidth={6} opacity={0.2} className="animate-pulse" />
                      )}
                      <path d={edgePath(srcPos.x, srcPos.y, tgtPos.x, tgtPos.y)} fill="none"
                        stroke={typeColor} strokeWidth={isActive ? 3 : 2} opacity={isActive ? 1 : 0.5}
                        strokeDasharray={isActive ? undefined : '6 4'} />
                      {!readOnly && (
                        <path d={edgePath(srcPos.x, srcPos.y, tgtPos.x, tgtPos.y)} fill="none"
                          stroke="transparent" strokeWidth={12} className="pointer-events-auto cursor-pointer"
                          onClick={() => removeEdge(edge.id)} />
                      )}
                      {isActive && (
                        <circle r={4} fill={typeColor}>
                          <animateMotion dur="1s" repeatCount="indefinite"
                            path={edgePath(srcPos.x, srcPos.y, tgtPos.x, tgtPos.y)} />
                        </circle>
                      )}
                    </g>
                  );
                })}

                {drawingEdge && (
                  <path d={edgePath(drawingEdge.sourcePos.x, drawingEdge.sourcePos.y, drawingEdge.mousePos.x, drawingEdge.mousePos.y)}
                    fill="none" stroke={DATA_TYPE_COLORS[drawingEdge.dataType]?.hex || '#9ca3af'}
                    strokeWidth={2} strokeDasharray="8 4" opacity={0.7} />
                )}
              </svg>

              {/* ── NODE CARDS ────────────────────────────────────────── */}
              {nodes.map(node => {
                const style = NODE_TYPE_STYLES[node.type];
                const nodeStatus = tracing.nodeStates.get(node.id) || 'idle';
                const statusInfo = STATUS_INDICATORS[nodeStatus];
                const isSelected = selectedNodeId === node.id;
                const isActive = nodeStatus === 'running';

                return (
                  <div key={node.id} className={`absolute select-none transition-shadow duration-200 ${isActive ? 'z-20' : 'z-10'}`}
                    style={{ left: node.position.x, top: node.position.y, width: NODE_WIDTH }}>
                    <div className={`rounded-2xl border backdrop-blur-sm overflow-hidden
                      ${isSelected ? `ring-2 ${style.ring} shadow-xl ${style.glow}` : `ring-1 ${t.nodeRing}`}
                      ${isActive ? `ring-2 ${style.ring} shadow-xl ${style.glow}` : ''}
                      ${t.nodeBg} ${t.nodeBdrBase} ${t.nodeHover}`}
                      onMouseDown={e => !readOnly && handleNodeMouseDown(e, node.id)}
                      onClick={e => { e.stopPropagation(); setSelectedNodeId(node.id); }}>

                      {/* Header */}
                      <div className={`flex items-center gap-2.5 px-3 py-2.5 border-b ${t.sep} cursor-move`} style={{ height: NODE_HEADER_H }}>
                        <span className="text-xl">{node.icon}</span>
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs font-bold ${t.text} truncate`}>{node.label}</p>
                          <p className="text-[9px] font-semibold uppercase tracking-widest" style={{ color: style.accent }}>{node.type.replace('_', ' ')}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className={`w-2 h-2 rounded-full ${statusInfo.color} ${statusInfo.pulse ? 'animate-pulse' : ''}`} title={statusInfo.label} />
                          {!readOnly && (
                            <button onClick={e => { e.stopPropagation(); removeNode(node.id); }}
                              className="p-1 text-gray-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                              <TrashIcon className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Input pins */}
                      {node.inputs.map((pin, pi) => {
                        const dtColor = DATA_TYPE_COLORS[pin.dataType];
                        return (
                          <div key={pin.id} className="flex items-center gap-2 px-3 relative group/pin" style={{ height: PIN_ROW_H }}>
                            <div className={`absolute -left-[7px] w-[14px] h-[14px] rounded-full border-2 ${t.pinBdr} ${dtColor.bg} cursor-crosshair hover:scale-125 transition-transform`}
                              style={{ top: '50%', transform: 'translateY(-50%)' }}
                              onMouseUp={e => handleInputPinMouseUp(e, node.id, pin)} />
                            <span className={`text-[10px] font-medium ${dtColor.text} ml-2`}>{pin.label}</span>
                            {pin.required && <span className="text-red-400 text-[8px]">*</span>}
                            <span className="ml-auto text-[8px] text-gray-600 font-mono">{pin.dataType}</span>
                          </div>
                        );
                      })}

                      {node.inputs.length > 0 && node.outputs.length > 0 && (
                        <div className={`mx-3 h-px ${t.sep} my-1`} />
                      )}

                      {/* Output pins */}
                      {node.outputs.map((pin, pi) => {
                        const dtColor = DATA_TYPE_COLORS[pin.dataType];
                        return (
                          <div key={pin.id} className="flex items-center gap-2 px-3 relative group/pin" style={{ height: PIN_ROW_H }}>
                            <span className="text-[8px] text-gray-600 font-mono">{pin.dataType}</span>
                            <span className={`text-[10px] font-medium ${dtColor.text} ml-auto mr-2`}>{pin.label}</span>
                            <div className={`absolute -right-[7px] w-[14px] h-[14px] rounded-full border-2 ${t.pinBdr} ${dtColor.bg} cursor-crosshair hover:scale-125 transition-transform`}
                              style={{ top: '50%', transform: 'translateY(-50%)' }}
                              onMouseDown={e => handleOutputPinMouseDown(e, node.id, pin, pi)} />
                          </div>
                        );
                      })}

                      <div className="h-2" />
                    </div>
                  </div>
                );
              })}

              {/* ── EMPTY STATE ───────────────────────────────────────── */}
              {nodes.length === 0 && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-auto">
                  <div className={`w-20 h-20 ${t.emptyIcon} rounded-3xl flex items-center justify-center mx-auto mb-4 border`}>
                    <span className="text-4xl">⚡</span>
                  </div>
                  <h3 className={`text-lg font-bold ${t.text} mb-2`}>Build Your AI Flow</h3>
                  <p className="text-sm text-gray-500 mb-6 max-w-sm">
                    Add nodes from the catalog and connect their pins to build intelligent automation pipelines.
                  </p>
                  <button onClick={() => setShowCatalog(true)}
                    className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold rounded-xl transition-all shadow-lg shadow-primary-500/20 active:scale-95">
                    <PlusIcon className="w-4 h-4 inline mr-2" />Add First Node
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ═══ MINIMAP ═════════════════════════════════════════════════ */}
          {showMinimap && nodes.length > 0 && (
            <div className={`absolute bottom-4 right-4 w-40 h-28 sm:w-48 sm:h-32 ${isMobileViewport ? 'hidden' : 'block'} ${t.minimapBg} backdrop-blur-sm rounded-xl border overflow-hidden z-30 p-2`}>
              <svg viewBox={`${bounds.minX} ${bounds.minY} ${bounds.maxX - bounds.minX} ${bounds.maxY - bounds.minY}`} className="w-full h-full">
                {edges.map(edge => {
                  const src = nodes.find(n => n.id === edge.sourceNodeId);
                  const tgt = nodes.find(n => n.id === edge.targetNodeId);
                  if (!src || !tgt) return null;
                  return (
                    <line key={edge.id} x1={src.position.x + NODE_WIDTH / 2} y1={src.position.y + 20}
                      x2={tgt.position.x + NODE_WIDTH / 2} y2={tgt.position.y + 20}
                      stroke={DATA_TYPE_COLORS[edge.dataType]?.hex || '#666'} strokeWidth={2} opacity={0.4} />
                  );
                })}
                {nodes.map(node => {
                  const st = NODE_TYPE_STYLES[node.type];
                  const status = tracing.nodeStates.get(node.id);
                  return (
                    <rect key={node.id} x={node.position.x} y={node.position.y}
                      width={NODE_WIDTH} height={getNodeHeight(node)} rx={8}
                      fill={st.accent} opacity={status === 'running' ? 0.9 : 0.3}
                      stroke={selectedNodeId === node.id ? (lightTheme ? '#000' : '#fff') : 'none'} strokeWidth={3} />
                  );
                })}
              </svg>
            </div>
          )}

          {/* ═══ NODE CATALOG PANEL ══════════════════════════════════════ */}
          {showCatalog && (
            <div className={`absolute inset-y-0 right-0 z-40 w-[min(20rem,85vw)] sm:relative sm:z-auto sm:w-80 ${t.panel} border-l ${t.panelBdr} flex flex-col shrink-0 animate-in slide-in-from-right duration-200 shadow-2xl sm:shadow-none`}>
              <div className={`px-4 py-3 border-b ${t.panelBdr} flex items-center justify-between`}>
                <h3 className={`text-xs font-black ${t.text} uppercase tracking-wider`}>Node Catalog</h3>
                <button onClick={() => setShowCatalog(false)} className={`p-1 rounded-lg text-gray-500 ${lightTheme ? 'hover:bg-gray-100 hover:text-gray-900' : 'hover:bg-white/5 hover:text-white'}`}>
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>

              <div className="px-4 py-2">
                <input type="text" value={catalogFilter} onChange={e => setCatalogFilter(e.target.value)}
                  placeholder="Search nodes..." className={`w-full ${t.inputBg} rounded-lg px-3 py-2 text-xs ${t.text} placeholder-gray-500 focus:ring-1 focus:ring-primary-500/50 outline-none`} />
              </div>

              <div className="px-4 pb-2 flex gap-1 flex-wrap">
                {['All', ...TEMPLATE_CATEGORIES].map(cat => (
                  <button key={cat} onClick={() => setCatalogCategory(cat)}
                    className={`px-2 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md transition-all ${catalogCategory === cat ? 'bg-primary-500/20 text-primary-400' : `${t.btnNeutral} text-gray-500 ${lightTheme ? 'hover:text-gray-800' : 'hover:text-gray-300'}`}`}>
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2 custom-scrollbar">
                {filteredTemplates.map((template, i) => {
                  const st = NODE_TYPE_STYLES[template.type];
                  return (
                    <button key={i} onClick={() => addNode(template)}
                      className={`w-full text-left p-3 rounded-xl border ${t.catalogItem} transition-all`}>
                      <div className="flex items-center gap-2.5 mb-1.5">
                        <span className="text-lg">{template.icon}</span>
                        <div>
                          <p className={`text-xs font-bold ${t.text}`}>{template.label}</p>
                          <p className="text-[9px] uppercase tracking-widest font-semibold" style={{ color: st.accent }}>{template.type.replace('_', ' ')}</p>
                        </div>
                      </div>
                      <div className="flex gap-1 flex-wrap">
                        {template.inputs.map(p => (
                          <span key={p.id} className={`text-[8px] font-mono px-1.5 py-0.5 rounded ${DATA_TYPE_COLORS[p.dataType].text} ${t.btnNeutral}`}>
                            ← {p.label}
                          </span>
                        ))}
                        {template.outputs.map(p => (
                          <span key={p.id} className={`text-[8px] font-mono px-1.5 py-0.5 rounded ${DATA_TYPE_COLORS[p.dataType].text} ${t.btnNeutral}`}>
                            {p.label} →
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ═══ TRACE PANEL ═════════════════════════════════════════════ */}
          {showTracePanel && (
            <div className={`absolute inset-y-0 right-0 z-40 w-[min(20rem,85vw)] sm:relative sm:z-auto sm:w-80 ${t.panel} border-l ${t.panelBdr} flex flex-col shrink-0 animate-in slide-in-from-right duration-200 shadow-2xl sm:shadow-none`}>
              <div className={`px-4 py-3 border-b ${t.panelBdr} flex items-center justify-between`}>
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${tracing.isTracing ? 'bg-emerald-400 animate-pulse' : 'bg-gray-500'}`} />
                  <h3 className={`text-xs font-black ${t.text} uppercase tracking-wider`}>Execution Trace</h3>
                </div>
                <button onClick={() => setShowTracePanel(false)} className={`p-1 rounded-lg text-gray-500 ${lightTheme ? 'hover:bg-gray-100 hover:text-gray-900' : 'hover:bg-white/5 hover:text-white'}`}>
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>

              {tracing.executionOrder.length > 0 && (
                <div className={`px-4 py-3 border-b ${t.panelBdr}`}>
                  <p className="text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-2">Execution Path</p>
                  <div className="flex items-center gap-1 flex-wrap">
                    {tracing.executionOrder.map((nid, i) => {
                      const node = nodes.find(n => n.id === nid);
                      const st = node ? NODE_TYPE_STYLES[node.type] : NODE_TYPE_STYLES.action;
                      return (
                        <React.Fragment key={`${nid}-${i}`}>
                          {i > 0 && <span className="text-gray-600 text-[10px]">→</span>}
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md"
                            style={{ color: st.accent, backgroundColor: `${st.accent}15`, border: `1px solid ${st.accent}30` }}>
                            {node?.icon} {node?.label}
                          </span>
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex-1 overflow-y-auto custom-scrollbar">
                {tracing.traceLog.length === 0 ? (
                  <div className="px-4 py-8 text-center">
                    <p className="text-gray-600 text-xs">Run Live Trace to see execution events</p>
                  </div>
                ) : (
                  <div className="px-4 py-2 space-y-1">
                    {tracing.traceLog.slice(-100).reverse().map(event => (
                      <TraceEventRow key={event.id} event={event} nodes={nodes} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ NODE INSPECTOR PANEL ════════════════════════════════════ */}
          {selectedNode && !showCatalog && !showTracePanel && (
            <div className={`absolute inset-y-0 right-0 z-40 w-[min(20rem,85vw)] sm:relative sm:z-auto sm:w-80 ${t.panel} border-l ${t.panelBdr} flex flex-col shrink-0 animate-in slide-in-from-right duration-200 shadow-2xl sm:shadow-none`}>
              <div className={`px-4 py-3 border-b ${t.panelBdr} flex items-center justify-between`}>
                <div className="flex items-center gap-2">
                  <span className="text-lg">{selectedNode.icon}</span>
                  <h3 className={`text-xs font-black ${t.text} uppercase tracking-wider`}>{selectedNode.label}</h3>
                </div>
                <button onClick={() => setSelectedNodeId(null)} className={`p-1 rounded-lg text-gray-500 ${lightTheme ? 'hover:bg-gray-100 hover:text-gray-900' : 'hover:bg-white/5 hover:text-white'}`}>
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 custom-scrollbar">
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-1 rounded-md"
                    style={{ color: NODE_TYPE_STYLES[selectedNode.type].accent, backgroundColor: `${NODE_TYPE_STYLES[selectedNode.type].accent}15` }}>
                    {selectedNode.type.replace('_', ' ')}
                  </span>
                  <span className="text-[9px] font-mono text-gray-600">ID: {selectedNode.id.slice(0, 12)}</span>
                </div>

                {/* Inputs */}
                <div>
                  <p className="text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-2">Inputs</p>
                  {selectedNode.inputs.length === 0 ? (
                    <p className="text-[10px] text-gray-600">No inputs (trigger node)</p>
                  ) : (
                    <div className="space-y-1.5">
                      {selectedNode.inputs.map(pin => {
                        const connected = edges.some(e => e.targetNodeId === selectedNode.id && e.targetPinId === pin.id);
                        return (
                          <div key={pin.id} className={`flex items-center gap-2 px-2 py-1.5 rounded-lg ${t.inspecRow}`}>
                            <div className={`w-2.5 h-2.5 rounded-full ${DATA_TYPE_COLORS[pin.dataType].bg}`} />
                            <span className={`text-[10px] font-medium ${t.pinLabel} flex-1`}>{pin.label}</span>
                            <span className="text-[8px] font-mono text-gray-600">{pin.dataType}</span>
                            {connected && <span className="text-emerald-500 text-[8px]">●</span>}
                            {pin.required && !connected && <span className="text-red-400 text-[8px]">!</span>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Outputs */}
                <div>
                  <p className="text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-2">Outputs</p>
                  <div className="space-y-1.5">
                    {selectedNode.outputs.map(pin => {
                      const conCount = edges.filter(e => e.sourceNodeId === selectedNode.id && e.sourcePinId === pin.id).length;
                      return (
                        <div key={pin.id} className={`flex items-center gap-2 px-2 py-1.5 rounded-lg ${t.inspecRow}`}>
                          <div className={`w-2.5 h-2.5 rounded-full ${DATA_TYPE_COLORS[pin.dataType].bg}`} />
                          <span className={`text-[10px] font-medium ${t.pinLabel} flex-1`}>{pin.label}</span>
                          <span className="text-[8px] font-mono text-gray-600">{pin.dataType}</span>
                          {conCount > 0 && <span className="text-[8px] text-gray-500">{conCount}×</span>}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Config */}
                <div>
                  <p className="text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-2">Configuration</p>
                  <pre className={`text-[10px] font-mono text-gray-500 ${t.inspecRow} rounded-lg p-3 overflow-x-auto`}>
                    {JSON.stringify(selectedNode.config, null, 2)}
                  </pre>
                </div>

                <div className="flex gap-3">
                  <div>
                    <p className="text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-1">X</p>
                    <p className="text-xs font-mono text-gray-400">{selectedNode.position.x}</p>
                  </div>
                  <div>
                    <p className="text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-1">Y</p>
                    <p className="text-xs font-mono text-gray-400">{selectedNode.position.y}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ═══ DATA TYPE LEGEND ═══════════════════════════════════════════ */}
        <div className={`px-3 sm:px-4 py-2 border-t ${t.panelBdr} flex items-center gap-3 overflow-x-auto ${t.panel} shrink-0`}>
          <span className="text-[9px] font-bold text-gray-600 uppercase tracking-widest">Types:</span>
          {(Object.entries(DATA_TYPE_COLORS) as [DataType, typeof DATA_TYPE_COLORS['string']][]).map(([dt, c]) => (
            <div key={dt} className="flex items-center gap-1">
              <div className={`w-2 h-2 rounded-full ${c.bg}`} />
              <span className={`text-[9px] font-mono ${c.text}`}>{dt}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════════
// TRACE EVENT ROW (sub-component)
// ═══════════════════════════════════════════════════════════════════════════
const TraceEventRow: React.FC<{ event: TraceEvent; nodes: AgentNode[] }> = ({ event, nodes }) => {
  const node = nodes.find(n => n.id === event.nodeId);
  const colors: Record<TraceEvent['type'], string> = {
    status_change: 'text-gray-400',
    input_received: 'text-yellow-400',
    reasoning: 'text-violet-400',
    output_emitted: 'text-emerald-400',
    error: 'text-red-400',
  };
  const icons: Record<TraceEvent['type'], string> = {
    status_change: '○',
    input_received: '←',
    reasoning: '💭',
    output_emitted: '→',
    error: '✖',
  };

  const ts = new Date(event.timestamp);
  const timeStr = `${ts.getHours().toString().padStart(2, '0')}:${ts.getMinutes().toString().padStart(2, '0')}:${ts.getSeconds().toString().padStart(2, '0')}.${ts.getMilliseconds().toString().padStart(3, '0')}`;

  return (
    <div className="flex items-start gap-2 py-1 border-b border-white/[0.02]">
      <span className={`text-sm ${colors[event.type]} shrink-0`}>{icons[event.type]}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="text-[9px] font-mono text-gray-600">{timeStr}</span>
          <span className="text-[9px] font-bold text-gray-400 truncate">{node?.label || event.nodeId}</span>
        </div>
        {event.type === 'reasoning' && (
          <p className="text-[10px] text-violet-300/80 mt-0.5 leading-tight">
            {(event.data as Record<string, unknown>).thought as string}
          </p>
        )}
        {event.type === 'error' && (
          <p className="text-[10px] text-red-300/80 mt-0.5">{(event.data as Record<string, unknown>).error as string}</p>
        )}
        {event.type === 'status_change' && (
          <p className="text-[10px] text-gray-500 mt-0.5">{(event.data as Record<string, unknown>).status as string}</p>
        )}
      </div>
    </div>
  );
};

export default VisualFlowBuilder;
