import React, { useState } from 'react';

interface OnboardingWizardProps {
  onComplete: (data: OnboardingData) => void;
  onSkip: () => void;
  userName: string;
}

export interface OnboardingData {
  businessType: string;
  teamSize: string;
  primaryChannel: string;
  goal: string;
}

const STEPS = [
  {
    id: 'welcome',
    title: 'Welcome to CoReply',
    subtitle: "Let's personalize your experience in 60 seconds.",
  },
  {
    id: 'business',
    title: 'What type of business?',
    subtitle: 'This helps us recommend the right templates.',
    options: [
      { value: 'ecommerce', label: 'E-commerce', icon: '🛍️' },
      { value: 'saas', label: 'SaaS / Tech', icon: '💻' },
      { value: 'services', label: 'Professional Services', icon: '🏢' },
      { value: 'healthcare', label: 'Healthcare', icon: '⚕️' },
      { value: 'education', label: 'Education', icon: '📚' },
      { value: 'other', label: 'Other', icon: '🌐' },
    ],
  },
  {
    id: 'team',
    title: 'How big is your team?',
    subtitle: "We'll configure the right plan defaults.",
    options: [
      { value: 'solo', label: 'Just me', icon: '👤' },
      { value: 'small', label: '2-10 people', icon: '👥' },
      { value: 'medium', label: '11-50 people', icon: '🏬' },
      { value: 'large', label: '50+ people', icon: '🏢' },
    ],
  },
  {
    id: 'channel',
    title: 'Primary channel?',
    subtitle: 'Where do most of your customers reach you?',
    options: [
      { value: 'whatsapp', label: 'WhatsApp', icon: '💬' },
      { value: 'instagram', label: 'Instagram', icon: '📸' },
      { value: 'facebook', label: 'Facebook', icon: '👍' },
      { value: 'web', label: 'Website Chat', icon: '🌐' },
      { value: 'voice', label: 'Phone / Voice', icon: '📞' },
    ],
  },
  {
    id: 'goal',
    title: "What's your #1 goal?",
    subtitle: "We'll pre-configure your workspace for this.",
    options: [
      { value: 'support', label: 'Automate Support', icon: '🤖' },
      { value: 'leads', label: 'Generate Leads', icon: '🎯' },
      { value: 'sales', label: 'Boost Sales', icon: '💰' },
      { value: 'engagement', label: 'Customer Engagement', icon: '❤️' },
    ],
  },
];

const OnboardingWizard: React.FC<OnboardingWizardProps> = ({ onComplete, onSkip, userName }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const step = STEPS[currentStep];
  const isWelcome = step.id === 'welcome';
  const isLast = currentStep === STEPS.length - 1;
  const progress = ((currentStep) / (STEPS.length - 1)) * 100;

  const handleSelect = (value: string) => {
    const newAnswers = { ...answers, [step.id]: value };
    setAnswers(newAnswers);

    if (isLast) {
      onComplete({
        businessType: newAnswers.business || '',
        teamSize: newAnswers.team || '',
        primaryChannel: newAnswers.channel || '',
        goal: newAnswers.goal || '',
      });
    } else {
      setCurrentStep(prev => prev + 1);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 backdrop-blur-xl p-2 sm:p-4 fade-in duration-300">
      <div className="w-full max-w-lg bg-white dark:bg-[#0B0C10] rounded-[32px] sm:rounded-[40px] shadow-[0_20px_40px_rgba(99,102,241,0.15)] sm:shadow-[0_40px_100px_rgba(99,102,241,0.3)] border border-gray-100 dark:border-white/10 p-4 sm:p-8 md:p-10 relative overflow-hidden zoom-in-95 duration-300">
        {/* Progress Bar */}
        <div className="absolute top-0 left-0 w-full h-1 bg-gray-100 dark:bg-white/5">
          <div 
            className="h-full bg-gradient-to-r from-primary-500 to-purple-500 transition-all duration-500 ease-out" 
            style={{ width: `${progress}%` }} 
          />
        </div>

        {/* Skip */}
        <button 
          onClick={onSkip} 
          className="absolute top-3 right-3 sm:top-6 sm:right-6 text-[10px] sm:text-xs font-bold text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 uppercase tracking-widest transition-colors px-2 py-1 sm:px-3 sm:py-1.5 rounded-md"
        >
          Skip
        </button>

        {/* Step counter */}
        {!isWelcome && (
          <div className="text-[9px] sm:text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] mb-4 sm:mb-6">
            Step {currentStep} of {STEPS.length - 1}
          </div>
        )}

        {/* Welcome step */}
        {isWelcome ? (
          <div className="text-center py-6 sm:py-8">
            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-primary-500 via-purple-600 to-pink-500 rounded-2xl sm:rounded-3xl flex items-center justify-center mx-auto mb-4 sm:mb-6 shadow-lg transform rotate-[-8deg]">
              <span className="font-extrabold text-3xl sm:text-4xl text-white">C</span>
            </div>
            <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-gray-900 dark:text-white mb-1 sm:mb-2">
              Hey {userName.split(' ')[0]}! 👋
            </h2>
            <p className="text-gray-500 dark:text-gray-400 mb-6 sm:mb-10 text-xs sm:text-sm">{step.subtitle}</p>
            <button
              onClick={() => setCurrentStep(1)}
              className="w-full bg-primary-600 hover:bg-primary-700 text-white font-bold py-3 sm:py-4 rounded-xl sm:rounded-2xl transition-all shadow-lg shadow-primary-500/30 active:scale-95 text-base sm:text-lg"
            >
              Let's Go &rarr;
            </button>
          </div>
        ) : (
          <>
            <h2 className="text-base xs:text-lg sm:text-xl md:text-2xl font-extrabold text-gray-900 dark:text-white mb-1">{step.title}</h2>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mb-5 sm:mb-8">{step.subtitle}</p>

            <div className="grid grid-cols-1 xs:grid-cols-2 gap-2 sm:gap-3">
              {step.options?.map(option => (
                <button
                  key={option.value}
                  onClick={() => handleSelect(option.value)}
                  className={`group text-left p-3 sm:p-4 rounded-xl sm:rounded-2xl border-2 transition-all duration-300 hover:-translate-y-0.5 active:scale-95 min-h-[56px] sm:min-h-[64px]
                    ${answers[step.id] === option.value
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-500/10 shadow-lg shadow-primary-500/10'
                      : 'border-gray-200 dark:border-white/10 hover:border-primary-300 dark:hover:border-primary-500/40 bg-gray-50 dark:bg-white/[0.03]'
                    }
                  `}
                >
                  <div className="text-xl sm:text-2xl mb-1 sm:mb-2">{option.icon}</div>
                  <div className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white">{option.label}</div>
                </button>
              ))}
            </div>

            {/* Back button */}
            {currentStep > 1 && (
              <button
                onClick={() => setCurrentStep(prev => prev - 1)}
                className="mt-4 sm:mt-6 text-[10px] sm:text-xs font-bold text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 uppercase tracking-widest transition-colors px-2 py-1 sm:px-3 sm:py-1.5 rounded-md"
              >
                &larr; Back
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default OnboardingWizard;
