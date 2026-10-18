import React from 'react';
import { X } from 'lucide-react';

interface MobileDrawerHeaderProps {
    title: string;
    onClose: () => void;
}

const MobileDrawerHeader: React.FC<MobileDrawerHeaderProps> = ({ title, onClose }) => {
    return (
        <div className="lg:hidden px-4 py-3 border-b border-gray-100 dark:border-white/5 flex items-center justify-between">
            <h2 className="text-xs font-bold text-gray-700 dark:text-gray-200">{title}</h2>
            <button type="button" onClick={onClose} aria-label={`Close ${title.toLowerCase()}`} className="p-2 rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5 min-w-[44px] min-h-[44px] flex items-center justify-center">
                <X className="w-4 h-4" aria-hidden="true" />
            </button>
        </div>
    );
};

export default MobileDrawerHeader;
