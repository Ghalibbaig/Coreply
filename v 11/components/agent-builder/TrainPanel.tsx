
import React, { useState, useRef } from 'react';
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

interface TrainPanelProps {
  onSave: () => void;
}

const TrainPanel: React.FC<TrainPanelProps> = ({ onSave }) => {
  const { config, setConfig } = useConfig();
  const { workspaceId } = useWorkspaceData();
  const [activeTab, setActiveTab] = useState<'persona' | 'knowledge'>('knowledge');
  
  // Knowledge State
  const [url, setUrl] = useState('');
  const [textSnippetTitle, setTextSnippetTitle] = useState('');
  const [textSnippetContent, setTextSnippetContent] = useState('');
  const [inputType, setInputType] = useState<'url' | 'file' | 'text'>('url');
  const [scrapeError, setScrapeError] = useState('');
  
  // Scanning State
  const [isScanning, setIsScanning] = useState(false);
  const [scannedLinks, setScannedLinks] = useState<string[]>([]);
  const [selectedLinks, setSelectedLinks] = useState<Set<string>>(new Set());
  const [showScanResults, setShowScanResults] = useState(false);
  
  // FAQ State
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');
  
  // UI State
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);
  
  // Content View Modal
  const [viewingSource, setViewingSource] = useState<KnowledgeSource | null>(null);
  const [editedContent, setEditedContent] = useState('');

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setConfig((prev) => ({ ...prev, [name]: value }));
  };

  const handleEnhancePrompt = async () => {
    if (!config.systemPrompt) return;
    setIsEnhancing(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token || '';
      const res = await fetch('/api/gemini/ai/enhance-prompt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          ...(workspaceId ? { 'X-Workspace-ID': workspaceId } : {}),
        },
        body: JSON.stringify({ systemPrompt: config.systemPrompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Enhancement failed');
      if (data.enhancedPrompt) {
        setConfig(prev => ({ ...prev, systemPrompt: data.enhancedPrompt }));
      }
    } catch (err) {
      console.error('Failed to enhance prompt', err);
    } finally {
      setIsEnhancing(false);
    }
  };
  
  const handlePreviewVoice = async () => {
    if (isPlayingVoice) return;
    setIsPlayingVoice(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token || '';
      const res = await fetch('/api/gemini/ai/preview-voice', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          ...(workspaceId ? { 'X-Workspace-ID': workspaceId } : {}),
        },
        body: JSON.stringify({ voiceName: config.voice }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Voice preview failed');
      if (data.audioData) {
        const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        const audioBuffer = await decodeAudioData(decode(data.audioData), outputAudioContext, 24000, 1);
        const source = outputAudioContext.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(outputAudioContext.destination);
        source.start();
        source.onended = () => setIsPlayingVoice(false);
      } else {
        setIsPlayingVoice(false);
      }
    } catch (err) {
      console.error('Voice preview failed', err);
      setIsPlayingVoice(false);
    }
  };

  // Shared fetcher
  const fetchUrlContent = async (targetUrl: string) => {
        const proxies = [
            (u: string) => `https://corsproxy.io/?${encodeURIComponent(u)}`,
            (u: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
            (u: string) => `https://api.codetabs.com/v1/proxy/?quest=${encodeURIComponent(u)}`,
        ];

        let lastError;
        for (const proxy of proxies) {
            try {
                const proxyUrl = proxy(targetUrl);
                const response = await fetch(proxyUrl);
                if (!response.ok) throw new Error(`Status ${response.status}`);
                const text = await response.text();
                if (text && text.length > 0) return text;
                throw new Error("Empty response");
            } catch (e) {
                lastError = e;
            }
        }
        throw lastError || new Error("Failed to fetch content.");
  };

  const scrapeAndAddSource = async (targetUrl: string, sourceId: string) => {
      try {
          const html = await fetchUrlContent(targetUrl);
          const parser = new DOMParser();
          const doc = parser.parseFromString(html, 'text/html');
          
          doc.querySelectorAll('script, style, nav, footer, header, iframe, noscript, svg, img, form, [role="alert"], .cookie-banner').forEach(el => el.remove());
          
          let textContent = '';
          const walk = (node: Node) => {
              if (node.nodeType === Node.TEXT_NODE) {
                  const txt = node.textContent?.trim();
                  if (txt && txt.length > 0) textContent += txt + ' ';
              } else if (node.nodeType === Node.ELEMENT_NODE) {
                  const el = node as HTMLElement;
                  const isBlock = ['DIV', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'BR'].includes(el.tagName);
                  if (isBlock) textContent += '\n';
                  node.childNodes.forEach(walk);
                  if (isBlock) textContent += '\n';
              }
          };
          walk(doc.body);

          const cleanedText = textContent.replace(/\s\s+/g, ' ').replace(/\n\s*\n/g, '\n\n').trim();
          if (cleanedText.length < 50) throw new Error("Not enough text found.");

          setConfig(prev => ({ ...prev, knowledgeSources: prev.knowledgeSources.map(s => s.id === sourceId ? { ...s, status: 'ready', content: cleanedText } : s) }));
      } catch (error: any) {
          console.error("Scraping failed for", targetUrl, error);
          setConfig(prev => ({ ...prev, knowledgeSources: prev.knowledgeSources.map(s => s.id === sourceId ? { ...s, status: 'error', error: error.message || 'Failed.' } : s) }));
      }
  };

  const handleAddUrl = async () => {
    if (!url || !url.startsWith('http')) {
        setScrapeError('Please enter a valid URL (e.g., https://example.com).');
        return;
    }
    const newSourceId = `url-${Date.now()}`;
    const newSource: KnowledgeSource = { id: newSourceId, type: 'url', name: url, status: 'loading', content: '' };
    
    setConfig(prev => ({ ...prev, knowledgeSources: [...prev.knowledgeSources, newSource] }));
    setUrl(''); 
    setScrapeError('');
    
    // Trigger scraping in background
    scrapeAndAddSource(newSource.name, newSourceId);
  };

  const handleScanUrl = async () => {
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
              .map(a => {
                  try { return new URL(a.getAttribute('href') || '', baseUrl.href).href; } 
                  catch { return null; }
              })
              .filter((href): href is string => !!href && href.startsWith('http'))
              .filter((href) => href.includes(baseUrl.hostname)) // Keep only internal links
              .filter((value, index, self) => self.indexOf(value) === index); // Unique

          if (links.length === 0) throw new Error("No internal links found on this page.");
          
          setScannedLinks(links);
          setSelectedLinks(new Set(links)); // Select all by default
          setShowScanResults(true);
      } catch (e: any) {
          setScrapeError(e.message || "Failed to scan page.");
      } finally {
          setIsScanning(false);
      }
  };

  const handleImportSelectedLinks = async () => {
      const linksToImport = Array.from(selectedLinks) as string[];
      setShowScanResults(false);
      setUrl('');
      setScannedLinks([]);

      const newSources: KnowledgeSource[] = linksToImport.map(link => ({
          id: `url-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          type: 'url',
          name: link,
          status: 'loading',
          content: ''
      }));

      setConfig(prev => ({ ...prev, knowledgeSources: [...prev.knowledgeSources, ...newSources] }));

      // Process sequentially to be gentle
      for (const source of newSources) {
          await scrapeAndAddSource(source.name, source.id);
      }
  };

  const handleAddTextSnippet = () => {
      if (!textSnippetContent.trim()) return;
      const newSource: KnowledgeSource = {
          id: `text-${Date.now()}`,
          type: 'text',
          name: textSnippetTitle || 'Untitled Snippet',
          status: 'ready',
          content: textSnippetContent
      };
      setConfig(prev => ({ ...prev, knowledgeSources: [...prev.knowledgeSources, newSource] }));
      setTextSnippetTitle('');
      setTextSnippetContent('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (readEvent) => {
        const content = readEvent.target?.result as string;
        const newSource: KnowledgeSource = { id: `file-${Date.now()}`, type: 'file', name: file.name, status: 'ready', content: content };
        setConfig(prev => ({ ...prev, knowledgeSources: [...prev.knowledgeSources, newSource] }));
      };
      reader.readAsText(file);
      e.target.value = '';
    }
  };

  const handleAddFAQ = () => {
      if (!faqQuestion.trim() || !faqAnswer.trim()) return;
      const newFAQ: FAQItem = {
          id: `faq-${Date.now()}`,
          question: faqQuestion,
          answer: faqAnswer
      };
      setConfig(prev => ({ ...prev, faqs: [...(prev.faqs || []), newFAQ] }));
      setFaqQuestion('');
      setFaqAnswer('');
  };

  const handleDeleteFAQ = (id: string) => {
      setConfig(prev => ({ ...prev, faqs: prev.faqs.filter(f => f.id !== id) }));
  };

  const handleRemoveSource = (idToRemove: string) => { setConfig(prev => ({ ...prev, knowledgeSources: prev.knowledgeSources.filter(s => s.id !== idToRemove) })); };
  
  const openSourceViewer = (source: KnowledgeSource) => {
      setViewingSource(source);
      setEditedContent(source.content);
  };

  const saveSourceContent = () => {
      if (viewingSource) {
          setConfig(prev => ({
              ...prev,
              knowledgeSources: prev.knowledgeSources.map(s => s.id === viewingSource.id ? { ...s, content: editedContent, status: 'ready', error: undefined } : s)
          }));
          setViewingSource(null);
      }
  };

  const handleSave = () => {
    setSaveStatus('saving');
    onSave();
    setTimeout(() => { setSaveStatus('saved'); setTimeout(() => setSaveStatus('idle'), 2000); }, 300);
  };

  return (
    <div className="w-full h-full bg-gray-100 dark:bg-gray-900 p-4 md:p-8 overflow-y-auto">
      <div className="max-w-5xl mx-auto">
        <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Training Center</h2>
            <button onClick={handleSave} disabled={saveStatus === 'saving'} className={`font-bold py-2 px-6 rounded-lg transition-all duration-300 ease-in-out flex items-center shadow-sm ${saveStatus === 'saved' ? 'bg-green-600 text-white' : 'bg-indigo-600 hover:bg-indigo-700 text-white'} disabled:bg-gray-400`}>
                {saveStatus === 'idle' && 'Save Training'}
                {saveStatus === 'saving' && 'Saving...'}
                {saveStatus === 'saved' && 'Saved!'}
            </button>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col h-full min-h-[600px]">
            <div className="flex border-b border-gray-200 dark:border-gray-700">
                <button onClick={() => setActiveTab('knowledge')} className={`flex-1 py-4 text-sm font-bold uppercase tracking-wide transition-colors ${activeTab === 'knowledge' ? 'border-b-2 border-indigo-600 text-indigo-600 dark:text-indigo-400' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>Knowledge Base</button>
                <button onClick={() => setActiveTab('persona')} className={`flex-1 py-4 text-sm font-bold uppercase tracking-wide transition-colors ${activeTab === 'persona' ? 'border-b-2 border-indigo-600 text-indigo-600 dark:text-indigo-400' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>Persona & Style</button>
            </div>

            <div className="p-6 flex-1 overflow-y-auto">
                {activeTab === 'persona' && (
                    <div className="space-y-8 max-w-3xl mx-auto">
                        <div>
                            <div className="flex justify-between items-center mb-2">
                                <label className="block text-sm font-bold text-gray-700 dark:text-gray-300">System Instructions</label>
                                <button onClick={handleEnhancePrompt} disabled={isEnhancing || !config.systemPrompt} className="text-xs flex items-center gap-1 text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 font-semibold disabled:opacity-50">
                                    {isEnhancing ? <span className="animate-spin">✨</span> : '✨ Enhance with AI'}
                                </button>
                            </div>
                            <textarea name="systemPrompt" value={config.systemPrompt} onChange={handleInputChange} rows={12} className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-4 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition" placeholder="You are Sophie..." />
                        </div>
                        <div className="p-6 bg-gray-50 dark:bg-gray-900/50 rounded-xl border border-gray-200 dark:border-gray-700">
                            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-4">Voice Personality</label>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Choose the voice that best matches your agent's persona.</p>
                            <div className="flex items-center gap-4">
                                <select name="voice" value={config.voice} onChange={handleInputChange} className="flex-grow bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500">
                                    {Object.values(PrebuiltVoiceName).map((voice) => (<option key={voice} value={voice}>{voice}</option>))}
                                </select>
                                <button onClick={handlePreviewVoice} disabled={isPlayingVoice} className="bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 px-4 py-2.5 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-600 transition flex items-center gap-2 text-sm font-medium">
                                    {isPlayingVoice ? <span className="animate-spin">...</span> : <SpeakerIcon className="w-4 h-4" />} Preview
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'knowledge' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-full">
                        <div className="flex flex-col h-full">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Data Sources</h3>
                            <div className="flex gap-2 mb-4">
                                <button onClick={() => setInputType('url')} className={`flex-1 py-2 text-xs font-semibold rounded-lg border ${inputType === 'url' ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-900/30 dark:border-indigo-800 dark:text-indigo-300' : 'bg-white border-gray-200 text-gray-600 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-400'}`}>Website URL</button>
                                <button onClick={() => setInputType('text')} className={`flex-1 py-2 text-xs font-semibold rounded-lg border ${inputType === 'text' ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-900/30 dark:border-indigo-800 dark:text-indigo-300' : 'bg-white border-gray-200 text-gray-600 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-400'}`}>Text Snippet</button>
                                <button onClick={() => setInputType('file')} className={`flex-1 py-2 text-xs font-semibold rounded-lg border ${inputType === 'file' ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-900/30 dark:border-indigo-800 dark:text-indigo-300' : 'bg-white border-gray-200 text-gray-600 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-400'}`}>Upload File</button>
                            </div>

                            <div className="bg-gray-50 dark:bg-gray-900/50 p-4 rounded-xl border border-gray-200 dark:border-gray-700 mb-6">
                                {inputType === 'url' && (
                                    <div className="flex flex-col gap-3">
                                        <div className="flex gap-2">
                                            <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} className="flex-grow p-2 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm" placeholder="https://example.com" />
                                            <button onClick={handleAddUrl} disabled={!url || isScanning} className="bg-indigo-600 text-white px-4 py-2 rounded-md text-sm font-bold hover:bg-indigo-700 disabled:opacity-50">Add</button>
                                        </div>
                                        <button onClick={handleScanUrl} disabled={!url || isScanning} className="w-full border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-4 py-2 rounded-md text-sm font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900/40 disabled:opacity-50 flex items-center justify-center gap-2">
                                            {isScanning ? <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div> : <SearchIcon className="w-4 h-4" />}
                                            {isScanning ? 'Scanning...' : 'Scan Website for Links'}
                                        </button>
                                    </div>
                                )}
                                {inputType === 'text' && (
                                    <div className="space-y-2">
                                        <input type="text" value={textSnippetTitle} onChange={(e) => setTextSnippetTitle(e.target.value)} className="w-full p-2 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm" placeholder="Title (e.g. Refund Policy)" />
                                        <textarea value={textSnippetContent} onChange={(e) => setTextSnippetContent(e.target.value)} rows={3} className="w-full p-2 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm" placeholder="Paste text here..." />
                                        <button onClick={handleAddTextSnippet} disabled={!textSnippetContent} className="w-full bg-indigo-600 text-white px-4 py-2 rounded-md text-sm font-bold hover:bg-indigo-700 disabled:opacity-50">Save Snippet</button>
                                    </div>
                                )}
                                {inputType === 'file' && (
                                    <div className="text-center">
                                        <label className="cursor-pointer bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 px-4 py-2 rounded-md text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 block">
                                            Choose File (.txt, .md, .csv)
                                            <input type="file" hidden accept=".txt,.md,.csv" onChange={handleFileUpload} />
                                        </label>
                                    </div>
                                )}
                                {scrapeError && <p className="text-red-500 text-xs mt-2">{scrapeError}</p>}
                            </div>

                            <div className="flex-grow overflow-y-auto space-y-2 pr-2">
                                {config.knowledgeSources.length === 0 && <p className="text-gray-400 text-sm text-center italic mt-10">No sources added yet.</p>}
                                {config.knowledgeSources.map(source => (
                                    <div key={source.id} className="flex items-center p-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg group hover:border-indigo-300 transition-colors cursor-pointer" onClick={() => openSourceViewer(source)}>
                                        {source.type === 'url' ? <GlobeIcon className="w-4 h-4 text-blue-500 shrink-0" /> : source.type === 'text' ? <NoteIcon className="w-4 h-4 text-purple-500 shrink-0" /> : <FileIcon className="w-4 h-4 text-orange-500 shrink-0" />}
                                        <span className="ml-3 text-sm font-medium text-gray-700 dark:text-gray-200 truncate flex-grow">{source.name}</span>
                                        {source.status === 'loading' && <span className="w-3 h-3 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></span>}
                                        {source.status === 'ready' && <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded uppercase font-bold">Ready</span>}
                                        {source.status === 'error' && <span className="text-[10px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded uppercase font-bold">Error</span>}
                                        <button onClick={(e) => { e.stopPropagation(); handleRemoveSource(source.id); }} className="p-1.5 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity ml-2"><TrashIcon className="w-4 h-4" /></button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex flex-col h-full border-t lg:border-t-0 lg:border-l border-gray-200 dark:border-gray-700 pt-6 lg:pt-0 lg:pl-8">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Q&A (FAQs)</h3>
                            <div className="bg-gray-50 dark:bg-gray-900/50 p-4 rounded-xl border border-gray-200 dark:border-gray-700 mb-6">
                                <input type="text" value={faqQuestion} onChange={e => setFaqQuestion(e.target.value)} className="w-full p-2 mb-2 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm" placeholder="User Question (e.g. Refund Policy)" />
                                <textarea value={faqAnswer} onChange={e => setFaqAnswer(e.target.value)} rows={2} className="w-full p-2 mb-2 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm" placeholder="Bot Answer (Strict response)" />
                                <button onClick={handleAddFAQ} disabled={!faqQuestion || !faqAnswer} className="w-full bg-indigo-600 text-white px-4 py-2 rounded-md text-sm font-bold hover:bg-indigo-700 disabled:opacity-50">Add Q&A Pair</button>
                            </div>
                            
                            <div className="flex-grow overflow-y-auto space-y-3 pr-2">
                                {(!config.faqs || config.faqs.length === 0) && <p className="text-gray-400 text-sm text-center italic mt-10">No Q&A pairs added.</p>}
                                {(config.faqs || []).map(faq => (
                                    <div key={faq.id} className="p-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg relative group">
                                        <p className="text-xs font-bold text-indigo-600 mb-1">Q: {faq.question}</p>
                                        <p className="text-sm text-gray-600 dark:text-gray-300">A: {faq.answer}</p>
                                        <button onClick={() => handleDeleteFAQ(faq.id)} className="absolute top-2 right-2 p-1 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><TrashIcon className="w-3.5 h-3.5" /></button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
      </div>

      {/* SCAN RESULTS MODAL */}
      {showScanResults && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
              <div className="bg-white dark:bg-gray-800 w-full max-w-[95vw] sm:max-w-2xl rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 flex flex-col max-h-[80vh]">
                  <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
                      <h3 className="font-bold text-gray-900 dark:text-white">Scan Results ({scannedLinks.length})</h3>
                      <button onClick={() => setShowScanResults(false)}><CloseIcon className="w-5 h-5 text-gray-500" /></button>
                  </div>
                  <div className="p-2 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 flex gap-3">
                      <button onClick={() => setSelectedLinks(new Set(scannedLinks))} className="text-xs text-indigo-600 font-bold px-2 py-1 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded">Select All</button>
                      <button onClick={() => setSelectedLinks(new Set())} className="text-xs text-gray-500 font-bold px-2 py-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded">Deselect All</button>
                  </div>
                  <div className="flex-grow p-4 overflow-y-auto">
                      {scannedLinks.map(link => (
                          <div key={link} className="flex items-center gap-3 py-2 border-b border-gray-100 dark:border-gray-700 last:border-0">
                              <input 
                                type="checkbox" 
                                checked={selectedLinks.has(link)} 
                                onChange={(e) => {
                                    const newSet = new Set(selectedLinks);
                                    if (e.target.checked) newSet.add(link);
                                    else newSet.delete(link);
                                    setSelectedLinks(newSet);
                                }}
                                className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                              />
                              <span className="text-sm text-gray-700 dark:text-gray-300 truncate">{link}</span>
                          </div>
                      ))}
                  </div>
                  <div className="p-4 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center">
                      <span className="text-xs text-gray-500">{selectedLinks.size} pages selected</span>
                      <div className="flex gap-3">
                        <button onClick={() => setShowScanResults(false)} className="px-4 py-2 text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">Cancel</button>
                        <button onClick={handleImportSelectedLinks} className="px-4 py-2 text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg">Import Selected</button>
                      </div>
                  </div>
              </div>
          </div>
      )}

      {viewingSource && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
              <div className="bg-white dark:bg-gray-800 w-full max-w-[95vw] sm:max-w-2xl rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 flex flex-col max-h-[80vh]">
                  <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
                      <h3 className="font-bold text-gray-900 dark:text-white truncate max-w-md">Editing: {viewingSource.name}</h3>
                      <button onClick={() => setViewingSource(null)}><CloseIcon className="w-5 h-5 text-gray-500" /></button>
                  </div>
                  <div className="flex-grow p-4 overflow-hidden flex flex-col">
                      <div className="bg-yellow-50 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-200 p-3 rounded-lg text-xs mb-4">
                          You can edit the text below to remove noise (headers, footers) or incorrect info. This is exactly what the AI will read.
                      </div>
                      <textarea 
                        value={editedContent} 
                        onChange={(e) => setEditedContent(e.target.value)} 
                        className="flex-grow w-full p-4 bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-mono resize-none focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                  </div>
                  <div className="p-4 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-3">
                      <button onClick={() => setViewingSource(null)} className="px-4 py-2 text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">Cancel</button>
                      <button onClick={saveSourceContent} className="px-4 py-2 text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg">Save Content</button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};
export default TrainPanel;
