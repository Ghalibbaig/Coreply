import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MoonIcon } from '../../icons/MoonIcon';
import { SunIcon } from '../../icons/SunIcon';
import { KeyIcon } from '../../icons/KeyIcon';
import { CreditCardIcon } from '../../icons/CreditCardIcon';
import { User } from '../../../types';
import { CheckCircleIcon } from '../../icons/CheckCircleIcon';
import { ZapIcon } from '../../icons/ZapIcon';
import { supabase } from '../../../lib/supabase';
import { getActiveWorkspaceId } from '../../../lib/workspaceContext';

interface SettingsScreenProps {
  showToast: (message: string) => void;
  themeMode: 'light' | 'dark';
  setThemeMode: (mode: 'light' | 'dark') => void;
  user: User;
  onUpdatePlan: (planId: string) => void;
}

interface ApiPlan {
  id: string;
  name: string;
  price: number | 'custom';
  features: string[];
  limits?: {
    daily_messages?: number;
  };
}

interface BillingWorkspaceResponse {
  subscription?: {
    plan?: string;
  };
  usage_today?: number;
}

const SettingsScreen: React.FC<SettingsScreenProps> = ({ showToast, themeMode, setThemeMode, user, onUpdatePlan }) => {
  const [updatingPlan, setUpdatingPlan] = useState<string | null>(null);
  const [isLoadingBilling, setIsLoadingBilling] = useState(false);
  const [workspacePlanId, setWorkspacePlanId] = useState<string>(user.planId || 'free');
  const [usageToday, setUsageToday] = useState<number>(0);
  const [plans, setPlans] = useState<ApiPlan[]>([]);

  const loadBillingData = useCallback(async () => {
    const workspaceId = getActiveWorkspaceId();
    if (!workspaceId) {
      setPlans([]);
      return;
    }

    setIsLoadingBilling(true);
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;

      if (!token) {
        showToast('Please sign in again to load billing data.');
        return;
      }

      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
        'x-workspace-id': workspaceId,
      };

      const [plansResponse, workspaceResponse] = await Promise.all([
        fetch('/api/billing/plans'),
        fetch(`/api/billing/workspace/${workspaceId}`, { headers }),
      ]);

      const plansPayload = await plansResponse.json().catch(() => ({}));
      const workspacePayload = (await workspaceResponse.json().catch(() => ({}))) as BillingWorkspaceResponse;

      if (plansResponse.ok && plansPayload?.plans && typeof plansPayload.plans === 'object') {
        const normalized = Object.values(plansPayload.plans) as ApiPlan[];
        setPlans(normalized);
      } else {
        setPlans([]);
      }

      if (workspaceResponse.ok) {
        setUsageToday(Number(workspacePayload.usage_today || 0));
        if (workspacePayload.subscription?.plan) {
          setWorkspacePlanId(workspacePayload.subscription.plan);
        }
      }
    } catch (error) {
      console.error('Failed to load billing data:', error);
      showToast('Unable to load billing details right now.');
    } finally {
      setIsLoadingBilling(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadBillingData();
  }, [loadBillingData]);

  const currentPlan = useMemo(() => {
    return plans.find((plan) => plan.id === workspacePlanId) || null;
  }, [plans, workspacePlanId]);

  const dailyLimit = Math.max(1, Number(currentPlan?.limits?.daily_messages || 0));
  const usagePercentage = dailyLimit > 0 ? Math.min(100, Math.round((usageToday / dailyLimit) * 100)) : 0;

  const handleUpgrade = async (planId: string) => {
    if (planId === workspacePlanId) return;
    setUpdatingPlan(planId);

    try {
      onUpdatePlan(planId);
      setWorkspacePlanId(planId);
      showToast(`Plan switched to ${planId}.`);
    } catch (error) {
      console.error('Plan change failed:', error);
      showToast('Could not change plan right now.');
    } finally {
      setUpdatingPlan(null);
    }
  };

  return (
    <div className="w-full h-full flex flex-col animate-in fade-in duration-300">
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 h-16 flex items-center flex-shrink-0 z-10 sticky top-0">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Settings</h1>
      </header>
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="max-w-4xl mx-auto space-y-12">
          <section>
            <div className="flex items-center gap-3 mb-4">
              <ZapIcon className="w-6 h-6 text-primary-500" />
              <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200">API Health & Usage</h2>
            </div>
            <div className="bg-white dark:bg-gray-800/50 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-gray-800 dark:text-gray-200">Workspace Usage</h3>
                    <span className={`w-2 h-2 rounded-full ${isLoadingBilling ? 'bg-yellow-500 animate-pulse' : 'bg-green-500 animate-pulse'}`}></span>
                    <span className={`text-[10px] font-black uppercase ${isLoadingBilling ? 'text-yellow-500' : 'text-green-500'}`}>{isLoadingBilling ? 'Syncing' : 'Operational'}</span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Live usage from backend billing endpoints for the active workspace.</p>
                </div>
                <div className="bg-primary-50 dark:bg-primary-900/20 px-4 py-2 rounded-xl border border-primary-100 dark:border-primary-500/20">
                  <span className="text-[10px] font-black text-primary-600 dark:text-primary-400 uppercase block mb-1">Today</span>
                  <span className="text-lg font-black text-primary-700 dark:text-primary-300">{usageToday} Requests</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-end mb-2">
                  <span className="text-xs font-black text-gray-500 uppercase tracking-widest">Daily Plan Usage</span>
                  <span className="text-sm font-bold text-gray-900 dark:text-white">{usagePercentage}% Used</span>
                </div>
                <div className="w-full h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ease-out rounded-full ${usagePercentage > 80 ? 'bg-red-500' : 'bg-primary-600'}`}
                    style={{ width: `${usagePercentage}%` }}
                  />
                </div>
                <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                  Limit: {dailyLimit} requests/day on current plan.
                </p>
              </div>
            </div>
          </section>

          <section>
            <div className="flex items-center gap-3 mb-4">
              <CreditCardIcon className="w-6 h-6 text-gray-500 dark:text-gray-400" />
              <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200">Billing & Plans</h2>
            </div>
            <div className="bg-white dark:bg-gray-800/50 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <div className="mb-6">
                <h3 className="font-semibold text-gray-800 dark:text-gray-200">Current Subscription</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">Manage your billing and plan details.</p>
              </div>

              {plans.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 dark:border-gray-600 p-6 text-center text-sm text-gray-500 dark:text-gray-400">
                  {isLoadingBilling ? 'Loading plans...' : 'No billing plans available.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {plans.map((plan) => {
                    const isCurrent = workspacePlanId === plan.id;
                    const displayPrice = typeof plan.price === 'number' ? `$${plan.price}` : String(plan.price).toUpperCase();

                    return (
                      <div key={plan.id} className={`rounded-xl border p-4 flex flex-col transition-all ${isCurrent ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 ring-1 ring-primary-500' : 'border-gray-200 dark:border-gray-700 hover:border-primary-300 dark:hover:border-primary-700'}`}>
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-bold text-gray-900 dark:text-white">{plan.name}</h4>
                          {isCurrent && <span className="text-[10px] font-bold bg-primary-100 text-primary-700 dark:bg-primary-900 dark:text-primary-300 px-2 py-0.5 rounded-full">Active</span>}
                        </div>
                        <div className="text-2xl font-bold text-gray-900 dark:text-white mb-4">{displayPrice}<span className="text-sm font-normal text-gray-500">/mo</span></div>
                        <ul className="space-y-2 mb-6 flex-grow">
                          {(plan.features || []).slice(0, 2).map((feature, i) => (
                            <li key={i} className="text-xs text-gray-600 dark:text-gray-300 flex items-center gap-2">
                              <CheckCircleIcon className="w-3 h-3 text-green-500" /> {feature}
                            </li>
                          ))}
                        </ul>
                        <button
                          onClick={() => void handleUpgrade(plan.id)}
                          disabled={isCurrent || updatingPlan !== null}
                          className={`w-full py-2 rounded-lg text-xs font-bold transition-colors flex items-center justify-center ${isCurrent ? 'bg-gray-200 dark:bg-gray-700 text-gray-500 cursor-not-allowed' : 'bg-primary-600 text-white hover:bg-primary-700'}`}
                        >
                          {updatingPlan === plan.id ? <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span> : (isCurrent ? 'Current Plan' : 'Select Plan')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          <section>
            <div className="flex items-center gap-3 mb-4">
              <SunIcon className="w-6 h-6 text-gray-500 dark:text-gray-400" />
              <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200">Appearance</h2>
            </div>
            <div className="bg-white dark:bg-gray-800/50 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="font-semibold text-gray-800 dark:text-gray-200 mb-2">Theme</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">Choose how the dashboard looks. This will be saved for your next visit.</p>
              <div className="flex items-center gap-2 p-1 bg-gray-100 dark:bg-gray-900 rounded-lg w-fit">
                <button onClick={() => setThemeMode('light')} className={`px-4 py-2 text-sm font-semibold rounded-md flex items-center gap-2 transition-colors ${themeMode === 'light' ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:bg-white/50 dark:hover:bg-gray-800/50'}`}>
                  <SunIcon className="w-5 h-5" /> Light
                </button>
                <button onClick={() => setThemeMode('dark')} className={`px-4 py-2 text-sm font-semibold rounded-md flex items-center gap-2 transition-colors ${themeMode === 'dark' ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:bg-white/50 dark:hover:bg-gray-800/50'}`}>
                  <MoonIcon className="w-5 h-5" /> Dark
                </button>
              </div>
            </div>
          </section>

          <section>
            <div className="flex items-center gap-3 mb-4">
              <KeyIcon className="w-6 h-6 text-gray-500 dark:text-gray-400" />
              <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200">API Management</h2>
            </div>
            <div className="bg-white dark:bg-gray-800/50 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                API secrets are managed per provider in workspace settings. Static key display and one-click generation are disabled here to avoid exposing placeholders or incorrect credentials.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default SettingsScreen;
