import React, { useEffect, useState } from 'react';
import { ChatbotConfig } from '../types';
import { CloseIcon } from './icons/CloseIcon';
import { useConfig } from '../context/ConfigContext';

const GreetingPreview: React.FC<{ onOpen: () => void; onGreetingButtonClick: (text: string) => void; onGreetingVisibilityChange?: (visible: boolean) => void; }> = ({ onOpen, onGreetingButtonClick, onGreetingVisibilityChange }) => {
    const { config } = useConfig();
    const [isBubbleVisible, setIsBubbleVisible] = useState(true);
    
    // Map launcherSize setting → Tailwind size classes (Small/Medium/Large)
    const sizeMap: Record<string, string> = { Small: 'w-12 h-12', Medium: 'w-14 h-14', Large: 'w-20 h-20' };
    const launcherSizeClass = sizeMap[config.launcherSize] ?? (config.useLargeLauncher ? 'w-16 h-16' : 'w-14 h-14');
    // Launcher background uses headerColor so the color picker works
    const launcherColor = config.headerColor || '#6366f1';
    // Align the whole stack to the configured side
    const alignClass = config.launcherPosition === 'Left' ? 'items-start' : 'items-end';

    // Launcher button with color-matched pulse rings + vibrating particles
    const LauncherBtn = () => (
        <div className="relative inline-flex items-center justify-center">
            {/* Pulse rings — sized to match the button, color from primary */}
            {config.useBluePulse && (
                <>
                    <span
                        className="absolute inset-0 rounded-full animate-ping pointer-events-none"
                        style={{ backgroundColor: launcherColor, opacity: 0.35, animationDuration: '1.8s' }}
                    />
                    <span
                        className="absolute rounded-full animate-ping pointer-events-none"
                        style={{ inset: '-7px', backgroundColor: launcherColor, opacity: 0.18, animationDuration: '2.5s', animationDelay: '0.5s' }}
                    />
                </>
            )}
            <button
                onClick={onOpen}
                style={{ backgroundColor: launcherColor, position: 'relative', zIndex: 2 }}
                className={`${launcherSizeClass} rounded-full flex items-center justify-center text-white shadow-2xl transition-transform hover:scale-110`}
            >
                <img src={config.avatarUrl} alt="Avatar" className="w-full h-full object-cover rounded-full" />
            </button>
        </div>
    );

    useEffect(() => {
        onGreetingVisibilityChange?.(Boolean(config.showGreeting && isBubbleVisible));
    }, [config.showGreeting, isBubbleVisible, onGreetingVisibilityChange]);

    if (!config.showGreeting && !isBubbleVisible) {
        return <LauncherBtn />;
    }

    return (
        <div className={`flex flex-col gap-2 ${alignClass}`}>
            {config.showGreeting && isBubbleVisible && (
                <div className="w-64 animate-in fade-in slide-in-from-bottom-3 duration-300">
                    <div className="bg-white dark:bg-gray-800 p-3 rounded-xl shadow-2xl relative border border-gray-100 dark:border-gray-700">
                        <button onClick={() => setIsBubbleVisible(false)} className="absolute top-1 right-1 p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"><CloseIcon className="w-3 h-3" /></button>
                        <p className="text-sm text-gray-700 dark:text-gray-200 pr-4">{config.welcomeMessage}</p>
                        {config.showButtons && (
                            <div className="flex flex-wrap gap-2 mt-2 border-t border-gray-100 dark:border-gray-700 pt-2">
                                {config.greetingButtons?.map(btn => <button key={btn.id} onClick={() => onGreetingButtonClick(btn.text)} className="text-xs font-semibold text-primary-600 bg-primary-50 dark:bg-primary-900/50 dark:text-primary-300 px-2 py-1 rounded-md hover:bg-primary-100 dark:hover:bg-primary-900">{btn.text}</button>)}
                            </div>
                        )}
                    </div>
                    {/* Arrow pointing down to the launcher */}
                    <div className={`w-3 h-3 bg-white dark:bg-gray-800 rotate-45 shadow-sm border-r border-b border-gray-100 dark:border-gray-700 mt-[-6px] mb-[-2px] ${config.launcherPosition === 'Left' ? 'ml-6' : 'ml-auto mr-6'}`}></div>
                </div>
            )}
            <LauncherBtn />
        </div>
    )
};

export default GreetingPreview;