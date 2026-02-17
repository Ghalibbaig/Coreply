import React, { useEffect, useState } from 'react';
import { ChatbotConfig } from '../types';
import { CloseIcon } from './icons/CloseIcon';
import { useConfig } from '../context/ConfigContext';

const GreetingPreview: React.FC<{ onOpen: () => void; onGreetingButtonClick: (text: string) => void; onGreetingVisibilityChange?: (visible: boolean) => void; }> = ({ onOpen, onGreetingButtonClick, onGreetingVisibilityChange }) => {
    const { config } = useConfig();
    const [isBubbleVisible, setIsBubbleVisible] = useState(true);
    
    const launcherSizeClass = config.useLargeLauncher ? 'w-16 h-16' : 'w-14 h-14';
    const bubblePositionClass = config.launcherPosition === 'Left' ? 'left-0' : 'right-0';

    useEffect(() => {
        onGreetingVisibilityChange?.(Boolean(config.showGreeting && isBubbleVisible));
    }, [config.showGreeting, isBubbleVisible, onGreetingVisibilityChange]);

    if (!config.showGreeting && !isBubbleVisible) {
        return (
             <button onClick={onOpen} className={`${launcherSizeClass} bg-indigo-600 rounded-full flex items-center justify-center text-white shadow-2xl transition-transform hover:scale-110 ${config.useBluePulse ? 'animate-pulse-blue-glow' : 'animate-pulse-launcher-btn'}`}>
                <img src={config.avatarUrl} alt="Avatar" className="w-full h-full object-cover rounded-full" />
            </button>
        );
    }

    return (
        <div className="relative">
            {config.showGreeting && isBubbleVisible && (
                <div className={`absolute bottom-[70px] ${bubblePositionClass} w-64 animate-in fade-in duration-300`}>
                    <div className="bg-white dark:bg-gray-800 p-3 rounded-xl shadow-2xl relative border border-gray-100 dark:border-gray-700">
                        <button onClick={() => setIsBubbleVisible(false)} className="absolute top-1 right-1 p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"><CloseIcon className="w-3 h-3" /></button>
                        <p className="text-sm text-gray-700 dark:text-gray-200">{config.welcomeMessage}</p>
                        {config.showButtons && (
                            <div className="flex flex-wrap gap-2 mt-2 border-t border-gray-100 dark:border-gray-700 pt-2">
                                {config.greetingButtons?.map(btn => <button key={btn.id} onClick={() => onGreetingButtonClick(btn.text)} className="text-xs font-semibold text-indigo-600 bg-indigo-50 dark:bg-indigo-900/50 dark:text-indigo-300 px-2 py-1 rounded-md hover:bg-indigo-100 dark:hover:bg-indigo-900">{btn.text}</button>)}
                            </div>
                        )}
                    </div>
                </div>
            )}
            <button onClick={onOpen} className={`${launcherSizeClass} bg-indigo-600 rounded-full flex items-center justify-center text-white shadow-2xl transition-transform hover:scale-110 ${config.useBluePulse ? 'animate-pulse-blue-glow' : 'animate-pulse-launcher-btn'}`}>
                <img src={config.avatarUrl} alt="Avatar" className="w-full h-full object-cover rounded-full" />
            </button>
        </div>
    )
};

export default GreetingPreview;