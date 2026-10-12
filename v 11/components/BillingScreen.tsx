
import React, { useState, useEffect } from 'react';
import { User, BillingPlan } from '../types';
import { supabase } from '../lib/supabase';
import { CheckCircleIcon } from './icons/CheckCircleIcon';
import { ArrowLeftIcon } from './icons/ArrowLeftIcon';
import { getActiveWorkspaceId } from '../lib/workspaceContext';

interface BillingScreenProps {
    user: User;
    onPlanSelected: (planId: string) => void;
}

const DEFAULT_PLANS: BillingPlan[] = [
    { id: 'starter', name: 'Starter', price: '$0', features: ['2 AI Agents', '1 Workspace', '100 conversations/mo', 'Web chat only', 'Community support'], isCurrent: false, cta: 'Start Free' },
    { id: 'pro', name: 'Pro', price: '$49', features: ['10 AI Agents', '3 Workspaces', '5,000 conversations/mo', 'All channels (WhatsApp, IG, FB)', 'Voice agents', 'Priority support', 'Analytics dashboard'], isCurrent: false, cta: 'Upgrade to Pro' },
    { id: 'agency', name: 'Agency', price: '$199', features: ['50 AI Agents', '10 Workspaces', 'Unlimited conversations', 'All channels + API access', 'White-label branding', 'Dedicated account manager', 'Custom integrations', 'SSO / SAML'], isCurrent: false, cta: 'Go Agency' },
];

interface UsageData {
    messages_used: number;
    voice_minutes_used: number;
    api_calls_used: number;
    agents_count: number;
    plan_id: string;
    plan_limits: {
        max_agents: number;
        max_messages_per_month: number;
        max_voice_minutes: number;
        max_storage_mb: number;
        max_api_calls_per_month: number;
        max_workspaces: number;
    };
}

const BillingScreen: React.FC<BillingScreenProps> = ({ user, onPlanSelected }) => {
    const [isLoading, setIsLoading] = useState(false);
    const [plans, setPlans] = useState<BillingPlan[]>(DEFAULT_PLANS);
    const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
    const [usageData, setUsageData] = useState<UsageData | null>(null);
    const [workspaceId, setWorkspaceId] = useState<string | null>(null);
    const [checkoutError, setCheckoutError] = useState<string | null>(null);

    useEffect(() => {
        const fetchPlans = async () => {
            const { data } = await supabase.from('billing_plans').select('*');
            if (data && data.length > 0) {
                setPlans(data.map((p: any) => ({
                    id: p.id,
                    name: p.name,
                    price: p.price,
                    features: p.features || [],
                    isCurrent: p.id === user.planId,
                    cta: p.cta || 'Select Plan'
                })));
            } else {
                setPlans(prev => prev.map(p => ({ ...p, isCurrent: p.id === user.planId })));
            }
        };
        fetchPlans();
    }, [user.planId]);

    // Fetch real usage data for the user's first workspace
    useEffect(() => {
        const fetchUsage = async () => {
            // Find first workspace this user is a member of
            const { data: membership } = await supabase
                .from('workspace_members')
                .select('workspace_id')
                .eq('user_id', user.id)
                .limit(1)
                .maybeSingle();

            if (!membership?.workspace_id) return;
            setWorkspaceId(membership.workspace_id);

            const { data, error } = await supabase.rpc('get_workspace_usage_with_limits', {
                p_workspace_id: membership.workspace_id,
            });
            if (!error && data) setUsageData(data as UsageData);
        };
        fetchUsage();
    }, [user.id]);

    const handleSelectPlan = async (planId: string) => {
        setIsLoading(true);
        setCheckoutError(null);
        try {
            const normalizedPlan = planId === 'agency' ? 'enterprise' : planId;
            const targetWorkspaceId = workspaceId || getActiveWorkspaceId();
            if (!targetWorkspaceId) {
                throw new Error('Workspace is required to start checkout');
            }

            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.access_token) {
                throw new Error('Your session has expired. Please sign in again.');
            }
            const response = await fetch('/api/billing/create-checkout-session', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + session.access_token,
                    'x-workspace-id': targetWorkspaceId,
                },
                body: JSON.stringify({
                    workspace_id: targetWorkspaceId,
                    plan: normalizedPlan,
                    billing_cycle: billingCycle,
                }),
            });

            const payload = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(payload.error || 'Failed to create checkout session');
            }

            if (payload.checkout_url) {
                window.location.href = payload.checkout_url;
                return;
            }

            onPlanSelected(planId);
        } catch (error) {
            console.error('Billing checkout failed:', error);
            setCheckoutError(error instanceof Error ? error.message : 'Unable to start checkout. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="w-full h-full overflow-y-auto bg-gray-50 dark:bg-[#020617] animate-in fade-in duration-300">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
                {/* Header */}
                <div className="text-center mb-10">
                    <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 dark:text-white mb-2">
                        Welcome, {user.name}!
                    </h1>
                    <p className="text-lg text-gray-500 dark:text-gray-400">
                        Choose the plan that scales with your business.
                    </p>
                    {checkoutError && (
                        <p role="alert" className="mx-auto mt-4 max-w-xl text-sm font-medium text-red-600 dark:text-red-400">
                            {checkoutError}
                        </p>
                    )}

                    {/* Billing Toggle */}
                    <div className="flex items-center justify-center gap-3 mt-6">
                        <span className={`text-sm font-semibold ${billingCycle === 'monthly' ? 'text-gray-900 dark:text-white' : 'text-gray-400'}`}>Monthly</span>
                        <button 
                            onClick={() => setBillingCycle(prev => prev === 'monthly' ? 'yearly' : 'monthly')}
                            className="relative w-14 h-7 bg-gray-200 dark:bg-white/10 rounded-full transition-colors"
                        >
                            <div className={`absolute top-0.5 w-6 h-6 bg-primary-600 rounded-full transition-transform shadow-lg ${billingCycle === 'yearly' ? 'translate-x-7' : 'translate-x-0.5'}`} />
                        </button>
                        <span className={`text-sm font-semibold ${billingCycle === 'yearly' ? 'text-gray-900 dark:text-white' : 'text-gray-400'}`}>
                            Yearly <span className="text-green-500 text-xs font-bold">Save 20%</span>
                        </span>
                    </div>
                </div>
                
                {/* Plan Cards */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                    {plans.map((plan, idx) => {
                        const isPopular = idx === 1;
                        return (
                            <div 
                                key={plan.id} 
                                className={`relative bg-white dark:bg-white/[0.03] rounded-[32px] border-2 p-8 flex flex-col transition-all duration-500 hover:-translate-y-2 ${
                                    isPopular 
                                        ? 'border-primary-500 shadow-[0_20px_60px_rgba(99,102,241,0.2)] dark:shadow-[0_20px_60px_rgba(99,102,241,0.3)] scale-[1.02]'
                                        : 'border-gray-200 dark:border-white/[0.08] hover:border-primary-300 dark:hover:border-primary-500/30 hover:shadow-xl'
                                }`}
                            >
                                {isPopular && (
                                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-primary-500 to-purple-600 text-white text-[10px] font-bold px-4 py-1 rounded-full uppercase tracking-wider shadow-lg">
                                        Most Popular
                                    </div>
                                )}

                                <div className="mb-6">
                                    <h3 className="text-xl font-extrabold text-gray-900 dark:text-white">{plan.name}</h3>
                                    <div className="mt-3 flex items-baseline gap-1">
                                        <span className="text-4xl sm:text-5xl font-extrabold text-gray-900 dark:text-white">
                                            {billingCycle === 'yearly' && plan.price !== '$0' 
                                                ? `$${Math.round(parseInt(plan.price.replace('$', '')) * 0.8)}`
                                                : plan.price
                                            }
                                        </span>
                                        {plan.price !== '$0' && (
                                            <span className="text-sm text-gray-500 font-semibold">/mo</span>
                                        )}
                                    </div>
                                    {billingCycle === 'yearly' && plan.price !== '$0' && (
                                        <p className="text-xs text-green-500 font-bold mt-1">
                                            Save ${Math.round(parseInt(plan.price.replace('$', '')) * 12 * 0.2)}/year
                                        </p>
                                    )}
                                </div>

                                <ul className="space-y-3 flex-grow mb-8">
                                    {plan.features.map((feature, i) => (
                                        <li key={i} className="flex items-start gap-3">
                                            <CheckCircleIcon className="w-5 h-5 text-green-500 shrink-0 mt-0.5" />
                                            <span className="text-sm text-gray-600 dark:text-gray-300">{feature}</span>
                                        </li>
                                    ))}
                                </ul>

                                <button
                                    onClick={() => handleSelectPlan(plan.id)}
                                    disabled={isLoading || plan.isCurrent}
                                    className={`w-full font-bold py-4 rounded-2xl transition-all active:scale-95 disabled:opacity-50 ${
                                        isPopular
                                            ? 'bg-primary-600 hover:bg-primary-700 text-white shadow-lg shadow-primary-500/30'
                                            : plan.isCurrent
                                                ? 'bg-green-50 dark:bg-green-500/10 text-green-600 border-2 border-green-200 dark:border-green-500/30 cursor-default'
                                                : 'bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 text-gray-900 dark:text-white border border-gray-200 dark:border-white/10'
                                    }`}
                                >
                                    {plan.isCurrent ? 'Current Plan' : plan.cta}
                                </button>
                            </div>
                        );
                    })}
                </div>

                {/* Usage Meters */}
                {user.planId && (
                    <div className="mt-12 bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-3xl p-8">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">Current Usage</h3>
                            {usageData && (
                                <span className="text-xs font-semibold text-gray-400 dark:text-gray-500">
                                    Billing period: {new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}
                                </span>
                            )}
                        </div>

                        {usageData ? (() => {
                            const lim = usageData.plan_limits;
                            const fmt = (n: number) => n === -1 ? '∞' : n.toLocaleString();
                            const pct = (used: number, max: number) => max === -1 ? 0 : Math.min((used / Math.max(max, 1)) * 100, 100);
                            const meters = [
                                {
                                    label: 'Agents',
                                    used: Number(usageData.agents_count),
                                    limit: lim.max_agents,
                                    color: 'bg-primary-500',
                                },
                                {
                                    label: 'Messages / Month',
                                    used: usageData.messages_used,
                                    limit: lim.max_messages_per_month,
                                    color: 'bg-emerald-500',
                                },
                                {
                                    label: 'Voice Minutes / Month',
                                    used: usageData.voice_minutes_used,
                                    limit: lim.max_voice_minutes,
                                    color: 'bg-blue-500',
                                },
                                {
                                    label: 'API Calls / Month',
                                    used: usageData.api_calls_used,
                                    limit: lim.max_api_calls_per_month,
                                    color: 'bg-purple-500',
                                },
                            ];
                            return (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                    {meters.map((m, i) => {
                                        const p = pct(m.used, m.limit);
                                        const isWarning = m.limit !== -1 && p >= 80;
                                        const isDanger  = m.limit !== -1 && p >= 95;
                                        return (
                                            <div key={i}>
                                                <div className="flex items-center justify-between mb-2">
                                                    <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">{m.label}</span>
                                                    <span className={`text-xs font-bold ${isDanger ? 'text-red-500' : isWarning ? 'text-yellow-500' : 'text-gray-900 dark:text-white'}`}>
                                                        {m.used.toLocaleString()} / {fmt(m.limit)}
                                                    </span>
                                                </div>
                                                <div className="w-full h-3 bg-gray-100 dark:bg-white/5 rounded-full overflow-hidden">
                                                    <div
                                                        className={`h-full rounded-full transition-all duration-700 ${isDanger ? 'bg-red-500' : isWarning ? 'bg-yellow-500' : m.color}`}
                                                        style={{ width: m.limit === -1 ? '0%' : `${p}%` }}
                                                    />
                                                </div>
                                                <p className={`text-[10px] mt-1 font-semibold ${isDanger ? 'text-red-500' : isWarning ? 'text-yellow-500' : 'text-gray-400'}`}>
                                                    {m.limit === -1 ? 'Unlimited' : `${Math.round(p)}% used`}
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>
                            );
                        })() : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                {Array.from({ length: 4 }).map((_, i) => (
                                    <div key={i} className="space-y-2">
                                        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                                        <div className="h-3 bg-gray-100 dark:bg-gray-800 rounded-full animate-pulse" />
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default BillingScreen;
