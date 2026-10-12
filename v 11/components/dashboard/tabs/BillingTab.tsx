
import React, { useState, useEffect } from 'react';
import { BillingPlan } from '../../../types';
import { supabase } from '../../../lib/supabase';
import { CheckCircleIcon } from '../../icons/CheckCircleIcon';

interface BillingTabProps {
    currentPlanId: string;
    onUpgrade: (planId: string) => void;
}

const BillingTab: React.FC<BillingTabProps> = ({ currentPlanId, onUpgrade }) => {
    const [isLoading, setIsLoading] = useState(true);
    const [upgradingPlanId, setUpgradingPlanId] = useState<string | null>(null);
    const [plans, setPlans] = useState<BillingPlan[]>([]);

    useEffect(() => {
        const fetchPlans = async () => {
            try {
                const { data } = await supabase.from('billing_plans').select('*');
                if (data) {
                    setPlans(data.map((p: any) => ({
                        id: p.id,
                        name: p.name,
                        price: p.price,
                        features: p.features || [],
                        isCurrent: p.id === currentPlanId,
                        cta: p.cta
                    })));
                }
            } finally {
                setIsLoading(false);
            }
        };
        fetchPlans();
    }, [currentPlanId]);

    const handleUpgrade = (planId: string) => {
        setUpgradingPlanId(planId);
        // Simulate network request
        setTimeout(() => {
            onUpgrade(planId);
            setUpgradingPlanId(null);
        }, 1000);
    };

    if (isLoading) {
        return (
            <div className="p-4 sm:p-6 lg:p-8 animate-pulse">
                <div className="h-8 w-48 bg-gray-200 dark:bg-gray-700 rounded-md mb-8"></div>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {Array.from({ length: 3 }).map((_, i) => (
                         <div key={i} className="bg-white dark:bg-gray-800/50 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                            <div className="h-6 w-24 bg-gray-200 dark:bg-gray-700 rounded-md mb-4"></div>
                            <div className="h-10 w-32 bg-gray-200 dark:bg-gray-700 rounded-md mb-6"></div>
                            <div className="space-y-3">
                                <div className="h-4 w-full bg-gray-200 dark:bg-gray-700 rounded-md"></div>
                                <div className="h-4 w-5/6 bg-gray-200 dark:bg-gray-700 rounded-md"></div>
                                <div className="h-4 w-full bg-gray-200 dark:bg-gray-700 rounded-md"></div>
                                <div className="h-4 w-4/6 bg-gray-200 dark:bg-gray-700 rounded-md"></div>
                            </div>
                            <div className="mt-8 h-12 w-full bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
                         </div>
                    ))}
                </div>
            </div>
        );
    }


    return (
        <div className="p-4 sm:p-6 lg:p-8 animate-in fade-in duration-300">
            <h2 className="text-2xl font-bold mb-8">Billing & Plans</h2>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                {plans.map(plan => (
                    <div key={plan.id} className={`bg-white dark:bg-gray-800/50 rounded-xl shadow-sm border ${plan.isCurrent ? 'border-primary-500 ring-2 ring-primary-500/50' : 'border-gray-200 dark:border-gray-700'} p-6 flex flex-col transition-all hover:shadow-md`}>
                        <h3 className={`text-lg font-bold ${plan.isCurrent ? 'text-primary-600 dark:text-primary-400' : 'text-gray-800 dark:text-gray-100'}`}>{plan.name}</h3>
                        <p className="text-gray-500 dark:text-gray-400 text-sm mb-4">For growing businesses</p>
                        <p className="text-4xl font-bold text-gray-900 dark:text-white mb-6">{plan.price}<span className="text-base font-normal text-gray-500 dark:text-gray-400">/mo</span></p>

                        <ul className="space-y-3 text-sm flex-grow">
                            {plan.features.map((feature, i) => (
                                <li key={feature} className="flex items-center gap-3">
                                    <CheckCircleIcon className="w-5 h-5 text-green-500 shrink-0" />
                                    <span className="text-gray-600 dark:text-gray-300">{feature}</span>
                                </li>
                            ))}
                        </ul>
                        <button
                            onClick={() => handleUpgrade(plan.id)}
                            disabled={plan.isCurrent || upgradingPlanId !== null}
                            className={`w-full mt-8 font-semibold py-3 rounded-lg transition-colors flex items-center justify-center ${plan.isCurrent ? 'bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed' : 'bg-primary-600 text-white hover:bg-primary-700'}`}>
                            {upgradingPlanId === plan.id ? (
                                <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                            ) : (
                                plan.isCurrent ? 'Current Plan' : 'Switch Plan'
                            )}
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default BillingTab;
