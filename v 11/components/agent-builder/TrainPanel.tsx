
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { KnowledgeSource, PrebuiltVoiceName, FAQItem } from '../../types';
import { GlobeIcon } from '../icons/GlobeIcon';
import { FileIcon } from '../icons/FileIcon';
import { TrashIcon } from '../icons/TrashIcon';
import { AlertTriangleIcon } from '../icons/AlertTriangleIcon';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { SpeakerIcon } from '../icons/SpeakerIcon';
import { decode, decodeAudioData } from '../../utils/audioUtils';
import { useConfig } from '../../context/ConfigContext';
import { useWorkspaceData } from '../../context/WorkspaceDataContext';
import { supabase } from '../../lib/supabase';
import { CloseIcon } from '../icons/CloseIcon';
import { PlusIcon } from '../icons/PlusIcon';
import { EditIcon } from '../icons/EditIcon';
import { MessageSquareIcon } from '../icons/MessageSquareIcon';
import { NoteIcon } from '../icons/NoteIcon';
import { SearchIcon } from '../icons/SearchIcon';
import { SendIcon } from '../icons/SendIcon';
import { MicIcon } from '../icons/MicIcon';
import { MicOffIcon } from '../icons/MicOffIcon';

// ─────────────────────────────────────────────────────────
// TYPE DEFINITIONS (Recommendation #5)
// ─────────────────────────────────────────────────────────
interface TrainPanelProps {
  onSave: () => Promise<boolean>;
}

interface LiveMessage {
  id: string;
  role: 'user' | 'agent';
  content: string;
  timestamp: number;
  type: 'text' | 'voice' | 'system';
}

interface ScrapeProgress {
  total: number;
  completed: number;
  failed: number;
  current: string;
}

type TrainTab = 'knowledge' | 'persona' | 'live-training';
type KnowledgeInputType = 'url' | 'file' | 'text';

// ─────────────────────────────────────────────────────────
// FOCUS TRAP HOOK (Recommendation #6 — Accessibility)
// ─────────────────────────────────────────────────────────
function useFocusTrap(isActive: boolean) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isActive || !containerRef.current) return;

    const container = containerRef.current;
    const focusable = container.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        container.dispatchEvent(new CustomEvent('modal-close'));
        return;
      }
      if (e.key !== 'Tab') return;
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last?.focus(); }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    };

    first?.focus();
    container.addEventListener('keydown', handleKeyDown);
    return () => container.removeEventListener('keydown', handleKeyDown);
  }, [isActive]);

  return containerRef;
}

// ─────────────────────────────────────────────────────────
// SAFE UUID
// ─────────────────────────────────────────────────────────
const safeId = () => {
  try { if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID(); } catch {}
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
};

// ─────────────────────────────────────────────────────────
// WIDGET-STYLE CHAT PREVIEW (Recommendation #2)
// Matches the real website widget design from ChatbotPreview
// ─────────────────────────────────────────────────────────
const WidgetChatPreview: React.FC<{
  messages: LiveMessage[];
  isResponding: boolean;
  inputValue: string;
  onInputChange: (val: string) => void;
  onSend: () => void;
  onVoiceToggle: () => void;
  isVoiceActive: boolean;
  isVoiceListening: boolean;
  onClearChat: () => void;
  onTeachAgent: () => void;
  showFeedbackPanel: boolean;
  feedbackValue: string;
  onFeedbackChange: (val: string) => void;
  onApplyFeedback: () => void;
  isApplyingFeedback: boolean;
  onCloseFeedback: () => void;
  trainingInsights: string;
}> = ({
  messages, isResponding, inputValue, onInputChange, onSend,
  onVoiceToggle, isVoiceActive, isVoiceListening, onClearChat, onTeachAgent,
  showFeedbackPanel, feedbackValue, onFeedbackChange, onApplyFeedback,
  isApplyingFeedback, onCloseFeedback, trainingInsights,
}) => {
  const { config } = useConfig();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isResponding]);

  const headerColor = config.headerColor || '#6366f1';

  return (
    <div className="flex flex-col h-full rounded-[32px] overflow-hidden shadow-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0F1115]" role="region" aria-label="Live training chat">
      {/* ── Widget Header ── */}
      <div className="shrink-0 px-5 py-4 flex items-center gap-3" style={{ backgroundColor: headerColor }}>
        <div className="relative">
          <img src={config.avatarUrl} alt={config.assistantName} className="w-10 h-10 rounded-full object-cover border-2 border-white/30" />
          <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-400 rounded-full border-2 border-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-white font-black text-sm truncate">{config.assistantName || 'Agent'}</p>
          <p className="text-white/70 text-[10px] font-bold uppercase tracking-widest">
            {isVoiceActive ? (isVoiceListening ? 'Listening...' : 'Voice Active') : 'Training Mode'}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onTeachAgent}
            className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
            aria-label="Teach agent"
            title="Teach agent something new"
          >
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
          </button>
          <button
            onClick={onClearChat}
            className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
            aria-label="Clear conversation"
            title="Clear training conversation"
          >
            <TrashIcon className="w-4 h-4 text-white" />
          </button>
        </div>
      </div>

      {/* ── Voice Active Indicator ── */}
      {isVoiceActive && (
        <div className="bg-gradient-to-r from-primary-500 to-purple-600 px-4 py-2 flex items-center justify-center gap-2">
          <div className="flex gap-0.5 items-center">
            {[...Array(5)].map((_, i) => (
              <div key={i} className={`w-1 bg-white/80 rounded-full ${isVoiceListening ? 'animate-pulse' : ''}`}
                style={{ height: `${8 + Math.random() * 12}px`, animationDelay: `${i * 100}ms` }} />
            ))}
          </div>
          <span className="text-white text-[10px] font-black uppercase tracking-widest">
            {isVoiceListening ? 'Listening — Speak now' : 'Voice Mode Active'}
          </span>
        </div>
      )}

      {/* ── Feedback/Teach Panel (slides in) ── */}
      {showFeedbackPanel && (
        <div className="shrink-0 border-b border-gray-200 dark:border-white/10 bg-gradient-to-br from-primary-50 to-purple-50 dark:from-primary-900/20 dark:to-purple-900/20 p-4 animate-in slide-in-from-top-4 duration-300">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-black text-primary-700 dark:text-primary-300 uppercase tracking-widest flex items-center gap-2">
              <span>🧠</span> Teach Your Agent
            </p>
            <button onClick={onCloseFeedback} className="p-1 hover:bg-black/10 rounded-full transition-colors" aria-label="Close teach panel">
              <CloseIcon className="w-4 h-4 text-gray-500" />
            </button>
          </div>
          <textarea
            value={feedbackValue}
            onChange={e => onFeedbackChange(e.target.value)}
            placeholder="e.g., 'Always greet in Arabic first' or 'Our refund policy is 30 days'"
            rows={2}
            className="w-full bg-white dark:bg-black/20 border border-primary-200 dark:border-primary-800 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-primary-500/30 resize-none"
            aria-label="Training feedback"
          />
          <button
            onClick={onApplyFeedback}
            disabled={!feedbackValue.trim() || isApplyingFeedback}
            className="mt-2 w-full py-2 bg-primary-600 hover:bg-primary-700 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isApplyingFeedback ? (
              <><div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> Applying...</>
            ) : (
              <><span>🧠</span> Update Memory</>
            )}
          </button>
        </div>
      )}

      {/* ── Training Insight Banner ── */}
      {trainingInsights && (
        <div className="shrink-0 bg-blue-50 dark:bg-blue-900/20 border-b border-blue-200 dark:border-blue-800/30 px-4 py-2.5 animate-in fade-in duration-300">
          <p className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest mb-0.5">💡 Training Insight</p>
          <p className="text-xs text-blue-700 dark:text-blue-300 leading-relaxed">{trainingInsights}</p>
        </div>
      )}

      {/* ── Messages Area ── */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 custom-scrollbar" role="log" aria-live="polite" aria-label="Chat messages">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-6">
            <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center mb-4" style={{ color: headerColor }}>
              <MessageSquareIcon className="w-8 h-8" />
            </div>
            <p className="text-sm font-bold text-gray-800 dark:text-gray-200 mb-1">Talk to your agent</p>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed max-w-[260px]">
              Type a message or use voice to chat. Your agent responds using the current system prompt and knowledge base.
            </p>
            <div className="flex flex-wrap gap-2 mt-4 justify-center">
              {['What can you do?', 'Book an appointment', 'Tell me about pricing'].map(q => (
                <button
                  key={q}
                  onClick={() => { onInputChange(q); }}
                  className="px-3 py-1.5 bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-full text-[10px] font-bold text-gray-600 dark:text-gray-300 hover:border-primary-300 hover:text-primary-600 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Welcome message */}
            <div className="flex justify-start">
              <div className="flex items-end gap-2 max-w-[80%]">
                <img src={config.avatarUrl} alt="" className="w-6 h-6 rounded-full object-cover shrink-0 mb-1" />
                <div className="bg-gray-100 dark:bg-white/5 text-gray-800 dark:text-gray-200 px-4 py-2.5 rounded-2xl rounded-bl-md text-[13px] leading-relaxed">
                  {config.welcomeMessage || `Hi! I'm ${config.assistantName}. How can I help?`}
                </div>
              </div>
            </div>
            {messages.map(msg => (
              <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'agent' && (
                  <div className="flex items-end gap-2 max-w-[80%]">
                    <img src={config.avatarUrl} alt="" className="w-6 h-6 rounded-full object-cover shrink-0 mb-1" />
                    <div className="bg-gray-100 dark:bg-white/5 text-gray-800 dark:text-gray-200 px-4 py-2.5 rounded-2xl rounded-bl-md text-[13px] leading-relaxed">
                      {msg.type === 'system' ? (
                        <p className="text-primary-600 dark:text-primary-400 font-bold text-xs">{msg.content}</p>
                      ) : msg.content}
                    </div>
                  </div>
                )}
                {msg.role === 'user' && (
                  <div className="max-w-[80%]">
                    <div className="text-white px-4 py-2.5 rounded-2xl rounded-br-md text-[13px] leading-relaxed" style={{ backgroundColor: headerColor }}>
                      {msg.content}
                      {msg.type === 'voice' && <span className="ml-1.5 opacity-70">🎤</span>}
                    </div>
                  </div>
                )}
              </div>
            ))}
            {isResponding && (
              <div className="flex justify-start" aria-label="Agent is typing">
                <div className="flex items-end gap-2">
                  <img src={config.avatarUrl} alt="" className="w-6 h-6 rounded-full object-cover shrink-0 mb-1" />
                  <div className="bg-gray-100 dark:bg-white/5 px-4 py-3 rounded-2xl rounded-bl-md">
                    <div className="flex gap-1">
                      <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: headerColor, animationDelay: '0ms' }} />
                      <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: headerColor, animationDelay: '150ms' }} />
                      <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: headerColor, animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* ── Input Area ── */}
      <div className="shrink-0 border-t border-gray-200 dark:border-white/5 bg-white dark:bg-[#0F1115] px-3 py-3">
        <div className="flex items-center gap-2">
          <button
            onClick={onVoiceToggle}
            className={`p-2.5 rounded-full transition-all ${
              isVoiceActive
                ? 'bg-red-500 text-white shadow-lg shadow-red-500/30'
                : 'bg-gray-100 dark:bg-white/5 text-gray-500 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20'
            }`}
            aria-label={isVoiceActive ? 'Stop voice input' : 'Start voice input'}
            title={isVoiceActive ? 'Stop voice' : 'Use voice'}
          >
            {isVoiceActive ? <MicOffIcon className="w-4.5 h-4.5" /> : <MicIcon className="w-4.5 h-4.5" />}
          </button>
          <div className="flex-1 relative">
            <input
              type="text"
              value={inputValue}
              onChange={e => onInputChange(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !isResponding) { e.preventDefault(); onSend(); } }}
              disabled={isResponding || isVoiceActive}
              placeholder={isVoiceActive ? 'Voice mode active...' : 'Type a message...'}
              className="w-full bg-gray-100 dark:bg-white/5 rounded-full px-4 py-2.5 text-[13px] outline-none focus:ring-2 focus:ring-primary-500/20 disabled:opacity-50 text-gray-900 dark:text-white placeholder:text-gray-400"
              aria-label="Chat input"
            />
          </div>
          <button
            onClick={onSend}
            disabled={isResponding || !inputValue.trim() || isVoiceActive}
            className="p-2.5 rounded-full transition-all disabled:opacity-30"
            style={{ backgroundColor: headerColor }}
            aria-label="Send message"
          >
            <SendIcon className="w-4.5 h-4.5 text-white" />
          </button>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────
// MAIN TRAIN PANEL COMPONENT
// ─────────────────────────────────────────────────────────
const TrainPanel: React.FC<TrainPanelProps> = ({ onSave }) => {
  const { config, setConfig, agentId } = useConfig();
  const { workspaceId } = useWorkspaceData();

  const [activeTab, setActiveTab] = useState<TrainTab>('knowledge');

  // ── Live Training State ──
  const [liveMessages, setLiveMessages] = useState<LiveMessage[]>([]);
  const [liveInput, setLiveInput] = useState('');
  const [isLiveResponding, setIsLiveResponding] = useState(false);
  const [learningFeedback, setLearningFeedback] = useState('');
  const [showFeedbackPanel, setShowFeedbackPanel] = useState(false);
  const [isApplyingFeedback, setIsApplyingFeedback] = useState(false);
  const [trainingInsights, setTrainingInsights] = useState('');

  // ── Voice State (Recommendation #3) ──
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  // ── Knowledge State ──
  const [url, setUrl] = useState('');
  const [textSnippetTitle, setTextSnippetTitle] = useState('');
  const [textSnippetContent, setTextSnippetContent] = useState('');
  const [inputType, setInputType] = useState<KnowledgeInputType>('url');
  const [scrapeError, setScrapeError] = useState('');

  // ── Scanning State ──
  const [isScanning, setIsScanning] = useState(false);
  const [scannedLinks, setScannedLinks] = useState<string[]>([]);
  const [selectedLinks, setSelectedLinks] = useState<Set<string>>(new Set());
  const [showScanResults, setShowScanResults] = useState(false);
  const [scrapeProgress, setScrapeProgress] = useState<ScrapeProgress | null>(null);

  // ── FAQ State ──
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');

  // ── UI State ──
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);

  // ── Validation State ──
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [showValidation, setShowValidation] = useState(false);

  // ── Content View Modal ──
  const [viewingSource, setViewingSource] = useState<KnowledgeSource | null>(null);
  const [editedContent, setEditedContent] = useState('');

  // Focus trap refs for modals (Recommendation #6)
  const scanModalRef = useFocusTrap(showScanResults);
  const viewerModalRef = useFocusTrap(!!viewingSource);

  // ── Auth helper ──
  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token || '';
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...(workspaceId ? { 'X-Workspace-ID': workspaceId } : {}),
      ...(agentId ? { 'X-Agent-ID': agentId } : {}),
    };
  }, [workspaceId, agentId]);

  // ─────────────────────────────────────────────────────
  // FORM INPUT HANDLER
  // ─────────────────────────────────────────────────────
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setConfig(prev => ({ ...prev, [name]: value }));
    if (validationErrors[name]) {
      setValidationErrors(prev => { const u = { ...prev }; delete u[name]; return u; });
    }
  }, [setConfig, validationErrors]);

  // ─────────────────────────────────────────────────────
  // VALIDATION (improved)
  // ─────────────────────────────────────────────────────
  const validateForm = useCallback((): boolean => {
    const errors: Record<string, string> = {};
    const prompt = config.systemPrompt?.trim() || '';
    if (prompt.length === 0) errors.systemPrompt = 'System instructions are required';
    else if (prompt.length < 20) errors.systemPrompt = 'System instructions must be at least 20 characters';
    else if (prompt.length > 5000) errors.systemPrompt = 'System instructions must be less than 5,000 characters';
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  }, [config.systemPrompt]);

  // ─────────────────────────────────────────────────────
  // AI ENHANCE PROMPT
  // ─────────────────────────────────────────────────────
  const handleEnhancePrompt = useCallback(async () => {
    if (!config.systemPrompt) return;
    setIsEnhancing(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/gemini/ai/enhance-prompt', {
        method: 'POST', headers,
        body: JSON.stringify({ systemPrompt: config.systemPrompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Enhancement failed');
      if (data.enhancedPrompt) setConfig(prev => ({ ...prev, systemPrompt: data.enhancedPrompt }));
    } catch (err) {
      console.error('Failed to enhance prompt', err);
    } finally {
      setIsEnhancing(false);
    }
  }, [config.systemPrompt, getAuthHeaders, setConfig]);

  // ─────────────────────────────────────────────────────
  // VOICE PREVIEW
  // ─────────────────────────────────────────────────────
  const handlePreviewVoice = useCallback(async () => {
    if (isPlayingVoice) return;
    setIsPlayingVoice(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/gemini/ai/preview-voice', {
        method: 'POST', headers,
        body: JSON.stringify({ voiceName: config.voice }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Voice preview failed');
      if (data.audioData) {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        const buf = await decodeAudioData(decode(data.audioData), ctx, 24000, 1);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start();
        src.onended = () => setIsPlayingVoice(false);
      } else { setIsPlayingVoice(false); }
    } catch (err) {
      console.error('Voice preview failed', err);
      setIsPlayingVoice(false);
    }
  }, [isPlayingVoice, config.voice, getAuthHeaders]);

  // ─────────────────────────────────────────────────────
  // SCRAPING PIPELINE (Recommendation #8)
  // Server-side scraping attempt first, client-side fallback
  // ─────────────────────────────────────────────────────
  const fetchUrlContent = useCallback(async (targetUrl: string): Promise<string> => {
    // Try server-side scrape first (avoids CORS, more reliable)
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/gemini/chat', {
        method: 'POST', headers,
        body: JSON.stringify({
          message: `Extract all the useful text content from this webpage: ${targetUrl}. Return only the raw text, no HTML tags, no markdown. Focus on the main body content.`,
          conversationHistory: [],
          sandbox: false,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.response && data.response.length > 100) return data.response;
      }
    } catch (err) {
      console.warn('Server-side scrape unavailable, falling back to client-side:', err);
    }

    // Client-side fallback with CORS proxies
    const proxies = [
      (u: string) => `https://corsproxy.io/?${encodeURIComponent(u)}`,
      (u: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
      (u: string) => `https://api.codetabs.com/v1/proxy/?quest=${encodeURIComponent(u)}`,
    ];

    let lastError: Error | undefined;
    for (const proxy of proxies) {
      try {
        const response = await fetch(proxy(targetUrl));
        if (!response.ok) throw new Error(`Status ${response.status}`);
        const text = await response.text();
        if (text && text.length > 0) return text;
        throw new Error('Empty response');
      } catch (e) {
        lastError = e as Error;
      }
    }
    throw lastError || new Error('All fetch methods failed.');
  }, [getAuthHeaders]);

  const scrapeAndAddSource = useCallback(async (targetUrl: string, sourceId: string) => {
    try {
      const html = await fetchUrlContent(targetUrl);
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');

      doc.querySelectorAll('script, style, nav, footer, header, iframe, noscript, svg, img, form, [role="alert"], .cookie-banner, .ad, [class*="popup"]').forEach(el => el.remove());

      let textContent = '';
      const walk = (node: Node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          const txt = node.textContent?.trim();
          if (txt && txt.length > 0) textContent += txt + ' ';
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          const el = node as HTMLElement;
          const isBlock = ['DIV', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'BR', 'ARTICLE', 'SECTION', 'MAIN'].includes(el.tagName);
          if (isBlock) textContent += '\n';
          node.childNodes.forEach(walk);
          if (isBlock) textContent += '\n';
        }
      };
      walk(doc.body);

      const cleanedText = textContent.replace(/\s\s+/g, ' ').replace(/\n\s*\n/g, '\n\n').trim();
      if (cleanedText.length < 50) throw new Error('Not enough text found on this page.');

      setConfig(prev => ({
        ...prev,
        knowledgeSources: prev.knowledgeSources.map(s =>
          s.id === sourceId ? { ...s, status: 'ready' as const, content: cleanedText } : s
        ),
      }));
    } catch (error: any) {
      console.error('Scraping failed for', targetUrl, error);
      setConfig(prev => ({
        ...prev,
        knowledgeSources: prev.knowledgeSources.map(s =>
          s.id === sourceId ? { ...s, status: 'error' as const, error: error.message || 'Failed.' } : s
        ),
      }));
    }
  }, [fetchUrlContent, setConfig]);

  // ─────────────────────────────────────────────────────
  // KNOWLEDGE SOURCE HANDLERS
  // ─────────────────────────────────────────────────────
  const handleAddUrl = useCallback(async () => {
    if (!url || !url.startsWith('http')) {
      setScrapeError('Please enter a valid URL (e.g., https://example.com).');
      return;
    }
    const newSourceId = `url-${safeId()}`;
    const newSource: KnowledgeSource = { id: newSourceId, type: 'url', name: url, status: 'loading', content: '' };
    setConfig(prev => ({ ...prev, knowledgeSources: [...prev.knowledgeSources, newSource] }));
    setUrl('');
    setScrapeError('');
    scrapeAndAddSource(url, newSourceId);
  }, [url, setConfig, scrapeAndAddSource]);

  const handleScanUrl = useCallback(async () => {
    if (!url || !url.startsWith('http')) {
      setScrapeError('Please enter a valid URL to scan.');
      return;
    }
    setIsScanning(true);
    setScrapeError('');
    setScannedLinks([]);

    try {
      const html = await fetchUrlContent(url);
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      const baseUrl = new URL(url);

      const links = Array.from(doc.querySelectorAll('a'))
        .map(a => { try { return new URL(a.getAttribute('href') || '', baseUrl.href).href; } catch { return null; } })
        .filter((href): href is string => !!href && href.startsWith('http'))
        .filter(href => href.includes(baseUrl.hostname))
        .filter((value, index, self) => self.indexOf(value) === index);

      if (links.length === 0) throw new Error('No internal links found on this page.');
      setScannedLinks(links);
      setSelectedLinks(new Set(links));
      setShowScanResults(true);
    } catch (e: any) {
      setScrapeError(e.message || 'Failed to scan page.');
    } finally {
      setIsScanning(false);
    }
  }, [url, fetchUrlContent]);

  // Recommendation #8: Parallel import with progress tracking
  const handleImportSelectedLinks = useCallback(async () => {
    const linksToImport = Array.from(selectedLinks);
    setShowScanResults(false);
    setUrl('');
    setScannedLinks([]);

    const newSources: KnowledgeSource[] = linksToImport.map(link => ({
      id: `url-${safeId()}`,
      type: 'url',
      name: link,
      status: 'loading' as const,
      content: '',
    }));

    setConfig(prev => ({ ...prev, knowledgeSources: [...prev.knowledgeSources, ...newSources] }));

    // Process in batches of 3 for parallelism with progress
    const BATCH_SIZE = 3;
    const progress: ScrapeProgress = { total: newSources.length, completed: 0, failed: 0, current: '' };
    setScrapeProgress(progress);

    for (let i = 0; i < newSources.length; i += BATCH_SIZE) {
      const batch = newSources.slice(i, i + BATCH_SIZE);
      progress.current = batch.map(s => new URL(s.name).pathname).join(', ');
      setScrapeProgress({ ...progress });

      await Promise.allSettled(
        batch.map(async source => {
          try {
            await scrapeAndAddSource(source.name, source.id);
            progress.completed++;
          } catch {
            progress.failed++;
          }
          setScrapeProgress({ ...progress });
        })
      );
    }
    setTimeout(() => setScrapeProgress(null), 2000);
  }, [selectedLinks, setConfig, scrapeAndAddSource]);

  const handleAddTextSnippet = useCallback(() => {
    if (!textSnippetContent.trim()) return;
    const newSource: KnowledgeSource = {
      id: `text-${safeId()}`,
      type: 'text',
      name: textSnippetTitle || 'Untitled Snippet',
      status: 'ready',
      content: textSnippetContent,
    };
    setConfig(prev => ({ ...prev, knowledgeSources: [...prev.knowledgeSources, newSource] }));
    setTextSnippetTitle('');
    setTextSnippetContent('');
  }, [textSnippetContent, textSnippetTitle, setConfig]);

  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = readEvent => {
        const content = readEvent.target?.result as string;
        const newSource: KnowledgeSource = { id: `file-${safeId()}`, type: 'file', name: file.name, status: 'ready', content };
        setConfig(prev => ({ ...prev, knowledgeSources: [...prev.knowledgeSources, newSource] }));
      };
      reader.readAsText(file);
      e.target.value = '';
    }
  }, [setConfig]);

  // ── FAQ handlers ──
  const handleAddFAQ = useCallback(() => {
    if (!faqQuestion.trim() || !faqAnswer.trim()) return;
    const newFAQ: FAQItem = { id: `faq-${safeId()}`, question: faqQuestion, answer: faqAnswer };
    setConfig(prev => ({ ...prev, faqs: [...(prev.faqs || []), newFAQ] }));
    setFaqQuestion('');
    setFaqAnswer('');
  }, [faqQuestion, faqAnswer, setConfig]);

  const handleDeleteFAQ = useCallback((id: string) => {
    setConfig(prev => ({ ...prev, faqs: prev.faqs.filter(f => f.id !== id) }));
  }, [setConfig]);

  const handleRemoveSource = useCallback((idToRemove: string) => {
    setConfig(prev => ({ ...prev, knowledgeSources: prev.knowledgeSources.filter(s => s.id !== idToRemove) }));
  }, [setConfig]);

  const openSourceViewer = useCallback((source: KnowledgeSource) => {
    setViewingSource(source);
    setEditedContent(source.content);
  }, []);

  const saveSourceContent = useCallback(() => {
    if (viewingSource) {
      setConfig(prev => ({
        ...prev,
        knowledgeSources: prev.knowledgeSources.map(s =>
          s.id === viewingSource.id ? { ...s, content: editedContent, status: 'ready' as const, error: undefined } : s
        ),
      }));
      setViewingSource(null);
    }
  }, [viewingSource, editedContent, setConfig]);

  // ─────────────────────────────────────────────────────
  // SAVE
  // ─────────────────────────────────────────────────────
  const handleSave = useCallback(async () => {
    setShowValidation(true);
    if (!validateForm()) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return false;
    }
    setSaveStatus('saving');
    const saved = await onSave();
    if (!saved) {
      setSaveStatus('idle');
      return false;
    }
    setTimeout(() => { setSaveStatus('saved'); setTimeout(() => setSaveStatus('idle'), 2000); }, 300);
    return true;
  }, [validateForm, onSave]);

  // ─────────────────────────────────────────────────────
  // LIVE CHAT (Recommendation #4 — conversation training)
  // Uses the real /api/gemini/chat endpoint
  // ─────────────────────────────────────────────────────
  const handleSendLiveMessage = useCallback(async (textOverride?: string) => {
    const text = (textOverride || liveInput).trim();
    if (!text) return;
    if (!textOverride) setLiveInput('');

    const userMsg: LiveMessage = { id: safeId(), role: 'user', content: text, timestamp: Date.now(), type: textOverride ? 'voice' : 'text' };
    setLiveMessages(prev => [...prev, userMsg]);
    setIsLiveResponding(true);

    try {
      const headers = await getAuthHeaders();

      // Build conversation history for context
      const recentMessages = [...liveMessages.slice(-10), userMsg];
      const conversationHistory = recentMessages.map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        content: m.content,
      }));

      const res = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: text,
          conversationHistory: conversationHistory.slice(0, -1), // Exclude last (sent as `message`)
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Agent response failed');

      const agentMsg: LiveMessage = {
        id: safeId(),
        role: 'agent',
        content: data.response || 'No response generated.',
        timestamp: Date.now(),
        type: 'text',
      };
      setLiveMessages(prev => [...prev, agentMsg]);

      // Auto-read response via TTS if voice mode is active (Recommendation #3)
      if (isVoiceActive && data.response) {
        speakResponse(data.response);
      }

      setTrainingInsights(data.insights || '');
    } catch (err) {
      console.error('Live training message failed', err);
      setLiveMessages(prev => [...prev, {
        id: safeId(), role: 'agent',
        content: '❌ Error getting response. Check that your API key is configured.',
        timestamp: Date.now(), type: 'system',
      }]);
    } finally {
      setIsLiveResponding(false);
    }
  }, [liveInput, liveMessages, getAuthHeaders, isVoiceActive]);

  // ─────────────────────────────────────────────────────
  // VOICE INPUT/OUTPUT (Recommendation #3)
  // ─────────────────────────────────────────────────────
  const speakResponse = useCallback(async (text: string) => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/gemini/ai/preview-voice', {
        method: 'POST', headers,
        body: JSON.stringify({ voiceName: config.voice, text }),
      });
      const data = await res.json();
      if (data.audioData) {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        const buf = await decodeAudioData(decode(data.audioData), ctx, 24000, 1);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start();
      }
    } catch (err) {
      console.warn('TTS playback failed:', err);
    }
  }, [config.voice, getAuthHeaders]);

  const toggleVoiceInput = useCallback(() => {
    if (isVoiceActive) {
      // Stop voice
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      setIsVoiceActive(false);
      setIsVoiceListening(false);
      return;
    }

    // Start voice detection
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setLiveMessages(prev => [...prev, {
        id: safeId(), role: 'agent',
        content: '⚠️ Speech recognition is not supported in this browser. Please use Chrome or Edge.',
        timestamp: Date.now(), type: 'system',
      }]);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = config.language === 'Arabic' ? 'ar-SA' : config.language === 'Malay' ? 'ms-MY' : 'en-US';

    let finalTranscript = '';

    recognition.onstart = () => {
      setIsVoiceActive(true);
      setIsVoiceListening(true);
    };

    recognition.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript + ' ';
        } else {
          interim = transcript;
        }
      }

      // When we get final results, send them
      if (finalTranscript.trim()) {
        const toSend = finalTranscript.trim();
        finalTranscript = '';
        handleSendLiveMessage(toSend);
      }

      // Show interim as a visual indicator
      if (interim) {
        setLiveInput(interim);
      }
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      if (event.error !== 'no-speech') {
        setIsVoiceActive(false);
        setIsVoiceListening(false);
      }
    };

    recognition.onend = () => {
      // Auto-restart if voice is still enabled
      if (isVoiceActive) {
        try { recognition.start(); } catch {}
      } else {
        setIsVoiceListening(false);
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, [isVoiceActive, config.language, handleSendLiveMessage]);

  // Cleanup voice on unmount
  useEffect(() => {
    return () => { recognitionRef.current?.stop(); };
  }, []);

  // ─────────────────────────────────────────────────────
  // TEACH AGENT / APPLY FEEDBACK (Recommendation #4)
  // ─────────────────────────────────────────────────────
  const handleApplyFeedback = useCallback(async () => {
    if (!learningFeedback.trim()) return;
    setIsApplyingFeedback(true);

    try {
      const headers = await getAuthHeaders();

      // Use LLM to rewrite system prompt incorporating the feedback
      const res = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: `You are an AI prompt engineer. Take the following system prompt and apply the user's feedback to improve it. Return ONLY the improved system prompt with no additional commentary.

CURRENT SYSTEM PROMPT:
"""
${config.systemPrompt}
"""

USER FEEDBACK TO INCORPORATE:
"""
${learningFeedback}
"""

CONVERSATION CONTEXT:
${liveMessages.slice(-6).map(m => `${m.role}: ${m.content}`).join('\n')}

Return the improved system prompt:`,
          conversationHistory: [],
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to apply feedback');

      if (data.response) {
        setConfig(prev => ({ ...prev, systemPrompt: data.response }));
        setLiveMessages(prev => [...prev, {
          id: safeId(), role: 'agent',
          content: `✅ Memory updated! I've learned: "${learningFeedback}"`,
          timestamp: Date.now(), type: 'system',
        }]);
        setLearningFeedback('');
        setShowFeedbackPanel(false);
      }
    } catch (err) {
      console.error('Failed to apply training feedback', err);
      setLiveMessages(prev => [...prev, {
        id: safeId(), role: 'agent',
        content: '❌ Failed to update memory. Please try again.',
        timestamp: Date.now(), type: 'system',
      }]);
    } finally {
      setIsApplyingFeedback(false);
    }
  }, [learningFeedback, config.systemPrompt, liveMessages, getAuthHeaders, setConfig]);

  const handleClearChat = useCallback(() => {
    setLiveMessages([]);
    setTrainingInsights('');
    setLiveInput('');
  }, []);

  // Knowledge source counts
  const sourceStats = useMemo(() => {
    const sources = config.knowledgeSources;
    return {
      total: sources.length,
      ready: sources.filter(s => s.status === 'ready').length,
      loading: sources.filter(s => s.status === 'loading').length,
      error: sources.filter(s => s.status === 'error').length,
    };
  }, [config.knowledgeSources]);

  // ─────────────────────────────────────────────────────
  // RENDER
  // Design unified with luxury theme (Recommendation #7)
  // ─────────────────────────────────────────────────────
  return (
    <div className="w-full h-full bg-gray-50 dark:bg-luxury-950 overflow-y-auto custom-scrollbar">
      <div className="max-w-7xl mx-auto p-4 md:p-8 pb-32">

        {/* ── Header ── */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-black text-gray-900 dark:text-white uppercase tracking-tighter">Training Center</h2>
            <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
              {sourceStats.total} sources · {(config.faqs || []).length} FAQs · {liveMessages.length} training messages
            </p>
          </div>
          <button
            onClick={handleSave}
            disabled={saveStatus === 'saving'}
            className={`font-black py-3 px-8 rounded-2xl text-[10px] uppercase tracking-[0.2em] transition-all transform active:scale-95 shadow-xl ${
              saveStatus === 'saved'
                ? 'bg-green-600 text-white'
                : 'bg-primary-600 hover:bg-primary-500 text-white shadow-primary-500/20'
            } disabled:bg-gray-400`}
            aria-label="Save training data"
          >
            {saveStatus === 'idle' && 'Save Training'}
            {saveStatus === 'saving' && 'Saving...'}
            {saveStatus === 'saved' && '✓ Saved!'}
          </button>
        </div>

        {/* ── Scrape Progress Bar ── */}
        {scrapeProgress && (
          <div className="mb-6 bg-white dark:bg-luxury-900 border border-gray-200 dark:border-white/5 rounded-2xl p-4 shadow-lg animate-in fade-in duration-300">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-black text-primary-600 dark:text-primary-400 uppercase tracking-widest">
                Importing pages...
              </p>
              <span className="text-[10px] font-bold text-gray-500">
                {scrapeProgress.completed + scrapeProgress.failed}/{scrapeProgress.total}
              </span>
            </div>
            <div className="w-full bg-gray-200 dark:bg-gray-800 rounded-full h-2 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary-500 to-purple-500 rounded-full transition-all duration-500"
                style={{ width: `${((scrapeProgress.completed + scrapeProgress.failed) / scrapeProgress.total) * 100}%` }}
              />
            </div>
            {scrapeProgress.failed > 0 && (
              <p className="text-[9px] text-red-500 font-bold mt-1">{scrapeProgress.failed} pages failed</p>
            )}
          </div>
        )}

        {/* ── Tab Navigation ── */}
        <div className="mb-8 bg-white dark:bg-luxury-900 border border-gray-100 dark:border-white/5 rounded-[32px] p-2 shadow-xl">
          <div className="flex gap-2 overflow-x-auto custom-scrollbar" role="tablist" aria-label="Training tabs">
            {([
              { id: 'knowledge' as const, label: 'Knowledge Base', icon: '📚' },
              { id: 'persona' as const, label: 'Persona & Style', icon: '🎭' },
              { id: 'live-training' as const, label: 'Live Training', icon: '🎯' },
            ]).map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                role="tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`panel-${tab.id}`}
                className={`flex items-center gap-2 px-6 py-3 rounded-[24px] font-black text-[10px] uppercase tracking-widest transition-all whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/30'
                    : 'text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-white/5'
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* ─────────────────────────────────────
            KNOWLEDGE TAB
        ───────────────────────────────────── */}
        {activeTab === 'knowledge' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8" role="tabpanel" id="panel-knowledge" aria-label="Knowledge Base">
            {/* ── Data Sources Column ── */}
            <div className="bg-white dark:bg-luxury-900 border border-gray-100 dark:border-white/5 rounded-[32px] p-6 sm:p-8 shadow-xl flex flex-col">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-[0.2em]">Data Sources</h3>
                {sourceStats.total > 0 && (
                  <div className="flex items-center gap-2">
                    {sourceStats.ready > 0 && <span className="text-[9px] font-bold bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 px-2 py-0.5 rounded-full">{sourceStats.ready} ready</span>}
                    {sourceStats.loading > 0 && <span className="text-[9px] font-bold bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 px-2 py-0.5 rounded-full">{sourceStats.loading} loading</span>}
                    {sourceStats.error > 0 && <span className="text-[9px] font-bold bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 px-2 py-0.5 rounded-full">{sourceStats.error} failed</span>}
                  </div>
                )}
              </div>

              {/* Input Type Selector */}
              <div className="flex gap-2 mb-4">
                {(['url', 'text', 'file'] as KnowledgeInputType[]).map(type => (
                  <button
                    key={type}
                    onClick={() => setInputType(type)}
                    className={`flex-1 py-2.5 text-[10px] font-black uppercase tracking-widest rounded-2xl border transition-all ${
                      inputType === type
                        ? 'bg-primary-600 border-primary-600 text-white shadow-lg shadow-primary-500/20'
                        : 'bg-gray-50 dark:bg-white/[0.02] border-gray-200 dark:border-white/10 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                    aria-pressed={inputType === type}
                  >
                    {type === 'url' ? '🌐 URL' : type === 'text' ? '📝 Text' : '📁 File'}
                  </button>
                ))}
              </div>

              {/* Input Form */}
              <div className="bg-gray-50 dark:bg-white/[0.02] p-4 rounded-2xl border border-gray-200 dark:border-white/5 mb-6">
                {inputType === 'url' && (
                  <div className="flex flex-col gap-3">
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={url}
                        onChange={e => setUrl(e.target.value)}
                        className="flex-grow p-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-black/20 text-sm outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 text-gray-900 dark:text-white"
                        placeholder="https://example.com"
                        aria-label="Website URL"
                      />
                      <button onClick={handleAddUrl} disabled={!url || isScanning} className="bg-primary-600 text-white px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary-500 disabled:opacity-50 shadow-lg shadow-primary-500/20 transition-all">
                        Add
                      </button>
                    </div>
                    <button
                      onClick={handleScanUrl}
                      disabled={!url || isScanning}
                      className="w-full border border-primary-200 dark:border-primary-800 text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary-100 dark:hover:bg-primary-900/40 disabled:opacity-50 flex items-center justify-center gap-2 transition-all"
                      aria-label="Scan website for internal links"
                    >
                      {isScanning ? <div className="w-4 h-4 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" /> : <SearchIcon className="w-4 h-4" />}
                      {isScanning ? 'Scanning...' : 'Scan Website for Links'}
                    </button>
                  </div>
                )}
                {inputType === 'text' && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={textSnippetTitle}
                      onChange={e => setTextSnippetTitle(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-black/20 text-sm outline-none focus:ring-2 focus:ring-primary-500/20 text-gray-900 dark:text-white"
                      placeholder="Title (e.g. Refund Policy)"
                      aria-label="Snippet title"
                    />
                    <textarea
                      value={textSnippetContent}
                      onChange={e => setTextSnippetContent(e.target.value)}
                      rows={3}
                      className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-black/20 text-sm outline-none focus:ring-2 focus:ring-primary-500/20 resize-none text-gray-900 dark:text-white"
                      placeholder="Paste text here..."
                      aria-label="Snippet content"
                    />
                    <button onClick={handleAddTextSnippet} disabled={!textSnippetContent} className="w-full bg-primary-600 text-white px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary-500 disabled:opacity-50 shadow-lg shadow-primary-500/20 transition-all">
                      Save Snippet
                    </button>
                  </div>
                )}
                {inputType === 'file' && (
                  <div className="text-center">
                    <label className="cursor-pointer bg-white dark:bg-black/20 border-2 border-dashed border-gray-300 dark:border-white/10 px-6 py-6 rounded-2xl text-sm font-bold text-gray-500 hover:border-primary-500 hover:text-primary-500 transition-all block">
                      📁 Choose File (.txt, .md, .csv)
                      <input type="file" hidden accept=".txt,.md,.csv,.json" onChange={handleFileUpload} aria-label="Upload knowledge file" />
                    </label>
                  </div>
                )}
                {scrapeError && (
                  <div className="mt-2 p-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-2" role="alert">
                    <AlertTriangleIcon className="w-3.5 h-3.5 text-red-500 shrink-0" />
                    <p className="text-red-600 dark:text-red-400 text-xs font-bold">{scrapeError}</p>
                  </div>
                )}
              </div>

              {/* Source List */}
              <div className="flex-grow overflow-y-auto space-y-2 pr-1 custom-scrollbar max-h-[400px]" role="list" aria-label="Knowledge sources">
                {config.knowledgeSources.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-gray-100 dark:bg-white/5 flex items-center justify-center mb-3">
                      <GlobeIcon className="w-6 h-6 text-gray-400" />
                    </div>
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">No sources yet</p>
                    <p className="text-[10px] text-gray-400 mt-1">Add URLs, text, or files above</p>
                  </div>
                )}
                {config.knowledgeSources.map(source => (
                  <div
                    key={source.id}
                    role="listitem"
                    className="flex items-center p-3 bg-white dark:bg-white/[0.02] border border-gray-200 dark:border-white/5 rounded-2xl group hover:border-primary-300 dark:hover:border-primary-800 transition-colors cursor-pointer"
                    onClick={() => openSourceViewer(source)}
                    tabIndex={0}
                    onKeyDown={e => { if (e.key === 'Enter') openSourceViewer(source); }}
                    aria-label={`${source.name} - ${source.status}`}
                  >
                    {source.type === 'url' ? <GlobeIcon className="w-4 h-4 text-blue-500 shrink-0" /> : source.type === 'text' ? <NoteIcon className="w-4 h-4 text-purple-500 shrink-0" /> : <FileIcon className="w-4 h-4 text-orange-500 shrink-0" />}
                    <span className="ml-3 text-xs font-bold text-gray-700 dark:text-gray-200 truncate flex-grow">{source.name}</span>
                    {source.status === 'loading' && <span className="w-3 h-3 border-2 border-primary-400 border-t-transparent rounded-full animate-spin shrink-0" aria-label="Loading" />}
                    {source.status === 'ready' && <CheckCircleIcon className="w-4 h-4 text-green-500 shrink-0" />}
                    {source.status === 'error' && <AlertTriangleIcon className="w-4 h-4 text-red-500 shrink-0" />}
                    <button
                      onClick={e => { e.stopPropagation(); handleRemoveSource(source.id); }}
                      className="p-1.5 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity ml-2"
                      aria-label={`Remove ${source.name}`}
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* ── FAQ Column ── */}
            <div className="bg-white dark:bg-luxury-900 border border-gray-100 dark:border-white/5 rounded-[32px] p-6 sm:p-8 shadow-xl flex flex-col">
              <h3 className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-[0.2em] mb-6">Q&A (FAQs)</h3>

              <div className="bg-gray-50 dark:bg-white/[0.02] p-4 rounded-2xl border border-gray-200 dark:border-white/5 mb-6 space-y-2">
                <input
                  type="text"
                  value={faqQuestion}
                  onChange={e => setFaqQuestion(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-black/20 text-sm outline-none focus:ring-2 focus:ring-primary-500/20 text-gray-900 dark:text-white"
                  placeholder="User question (e.g., What's your refund policy?)"
                  aria-label="FAQ question"
                />
                <textarea
                  value={faqAnswer}
                  onChange={e => setFaqAnswer(e.target.value)}
                  rows={2}
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-black/20 text-sm outline-none focus:ring-2 focus:ring-primary-500/20 resize-none text-gray-900 dark:text-white"
                  placeholder="Bot answer (strict response)"
                  aria-label="FAQ answer"
                />
                <button onClick={handleAddFAQ} disabled={!faqQuestion || !faqAnswer} className="w-full bg-primary-600 text-white px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary-500 disabled:opacity-50 shadow-lg shadow-primary-500/20 transition-all">
                  Add Q&A Pair
                </button>
              </div>

              <div className="flex-grow overflow-y-auto space-y-3 pr-1 custom-scrollbar max-h-[400px]" role="list" aria-label="FAQ items">
                {(!config.faqs || config.faqs.length === 0) && (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-gray-100 dark:bg-white/5 flex items-center justify-center mb-3">
                      <MessageSquareIcon className="w-6 h-6 text-gray-400" />
                    </div>
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">No Q&A pairs</p>
                    <p className="text-[10px] text-gray-400 mt-1">Add question-answer pairs above</p>
                  </div>
                )}
                {(config.faqs || []).map(faq => (
                  <div key={faq.id} role="listitem" className="p-4 bg-white dark:bg-white/[0.02] border border-gray-200 dark:border-white/5 rounded-2xl relative group hover:border-primary-300 dark:hover:border-primary-800 transition-colors">
                    <p className="text-[10px] font-black text-primary-600 dark:text-primary-400 uppercase tracking-widest mb-1">Q: {faq.question}</p>
                    <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">A: {faq.answer}</p>
                    <button
                      onClick={() => handleDeleteFAQ(faq.id)}
                      className="absolute top-3 right-3 p-1 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                      aria-label={`Delete FAQ: ${faq.question}`}
                    >
                      <TrashIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ─────────────────────────────────────
            PERSONA TAB
        ───────────────────────────────────── */}
        {activeTab === 'persona' && (
          <div className="max-w-3xl mx-auto space-y-8" role="tabpanel" id="panel-persona" aria-label="Persona and Style">
            <div className="bg-white dark:bg-luxury-900 border border-gray-100 dark:border-white/5 rounded-[32px] p-6 sm:p-8 shadow-xl space-y-6">
              <div className="flex justify-between items-center">
                <h3 className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-[0.2em] flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-primary-500 shadow-glow" />
                  System Instructions
                </h3>
                <button
                  onClick={handleEnhancePrompt}
                  disabled={isEnhancing || !config.systemPrompt}
                  className="text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 text-primary-600 hover:text-primary-500 dark:text-primary-400 disabled:opacity-50 transition-colors"
                  aria-label="Enhance prompt with AI"
                >
                  {isEnhancing ? <span className="animate-spin">✨</span> : '✨'} Enhance with AI
                </button>
              </div>

              <textarea
                name="systemPrompt"
                value={config.systemPrompt}
                onChange={handleInputChange}
                rows={12}
                className={`w-full bg-gray-50 dark:bg-black/20 border-2 rounded-2xl p-5 text-sm leading-relaxed focus:ring-2 focus:ring-offset-0 focus:border-primary-500 transition outline-none text-gray-900 dark:text-white ${
                  validationErrors.systemPrompt && showValidation
                    ? 'border-red-500 focus:ring-red-500/20'
                    : 'border-gray-200 dark:border-white/10 focus:ring-primary-500/20'
                }`}
                placeholder="You are Sophie, a friendly AI assistant..."
                aria-label="System prompt"
                aria-required="true"
              />
              <div className="flex items-center justify-between">
                <p className={`text-[10px] font-bold ${config.systemPrompt.length >= 4900 ? 'text-red-500' : 'text-gray-400'}`}>
                  {config.systemPrompt.length} / 5,000 characters
                </p>
              </div>
              {validationErrors.systemPrompt && showValidation && (
                <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl flex items-start gap-2" role="alert">
                  <AlertTriangleIcon className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  <p className="text-red-700 dark:text-red-400 text-xs font-bold">{validationErrors.systemPrompt}</p>
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-luxury-900 border border-gray-100 dark:border-white/5 rounded-[32px] p-6 sm:p-8 shadow-xl space-y-6">
              <h3 className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-[0.2em] flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-purple-500 shadow-glow" />
                Voice Personality
              </h3>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 font-bold uppercase tracking-widest">Choose the voice that best matches your agent's persona</p>
              <div className="flex items-center gap-4">
                <select
                  name="voice"
                  value={config.voice}
                  onChange={handleInputChange}
                  className="flex-grow bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-2xl p-3 text-sm focus:ring-2 focus:ring-primary-500/20 outline-none text-gray-900 dark:text-white"
                  aria-label="Voice selection"
                >
                  {Object.values(PrebuiltVoiceName).map(voice => (
                    <option key={voice} value={voice}>{voice}</option>
                  ))}
                </select>
                <button
                  onClick={handlePreviewVoice}
                  disabled={isPlayingVoice}
                  className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 px-5 py-3 rounded-2xl hover:bg-gray-50 dark:hover:bg-white/10 transition flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-700 dark:text-gray-300 disabled:opacity-50"
                  aria-label="Preview voice"
                >
                  {isPlayingVoice ? <div className="w-4 h-4 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" /> : <SpeakerIcon className="w-4 h-4" />}
                  {isPlayingVoice ? 'Playing...' : 'Preview'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ─────────────────────────────────────
            LIVE TRAINING TAB (Recommendation #1 fix + #2 + #3 + #4)
            Widget-style preview with real agent chat
        ───────────────────────────────────── */}
        {activeTab === 'live-training' && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8" role="tabpanel" id="panel-live-training" aria-label="Live Training">

            {/* ── Widget Preview (3 cols) ── */}
            <div className="lg:col-span-3 flex flex-col">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <h3 className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-[0.2em]">Live Agent Preview</h3>
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Chat or Voice</span>
              </div>

              <div className="flex-1 min-h-[600px] max-h-[750px]">
                <WidgetChatPreview
                  messages={liveMessages}
                  isResponding={isLiveResponding}
                  inputValue={liveInput}
                  onInputChange={setLiveInput}
                  onSend={() => handleSendLiveMessage()}
                  onVoiceToggle={toggleVoiceInput}
                  isVoiceActive={isVoiceActive}
                  isVoiceListening={isVoiceListening}
                  onClearChat={handleClearChat}
                  onTeachAgent={() => setShowFeedbackPanel(!showFeedbackPanel)}
                  showFeedbackPanel={showFeedbackPanel}
                  feedbackValue={learningFeedback}
                  onFeedbackChange={setLearningFeedback}
                  onApplyFeedback={handleApplyFeedback}
                  isApplyingFeedback={isApplyingFeedback}
                  onCloseFeedback={() => setShowFeedbackPanel(false)}
                  trainingInsights={trainingInsights}
                />
              </div>
            </div>

            {/* ── Training Sidebar (2 cols) ── */}
            <div className="lg:col-span-2 space-y-6">
              {/* Training Stats */}
              <div className="bg-white dark:bg-luxury-900 border border-gray-100 dark:border-white/5 rounded-[32px] p-6 shadow-xl">
                <h4 className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] mb-4">Training Session</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-gray-50 dark:bg-white/[0.02] rounded-2xl p-4 text-center border border-gray-200 dark:border-white/5">
                    <p className="text-2xl font-black text-primary-600">{liveMessages.filter(m => m.role === 'user').length}</p>
                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-1">Questions</p>
                  </div>
                  <div className="bg-gray-50 dark:bg-white/[0.02] rounded-2xl p-4 text-center border border-gray-200 dark:border-white/5">
                    <p className="text-2xl font-black text-purple-600">{liveMessages.filter(m => m.role === 'agent').length}</p>
                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-1">Responses</p>
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="bg-white dark:bg-luxury-900 border border-gray-100 dark:border-white/5 rounded-[32px] p-6 shadow-xl">
                <h4 className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] mb-4">Quick Actions</h4>
                <div className="space-y-2">
                  <button
                    onClick={() => setShowFeedbackPanel(true)}
                    className="w-full text-left px-4 py-3 bg-gradient-to-r from-primary-50 to-purple-50 dark:from-primary-900/20 dark:to-purple-900/20 border border-primary-200 dark:border-primary-800/40 rounded-2xl hover:from-primary-100 hover:to-purple-100 dark:hover:from-primary-900/30 dark:hover:to-purple-900/30 transition-all group"
                  >
                    <p className="text-xs font-black text-primary-700 dark:text-primary-300 flex items-center gap-2">
                      <span>🧠</span> Teach Agent
                    </p>
                    <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">Add knowledge through conversation feedback</p>
                  </button>
                  <button
                    onClick={toggleVoiceInput}
                    className={`w-full text-left px-4 py-3 rounded-2xl border transition-all ${
                      isVoiceActive
                        ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800/40'
                        : 'bg-gray-50 dark:bg-white/[0.02] border-gray-200 dark:border-white/5 hover:bg-gray-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <p className={`text-xs font-black flex items-center gap-2 ${isVoiceActive ? 'text-red-600 dark:text-red-400' : 'text-gray-700 dark:text-gray-300'}`}>
                      {isVoiceActive ? <><MicOffIcon className="w-4 h-4" /> Stop Voice</> : <><MicIcon className="w-4 h-4" /> Start Voice Training</>}
                    </p>
                    <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">
                      {isVoiceActive ? 'Click to stop listening' : 'Talk to your agent using your microphone'}
                    </p>
                  </button>
                  <button
                    onClick={handleClearChat}
                    className="w-full text-left px-4 py-3 bg-gray-50 dark:bg-white/[0.02] border border-gray-200 dark:border-white/5 rounded-2xl hover:bg-gray-100 dark:hover:bg-white/5 transition-all"
                  >
                    <p className="text-xs font-black text-gray-700 dark:text-gray-300 flex items-center gap-2">
                      <TrashIcon className="w-4 h-4" /> Clear Session
                    </p>
                    <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">Reset training conversation</p>
                  </button>
                </div>
              </div>

              {/* How Training Works */}
              <div className="bg-gradient-to-br from-primary-600/10 to-purple-600/5 border border-primary-500/20 rounded-[32px] p-6">
                <h4 className="text-[10px] font-black text-primary-600 dark:text-primary-400 uppercase tracking-[0.2em] mb-3">How Live Training Works</h4>
                <ol className="space-y-2.5">
                  {[
                    'Chat with your agent using text or voice',
                    'Review responses for accuracy and tone',
                    'Click "Teach Agent" to correct behavior',
                    'Your feedback updates the system prompt',
                    'Hit "Save Training" to persist changes',
                  ].map((step, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className="w-5 h-5 rounded-full bg-primary-600 text-white text-[9px] font-black flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                      <p className="text-[11px] text-gray-600 dark:text-gray-300 leading-relaxed">{step}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ─────────────────────────────────────
          MODALS (with focus trapping — Recommendation #6)
      ───────────────────────────────────── */}

      {/* Scan Results Modal */}
      {showScanResults && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200" role="dialog" aria-modal="true" aria-label="Scan results">
          <div ref={scanModalRef} className="bg-white dark:bg-luxury-900 w-full max-w-[95vw] sm:max-w-2xl rounded-[32px] shadow-2xl border border-gray-100 dark:border-white/10 flex flex-col max-h-[80vh]">
            <div className="p-5 border-b border-gray-100 dark:border-white/5 flex justify-between items-center">
              <h3 className="font-black text-gray-900 dark:text-white text-sm uppercase tracking-widest">Scan Results ({scannedLinks.length})</h3>
              <button onClick={() => setShowScanResults(false)} aria-label="Close scan results"><CloseIcon className="w-5 h-5 text-gray-500 hover:text-gray-700 transition-colors" /></button>
            </div>
            <div className="px-5 py-2 border-b border-gray-100 dark:border-white/5 bg-gray-50 dark:bg-white/[0.02] flex gap-3">
              <button onClick={() => setSelectedLinks(new Set(scannedLinks))} className="text-[10px] text-primary-600 font-black uppercase tracking-widest px-2 py-1 hover:bg-primary-50 dark:hover:bg-primary-900/30 rounded-lg transition-colors">Select All</button>
              <button onClick={() => setSelectedLinks(new Set())} className="text-[10px] text-gray-500 font-black uppercase tracking-widest px-2 py-1 hover:bg-gray-200 dark:hover:bg-white/5 rounded-lg transition-colors">Deselect All</button>
            </div>
            <div className="flex-grow p-4 overflow-y-auto custom-scrollbar">
              {scannedLinks.map(link => (
                <label key={link} className="flex items-center gap-3 py-2.5 border-b border-gray-100 dark:border-white/5 last:border-0 cursor-pointer hover:bg-gray-50 dark:hover:bg-white/[0.02] px-2 rounded-lg transition-colors">
                  <input
                    type="checkbox"
                    checked={selectedLinks.has(link)}
                    onChange={e => {
                      const newSet = new Set(selectedLinks);
                      if (e.target.checked) newSet.add(link); else newSet.delete(link);
                      setSelectedLinks(newSet);
                    }}
                    className="w-4 h-4 text-primary-600 rounded focus:ring-primary-500"
                  />
                  <span className="text-xs text-gray-700 dark:text-gray-300 truncate">{link}</span>
                </label>
              ))}
            </div>
            <div className="p-5 border-t border-gray-100 dark:border-white/5 flex justify-between items-center">
              <span className="text-[10px] font-bold text-gray-500">{selectedLinks.size} pages selected</span>
              <div className="flex gap-3">
                <button onClick={() => setShowScanResults(false)} className="px-5 py-2.5 text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5 rounded-xl transition-colors">Cancel</button>
                <button onClick={handleImportSelectedLinks} disabled={selectedLinks.size === 0} className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest bg-primary-600 text-white hover:bg-primary-500 rounded-xl shadow-lg shadow-primary-500/20 transition-all disabled:opacity-50">Import Selected</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Source Viewer/Editor Modal */}
      {viewingSource && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200" role="dialog" aria-modal="true" aria-label="Edit source content">
          <div ref={viewerModalRef} className="bg-white dark:bg-luxury-900 w-full max-w-[95vw] sm:max-w-2xl rounded-[32px] shadow-2xl border border-gray-100 dark:border-white/10 flex flex-col max-h-[80vh]">
            <div className="p-5 border-b border-gray-100 dark:border-white/5 flex justify-between items-center">
              <h3 className="font-black text-gray-900 dark:text-white text-sm truncate max-w-md uppercase tracking-widest">Editing: {viewingSource.name}</h3>
              <button onClick={() => setViewingSource(null)} aria-label="Close editor"><CloseIcon className="w-5 h-5 text-gray-500 hover:text-gray-700 transition-colors" /></button>
            </div>
            <div className="flex-grow p-5 overflow-hidden flex flex-col">
              <div className="bg-yellow-50 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-200 p-3 rounded-2xl text-xs mb-4 font-bold" role="alert">
                Edit the text below to remove noise (headers, footers) or incorrect info. This is exactly what the AI will read.
              </div>
              <textarea
                value={editedContent}
                onChange={e => setEditedContent(e.target.value)}
                className="flex-grow w-full p-4 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-2xl text-sm font-mono resize-none focus:ring-2 focus:ring-primary-500/20 outline-none text-gray-900 dark:text-white"
                aria-label="Editable content"
              />
            </div>
            <div className="p-5 border-t border-gray-100 dark:border-white/5 flex justify-end gap-3">
              <button onClick={() => setViewingSource(null)} className="px-5 py-2.5 text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5 rounded-xl transition-colors">Cancel</button>
              <button onClick={saveSourceContent} className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest bg-primary-600 text-white hover:bg-primary-500 rounded-xl shadow-lg shadow-primary-500/20 transition-all">Save Content</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TrainPanel;
