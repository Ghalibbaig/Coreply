
import React, { useState, useEffect } from 'react';
import { User, BillingPlan } from '../types';
import { supabase } from '../lib/supabase';
import { CheckCircleIcon } from './icons/CheckCircleIcon';

interface BillingScreenProps {
    user: User;
    onPlanSelected: (planId: string) => void;
}

const BillingScreen: React.FC<BillingScreenProps> = ({ user, onPlanSelected }) => {
    const [isLoading, setIsLoading] = useState(false);
    const [plans, setPlans] = useState<BillingPlan[]>([]);
    
    useEffect(() => {
        const fetchPlans = async () => {
            const { data } = await supabase.from('billing_plans').select('*');
            if (data) {
                setPlans(data.map((p: any) => ({
                    id: p.id,
                    name: p.name,
                    price: p.price,
                    features: p.features || [],
                    isCurrent: false,
                    cta: p.cta
                })));
            }
        };
        fetchPlans();
    }, []);

    const handleSelectPlan = (planId: string) => {
        setIsLoading(true);
        // Simulate network delay or real update logic here
        setTimeout(() => {
            onPlanSelected(planId);
        }, 500);
    };

    return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gray-100 dark:bg-gray-900 p-4 sm:p-6 lg:p-8 animate-in fade-in duration-300">
            <div className="text-center mb-8 max-w-2xl">
                <h1 className="text-4xl font-bold text-gray-900 dark:text-white">Welcome, {user.name}!</h1>
                <p className="text-lg text-gray-600 dark:text-gray-400 mt-2">To get started, please select a plan that fits your needs.</p>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start w-full max-w-6xl">
                {plans.length === 0 ? (
                    <div className="col-span-3 text-center text-gray-500 animate-pulse">Loading pricing plans...</div>
                ) : (
                    plans.map(plan => (
                        <div key={plan.id} className="bg-white dark:bg-gray-800/50 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 p-8 flex flex-col hover:border-indigo-500 hover:shadow-2xl transition-all hover:-translate-y-2">
                            <h3 className="text-xl font-bold text-indigo-600 dark:text-indigo-400">{plan.name}</h3>
                            <p className="text-gray-500 dark:text-gray-400 text-sm mb-4">For growing businesses</p>
                            <p className="text-5xl font-bold text-gray-900 dark:text-white mb-6">{plan.price}<span className="text-base font-normal text-gray-500 dark:text-gray-400">/mo</span></p>

                            <ul className="space-y-3 text-sm flex-grow mb-8">
                                {plan.features.map((feature, i) => (
                                    <li key={i} className="flex items-center gap-3">
                                        <CheckCircleIcon className="w-5 h-5 text-green-500 shrink-0" />
                                        <span className="text-gray-600 dark:text-gray-300">{feature}</span>
                                    </li>
                                ))}
                            </ul>
                            <button
                                onClick={() => handleSelectPlan(plan.id)}
                                disabled={isLoading}
                                className="w-full font-semibold py-3 rounded-lg transition-colors bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-gray-400"
                            >
                                {plan.cta}
                            </button>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default BillingScreen;
