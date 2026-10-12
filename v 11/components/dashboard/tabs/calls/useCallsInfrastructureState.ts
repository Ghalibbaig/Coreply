import { useMemo, useState } from 'react';
import { type Agent } from '../../../../types';
import {
  type VoiceDiagnosticsCheck,
  type VoiceSettingsRecord,
  getVoiceConfig,
  getVoiceDiagnostics,
  saveVoiceConfig,
  startVoiceCall,
  validateVoiceConfig,
} from '../../../../lib/callsApi';
import { type VoiceProviderOption } from './CallsInfrastructureSection';

const DEFAULT_GREETING = 'Hello! Thanks for calling. How can I help you today?';
const DEFAULT_SYSTEM_PROMPT = 'You manage workspace-level voice infrastructure and support concise phone conversations.';

const VOICE_PROVIDERS: VoiceProviderOption[] = [
  {
    id: 'twilio',
    name: 'Twilio Voice',
    description: 'Phone numbers, inbound call webhooks, and outbound call delivery.',
    required_credentials: ['account_sid', 'auth_token', 'twiml_app_sid', 'phone_numbers'],
    setup_guide: 'https://console.twilio.com',
    cost: '$0.013-0.09 per minute',
    status: 'available',
  },
  {
    id: 'bland_ai',
    name: 'Bland AI',
    description: 'Outbound AI calling platform for campaigns and workflows.',
    required_credentials: ['api_key', 'phone_number', 'voice_id'],
    setup_guide: 'https://docs.bland.ai',
    cost: '$0.45-0.75 per minute',
    status: 'coming_soon',
  },
  {
    id: 'vapi',
    name: 'Vapi',
    description: 'Voice AI orchestration platform with telephony support.',
    required_credentials: ['api_key', 'assistant_id', 'phone_number'],
    setup_guide: 'https://docs.vapi.ai',
    cost: '$0.02-0.10 per minute',
    status: 'coming_soon',
  },
  {
    id: 'retell_ai',
    name: 'Retell AI',
    description: 'Low-latency voice AI for production phone experiences.',
    required_credentials: ['api_key', 'agent_id', 'phone_number'],
    setup_guide: 'https://docs.retellai.com',
    cost: '$0.30-0.50 per minute',
    status: 'coming_soon',
  },
];

interface UseCallsInfrastructureStateArgs {
  workspaceId: string;
  workspaceName: string;
  agents: Agent[];
  showToast: (msg: string) => void;
  refetchCallHistory: () => Promise<void>;
}

export function useCallsInfrastructureState({
  workspaceId,
  workspaceName,
  agents,
  showToast,
  refetchCallHistory,
}: UseCallsInfrastructureStateArgs) {
  const [settings, setSettings] = useState<VoiceSettingsRecord | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isCalling, setIsCalling] = useState(false);
  const [isLoadingDiagnostics, setIsLoadingDiagnostics] = useState(false);
  const [diagnosticsChecks, setDiagnosticsChecks] = useState<VoiceDiagnosticsCheck[]>([]);
  const [selectedProvider, setSelectedProvider] = useState('twilio');
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [greetingMessage, setGreetingMessage] = useState(DEFAULT_GREETING);
  const [systemPrompt, setSystemPrompt] = useState(DEFAULT_SYSTEM_PROMPT);
  const [defaultOutboundAgentId, setDefaultOutboundAgentId] = useState('');
  const [testNumber, setTestNumber] = useState('');
  const [fromNumber, setFromNumber] = useState('');
  const [infraTab, setInfraTab] = useState<'provider' | 'prompts'>('provider');

  const currentProvider = useMemo(
    () => VOICE_PROVIDERS.find((provider) => provider.id === selectedProvider),
    [selectedProvider]
  );

  const selectedOutboundAgent = useMemo(
    () => agents.find((agent) => agent.id === defaultOutboundAgentId) || null,
    [agents, defaultOutboundAgentId]
  );

  const fetchVoiceSettings = async () => {
    try {
      setIsLoading(true);
      const nextSettings = await getVoiceConfig(workspaceId);
      if (!nextSettings) {
        setSettings(null);
        return;
      }

      setSettings(nextSettings);
      setSelectedProvider(nextSettings.voice_provider || 'twilio');
      setGreetingMessage(nextSettings.greeting_message || DEFAULT_GREETING);
      setSystemPrompt(nextSettings.system_prompt || DEFAULT_SYSTEM_PROMPT);
      setDefaultOutboundAgentId(nextSettings.voice_settings?.default_outbound_agent_id || '');
    } catch (error) {
      console.error('Error fetching calls settings:', error);
      showToast('Failed to load call settings');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchDiagnostics = async () => {
    try {
      setIsLoadingDiagnostics(true);
      const diagnostics = await getVoiceDiagnostics(workspaceId);
      setDiagnosticsChecks(Array.isArray(diagnostics.checks) ? diagnostics.checks : []);
    } catch (error) {
      console.error('Error loading voice diagnostics:', error);
      setDiagnosticsChecks([]);
      showToast('Unable to load runtime diagnostics right now.');
    } finally {
      setIsLoadingDiagnostics(false);
    }
  };

  const handleCredentialChange = (field: string, value: string) => {
    setCredentials((prev) => ({ ...prev, [field]: value }));
  };

  const buildVoiceSettingsPayload = () => ({
    ...(settings?.voice_settings || {}),
    default_outbound_agent_id: defaultOutboundAgentId || null,
    outbound_managed_in_calls: true,
    inbound_managed_in_builder: true,
  });

  const validateRequiredFields = () => {
    if (!currentProvider) {
      showToast('Select a voice provider first');
      return false;
    }

    const hasExistingConfig = Boolean(settings && settings.voice_provider === selectedProvider);
    const missingFields = currentProvider.required_credentials.filter((field) => !credentials[field]);

    if (!hasExistingConfig && missingFields.length > 0) {
      showToast(`Missing fields: ${missingFields.join(', ')}`);
      return false;
    }

    return true;
  };

  const handleValidate = async () => {
    if (!currentProvider) {
      return;
    }

    const missingFields = currentProvider.required_credentials.filter((field) => !credentials[field]);
    if (missingFields.length > 0) {
      showToast(`Missing fields: ${missingFields.join(', ')}`);
      return;
    }

    setIsValidating(true);
    try {
      const data = await validateVoiceConfig({
        voice_provider: selectedProvider,
        credentials,
      }, workspaceId);
      if (data.valid) {
        showToast('Voice credentials are valid');
        await fetchDiagnostics();
        return;
      }

      showToast(data.error || 'Voice credentials are invalid');
    } catch (error) {
      console.error('Error validating voice credentials:', error);
      showToast('Could not validate credentials. Please verify and retry.');
    } finally {
      setIsValidating(false);
    }
  };

  const handleSave = async () => {
    if (!validateRequiredFields()) {
      return;
    }

    setIsSaving(true);
    try {
      await saveVoiceConfig({
        voice_provider: selectedProvider,
        credentials: Object.keys(credentials).length > 0 ? credentials : undefined,
        greeting_message: greetingMessage,
        system_prompt: systemPrompt,
        voice_settings: buildVoiceSettingsPayload(),
      }, workspaceId);

      showToast('Calls settings saved');
      setCredentials({});
      await Promise.all([fetchVoiceSettings(), fetchDiagnostics()]);
    } catch (error) {
      console.error('Error saving calls settings:', error);
      showToast('Could not save call settings. Please retry.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestCall = async () => {
    if (!testNumber.trim()) {
      showToast('Enter a phone number to place an outbound call');
      return;
    }

    setIsCalling(true);
    try {
      await startVoiceCall({
        to: testNumber,
        from: fromNumber || undefined,
        greeting: selectedOutboundAgent
          ? `Hello, this is ${selectedOutboundAgent.name} from ${workspaceName}. ${greetingMessage}`
          : greetingMessage,
        systemPrompt: selectedOutboundAgent?.config?.systemPrompt || systemPrompt,
        agentId: defaultOutboundAgentId || undefined,
        maxDuration: 5,
        enableRecording: true,
        enableTranscription: true,
      }, workspaceId);

      showToast(`Outbound call started${selectedOutboundAgent ? ` with ${selectedOutboundAgent.name}` : ''}`);
      await refetchCallHistory();
    } catch (error) {
      console.error('Error starting outbound call:', error);
      showToast('Could not start outbound call. Check number, provider health, and try again.');
    } finally {
      setIsCalling(false);
    }
  };

  return {
    providers: VOICE_PROVIDERS,
    settings,
    isLoading,
    isSaving,
    isValidating,
    isCalling,
    isLoadingDiagnostics,
    diagnosticsChecks,
    selectedProvider,
    credentials,
    greetingMessage,
    systemPrompt,
    defaultOutboundAgentId,
    testNumber,
    fromNumber,
    infraTab,
    currentProvider,
    selectedOutboundAgent,
    setSelectedProvider,
    setCredentials,
    setGreetingMessage,
    setSystemPrompt,
    setDefaultOutboundAgentId,
    setTestNumber,
    setFromNumber,
    setInfraTab,
    fetchVoiceSettings,
    fetchDiagnostics,
    handleCredentialChange,
    handleValidate,
    handleSave,
    handleTestCall,
  };
}
