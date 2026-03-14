import { useEffect, useMemo, useState } from 'react';

export type CallsSidebarSectionId = 'campaigns' | 'leads' | 'dialer' | 'infrastructure' | 'analytics';

const SIDEBAR_SHORTCUTS: CallsSidebarSectionId[] = ['campaigns', 'leads', 'dialer', 'infrastructure', 'analytics'];
const SIDEBAR_COLLAPSED_STORAGE_KEY = 'calls_sidebar_collapsed';

interface UseCallsSidebarNavigationArgs {
  campaignsCount: number;
  selectedCampaignId: string;
  selectedCampaignLeadsCount: number;
  selectedOutboundAgentName?: string;
  isProviderConfigured: boolean;
  callHistoryCount: number;
}

export function useCallsSidebarNavigation({
  campaignsCount,
  selectedCampaignId,
  selectedCampaignLeadsCount,
  selectedOutboundAgentName,
  isProviderConfigured,
  callHistoryCount,
}: UseCallsSidebarNavigationArgs) {
  const [activeSidebarSection, setActiveSidebarSection] = useState<CallsSidebarSectionId>('campaigns');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const sidebarSections = useMemo(() => ([
    { id: 'campaigns' as CallsSidebarSectionId, label: 'Campaigns', short: 'CP', shortcut: '1', hint: `${campaignsCount} active records` },
    { id: 'leads' as CallsSidebarSectionId, label: 'Leads', short: 'LD', shortcut: '2', hint: selectedCampaignId ? `${selectedCampaignLeadsCount} in selected` : 'Select campaign first' },
    { id: 'dialer' as CallsSidebarSectionId, label: 'Dialer', short: 'DL', shortcut: '3', hint: selectedOutboundAgentName || 'No outbound agent' },
    { id: 'infrastructure' as CallsSidebarSectionId, label: 'Infrastructure', short: 'IN', shortcut: '4', hint: isProviderConfigured ? 'Provider connected' : 'Not configured' },
    { id: 'analytics' as CallsSidebarSectionId, label: 'Analytics', short: 'AN', shortcut: '5', hint: `${callHistoryCount} calls tracked` },
  ]), [campaignsCount, callHistoryCount, selectedCampaignId, selectedCampaignLeadsCount, selectedOutboundAgentName, isProviderConfigured]);

  const scrollToSection = (sectionId: CallsSidebarSectionId) => {
    setActiveSidebarSection(sectionId);
    const sectionNode = document.getElementById(`calls-section-${sectionId}`);
    if (sectionNode) {
      sectionNode.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY);
      if (raw === null) {
        return;
      }
      setIsSidebarCollapsed(raw === 'true');
    } catch {
      // Ignore localStorage access failures.
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(isSidebarCollapsed));
    } catch {
      // Ignore localStorage access failures.
    }
  }, [isSidebarCollapsed]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isTypingTarget =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable;

      if (isTypingTarget) {
        return;
      }

      if (!/^[1-5]$/.test(event.key)) {
        return;
      }

      const index = Number(event.key) - 1;
      const sectionId = SIDEBAR_SHORTCUTS[index];
      if (sectionId) {
        event.preventDefault();
        scrollToSection(sectionId);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        if (!visible?.target?.id) {
          return;
        }

        const id = visible.target.id.replace('calls-section-', '') as CallsSidebarSectionId;
        if (SIDEBAR_SHORTCUTS.includes(id)) {
          setActiveSidebarSection(id);
        }
      },
      {
        root: null,
        threshold: [0.2, 0.35, 0.55],
        rootMargin: '-20% 0px -55% 0px',
      }
    );

    SIDEBAR_SHORTCUTS.forEach((sectionId) => {
      const node = document.getElementById(`calls-section-${sectionId}`);
      if (node) {
        observer.observe(node);
      }
    });

    return () => observer.disconnect();
  }, []);

  return {
    activeSidebarSection,
    isSidebarCollapsed,
    setIsSidebarCollapsed,
    sidebarSections,
    scrollToSection,
  };
}