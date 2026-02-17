
import React, { useState, useEffect } from 'react';
import { User, BillingPlan } from '../types';
import { supabase } from '../lib/supabase';
import { CheckCircleIcon } from './icons/CheckCircleIcon';
import { ArrowLeftIcon } from './icons/ArrowLeftIcon';

interface BillingScreenProps {
    user: User;
    onPlanSelected: (planId: string) => void;
}

const DEFAULT_PLANS: BillingPlan[] = [
    { id: 'starter', name: 'Starter', price: '$0', features: ['2 AI Agents', '1 Workspace', '100 conversations/mo', 'Web chat only', 'Community support'], isCurrent: false, cta: 'Start Free' },
    { id: 'pro', name: 'Pro', price: '$49', features: ['10 AI Agents', '3 Workspaces', '5,000 conversations/mo', 'All channels (WhatsApp, IG, FB)', 'Voice agents', 'Priority support', 'Analytics dashboard'], isCurrent: false, cta: 'Upgrade to Pro' },
    { id: 'agency', name: 'Agency', price: '$199', features: ['50 AI Agents', '10 Workspaces', 'Unlimited conversations', 'All channels + API access', 'White-label branding', 'Dedicated account manager', 'Custom integrations', 'SSO / SAML'], isCurrent: false, cta: 'Go Agency' },
];

const BillingScreen: React.FC<BillingScreenProps> = ({ user, onPlanSelected }) => {
    const [isLoading, setIsLoading] = useState(false);
    const [plans, setPlans] = useState<BillingPlan[]>(DEFAULT_PLANS);
    const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
    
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
                // Mark current plan from defaults
                setPlans(prev => prev.map(p => ({ ...p, isCurrent: p.id === user.planId })));
            }
        };
        fetchPlans();
    }, [user.planId]);

    const handleSelectPlan = async (planId: string) => {
        setIsLoading(true);
        try {
            // In production, this would create a Stripe checkout session
            const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';
            const response = await fetch(`${backendUrl}/api/billing/create-checkout`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ planId, userId: user.id, billingCycle }),
            });
            
            if (response.ok) {
                const { url } = await response.json();
                if (url) {
                    window.location.href = url;
                    return;
                }
            }
            
            // Fallback: direct plan selection
            onPlanSelected(planId);
        } catch {
            // Fallback for development
            onPlanSelected(planId);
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

                    {/* Billing Toggle */}
                    <div className="flex items-center justify-center gap-3 mt-6">
                        <span className={`text-sm font-semibold ${billingCycle === 'monthly' ? 'text-gray-900 dark:text-white' : 'text-gray-400'}`}>Monthly</span>
                        <button 
                            onClick={() => setBillingCycle(prev => prev === 'monthly' ? 'yearly' : 'monthly')}
                            className="relative w-14 h-7 bg-gray-200 dark:bg-white/10 rounded-full transition-colors"
                        >
                            <div className={`absolute top-0.5 w-6 h-6 bg-indigo-600 rounded-full transition-transform shadow-lg ${billingCycle === 'yearly' ? 'translate-x-7' : 'translate-x-0.5'}`} />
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
                                        ? 'border-indigo-500 shadow-[0_20px_60px_rgba(99,102,241,0.2)] dark:shadow-[0_20px_60px_rgba(99,102,241,0.3)] scale-[1.02]' 
                                        : 'border-gray-200 dark:border-white/[0.08] hover:border-indigo-300 dark:hover:border-indigo-500/30 hover:shadow-xl'
                                }`}
                            >
                                {isPopular && (
                                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-[10px] font-bold px-4 py-1 rounded-full uppercase tracking-wider shadow-lg">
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
                                            ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/30'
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

                {/* Usage Meters (if user has a plan) */}
                {user.planId && (
                    <div className="mt-12 bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-3xl p-8">
                        <h3 className="text-lg font-extrabold text-gray-900 dark:text-white mb-6">Current Usage</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                            {[
                                { label: 'Agents', used: 3, limit: 10, color: 'bg-indigo-500' },
                                { label: 'Conversations', used: 1247, limit: 5000, color: 'bg-emerald-500' },
                                { label: 'Workspaces', used: 1, limit: 3, color: 'bg-purple-500' },
                            ].map((meter, i) => (
                                <div key={i}>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">{meter.label}</span>
                                        <span className="text-sm font-bold text-gray-900 dark:text-white">{meter.used.toLocaleString()} / {meter.limit.toLocaleString()}</span>
                                    </div>
                                    <div className="w-full h-3 bg-gray-100 dark:bg-white/5 rounded-full overflow-hidden">
                                        <div 
                                            className={`h-full ${meter.color} rounded-full transition-all duration-700`} 
                                            style={{ width: `${Math.min((meter.used / meter.limit) * 100, 100)}%` }} 
                                        />
                                    </div>
                                    <p className="text-[10px] text-gray-400 mt-1 font-semibold">
                                        {Math.round((meter.used / meter.limit) * 100)}% used
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default BillingScreen;
