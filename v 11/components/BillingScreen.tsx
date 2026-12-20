
import React, { useState, useEffect } from 'react';
import { User, BillingPlan } from '../types';
import { supabase } from '../lib/supabase';
import { CheckCircleIcon } from './icons/CheckCircleIcon';
import { getActiveWorkspaceId } from '../lib/workspaceContext';
import { Badge, Button, Card } from './atoms';
import { PageShell } from './layouts';

interface BillingScreenProps {
    user: User;
    onBack: () => void;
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

const BillingScreen: React.FC<BillingScreenProps> = ({ user, onBack }) => {
    const [isLoading, setIsLoading] = useState(false);
    const [plans, setPlans] = useState<BillingPlan[]>(DEFAULT_PLANS);
    const billingCycle = 'monthly';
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
            const activeWorkspaceId = getActiveWorkspaceId();
            if (!activeWorkspaceId) {
                setCheckoutError('Select a workspace before viewing its plans.');
                return;
            }
            const { data: membership } = await supabase
                .from('workspace_members')
                .select('workspace_id')
                .eq('user_id', user.id)
                .eq('workspace_id', activeWorkspaceId)
                .limit(1)
                .maybeSingle();

            if (!membership?.workspace_id) {
                setCheckoutError('Select a workspace before viewing its plans.');
                return;
            }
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
            const targetWorkspaceId = workspaceId;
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

            throw new Error('Checkout did not return a payment URL. Please try again.');
        } catch (error) {
            console.error('Billing checkout failed:', error);
            setCheckoutError(error instanceof Error ? error.message : 'Unable to start checkout. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <PageShell
            title={`Welcome, ${user.name}!`}
            subtitle="Choose the plan that scales with your business."
            actions={<Button variant="outline" size="md" onClick={onBack}>Back to dashboard</Button>}
            maxWidthClassName="max-w-6xl"
            viewportClassName="animate-in fade-in"
            bodyClassName="py-6 md:py-8"
        >
                <div className="mb-8 text-center">
                    {checkoutError && (
                        <p role="alert" className="mx-auto max-w-xl text-sm font-medium text-state-error">
                            {checkoutError}
                        </p>
                    )}

                    <p className="mt-4 text-sm font-semibold text-fg-muted">Monthly billing</p>
                </div>
                
                {/* Plan Cards */}
                <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
                    {plans.map((plan, idx) => {
                        const isPopular = idx === 1;
                        const isCurrent = usageData?.plan_id ? plan.id === usageData.plan_id : plan.isCurrent;
                        return (
                            <Card
                                as="article"
                                key={plan.id}
                                variant={isPopular ? 'raised' : 'default'}
                                padding="lg"
                                className={`relative flex h-full flex-col rounded-3xl ${
                                    isPopular
                                        ? 'border-primary-500 shadow-elev-3'
                                        : 'border-border-default'
                                }`}
                            >
                                {isPopular && (
                                    <Badge size="xs" variant="primary" className="absolute -top-3 left-1/2 -translate-x-1/2 shadow-sm">
                                        Most Popular
                                    </Badge>
                                )}

                                <div className="mb-6">
                                    <h3 className="text-xl font-bold text-fg-primary">{plan.name}</h3>
                                    <p className="mt-3 text-sm text-fg-muted">Confirm pricing in secure checkout.</p>
                                </div>

                                <ul className="space-y-3 flex-grow mb-8">
                                    {plan.features.map((feature, i) => (
                                        <li key={i} className="flex items-start gap-3">
                                            <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-state-success" />
                                            <span className="text-sm text-fg-secondary">{feature}</span>
                                        </li>
                                    ))}
                                </ul>

                                <Button
                                    onClick={() => handleSelectPlan(plan.id)}
                                    disabled={isLoading || isCurrent || !workspaceId}
                                    variant={isPopular ? 'primary' : isCurrent ? 'success' : 'secondary'}
                                    size="lg"
                                    fullWidth
                                    loading={isLoading}
                                >
                                    {isCurrent ? 'Current Plan' : plan.cta}
                                </Button>
                            </Card>
                        );
                    })}
                </div>

                {/* Usage Meters */}
                {user.planId && (
                    <Card variant="default" padding="lg" className="mt-12 rounded-3xl">
                        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <h3 className="text-lg font-bold text-fg-primary">Current Usage</h3>
                            {usageData && (
                                <Badge variant="outline" size="xs">
                                    Billing period: {new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}
                                </Badge>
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
                                    color: 'bg-state-success',
                                },
                                {
                                    label: 'Voice Minutes / Month',
                                    used: usageData.voice_minutes_used,
                                    limit: lim.max_voice_minutes,
                                    color: 'bg-state-info',
                                },
                                {
                                    label: 'API Calls / Month',
                                    used: usageData.api_calls_used,
                                    limit: lim.max_api_calls_per_month,
                                    color: 'bg-secondary-500',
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
                                                    <span className="text-sm font-semibold text-fg-secondary">{m.label}</span>
                                                    <span className={`text-xs font-bold ${isDanger ? 'text-state-error' : isWarning ? 'text-state-warning' : 'text-fg-primary'}`}>
                                                        {m.used.toLocaleString()} / {fmt(m.limit)}
                                                    </span>
                                                </div>
                                                <div className="h-3 w-full overflow-hidden rounded-full bg-bg-muted">
                                                    <div
                                                        className={`h-full rounded-full transition-all duration-700 ${isDanger ? 'bg-state-error' : isWarning ? 'bg-state-warning' : m.color}`}
                                                        style={{ width: m.limit === -1 ? '0%' : `${p}%` }}
                                                    />
                                                </div>
                                                <p className={`mt-1 text-xs font-semibold ${isDanger ? 'text-state-error' : isWarning ? 'text-state-warning' : 'text-fg-muted'}`}>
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
                                        <div className="h-4 rounded bg-bg-muted animate-pulse" />
                                        <div className="h-3 rounded-full bg-bg-subtle animate-pulse" />
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                )}
        </PageShell>
    );
};

export default BillingScreen;
