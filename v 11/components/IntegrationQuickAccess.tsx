import React, { useState } from 'react';

/**
 * 🚀 MODERN QUICK ACCESS MENU - 2026 Style
 * Jump directly to integrations with keyboard shortcuts or button clicks
 */
export const IntegrationQuickAccess: React.FC = () => {
    const [isOpen, setIsOpen] = useState(false);

    const shortcuts = [
        {
            key: 'Ctrl+Shift+W',
            label: '💬 WhatsApp Setup',
            url: '?tab=settings&view=channels',
            description: 'Configure WhatsApp Business API'
        },
        {
            key: 'Ctrl+Shift+F',
            label: '👍 Facebook Setup',
            url: '?tab=settings&view=channels',
            description: 'Connect Facebook Messenger'
        },
        {
            key: 'Ctrl+Shift+I',
            label: '📷 Instagram Setup',
            url: '?tab=settings&view=channels',
            description: 'Setup Instagram Direct Messages'
        },
        {
            key: 'Ctrl+Shift+L',
            label: '🧠 LLM Models',
            url: '?tab=settings&view=llm',
            description: 'Configure AI Models'
        },
        {
            key: 'Ctrl+Shift+V',
            label: '☎️ Voice Settings',
            url: '?tab=settings&view=voice',
            description: 'Setup Voice Calls'
        }
    ];

    React.useEffect(() => {
        const handleKeyPress = (e: KeyboardEvent) => {
            // WhatsApp: Ctrl+Shift+W
            if (e.ctrlKey && e.shiftKey && e.key === 'W') {
                e.preventDefault();
                window.location.search = '?tab=settings&view=channels';
            }
            // Facebook: Ctrl+Shift+F
            if (e.ctrlKey && e.shiftKey && e.key === 'F') {
                e.preventDefault();
                window.location.search = '?tab=settings&view=channels';
            }
            // Instagram: Ctrl+Shift+I
            if (e.ctrlKey && e.shiftKey && e.key === 'I') {
                e.preventDefault();
                window.location.search = '?tab=settings&view=channels';
            }
            // LLM: Ctrl+Shift+L
            if (e.ctrlKey && e.shiftKey && e.key === 'L') {
                e.preventDefault();
                window.location.search = '?tab=settings&view=llm';
            }
            // Voice: Ctrl+Shift+V
            if (e.ctrlKey && e.shiftKey && e.key === 'V') {
                e.preventDefault();
                window.location.search = '?tab=settings&view=voice';
            }
            // Help Menu: Ctrl+Shift+/
            if (e.ctrlKey && e.shiftKey && e.key === '?') {
                e.preventDefault();
                setIsOpen(!isOpen);
            }
        };

        window.addEventListener('keydown', handleKeyPress);
        return () => window.removeEventListener('keydown', handleKeyPress);
    }, [isOpen]);

    return (
        <>
            {/* Help Button */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="fixed bottom-4 right-4 z-40 w-12 h-12 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-lg flex items-center justify-center font-bold text-lg transition-all hover:scale-110 active:scale-95"
                title="Keyboard Shortcuts (Ctrl+Shift+?)"
            >
                ?
            </button>

            {/* Quick Access Menu */}
            {isOpen && (
                <div className="fixed bottom-20 right-4 z-50 bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden animate-in fade-in zoom-in-95 duration-200 w-80 max-h-96 overflow-y-auto custom-scrollbar">
                    <div className="sticky top-0 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white p-4 border-b border-indigo-500">
                        <h3 className="font-bold text-lg">🎹 Keyboard Shortcuts</h3>
                        <p className="text-xs text-indigo-100">2026 Edition - Jump Instantly</p>
                    </div>

                    <div className="divide-y divide-gray-200 dark:divide-gray-700">
                        {shortcuts.map((shortcut, idx) => (
                            <a
                                key={idx}
                                href={shortcut.url}
                                onClick={(e) => {
                                    e.preventDefault();
                                    window.location.search = shortcut.url;
                                }}
                                className="block p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors group cursor-pointer"
                            >
                                <div className="flex items-start justify-between">
                                    <div className="flex-1">
                                        <div className="font-semibold text-gray-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                            {shortcut.label}
                                        </div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                            {shortcut.description}
                                        </p>
                                    </div>
                                    <kbd className="ml-2 px-2 py-1 text-xs font-mono bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded border border-gray-300 dark:border-gray-600 whitespace-nowrap">
                                        {shortcut.key}
                                    </kbd>
                                </div>
                            </a>
                        ))}
                    </div>

                    <div className="bg-gray-50 dark:bg-gray-800 p-4 border-t border-gray-200 dark:border-gray-700">
                        <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
                            Press <kbd className="px-1.5 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-[10px]">Ctrl+Shift+?</kbd> to toggle this menu
                        </p>
                    </div>
                </div>
            )}

            {/* Overlay */}
            {isOpen && (
                <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsOpen(false)}
                />
            )}
        </>
    );
};

export default IntegrationQuickAccess;
