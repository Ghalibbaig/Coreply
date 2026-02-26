import React from 'react';
import { CloseIcon } from '../../icons/CloseIcon';

interface MobileDrawerHeaderProps {
    title: string;
    onClose: () => void;
}

const MobileDrawerHeader: React.FC<MobileDrawerHeaderProps> = ({ title, onClose }) => {
    return (
        <div className="lg:hidden px-4 py-3 border-b border-gray-100 dark:border-white/5 flex items-center justify-between">
            <h2 className="text-xs font-bold text-gray-700 dark:text-gray-200">{title}</h2>
            <button onClick={onClose} className="p-2 rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5 min-w-[44px] min-h-[44px] flex items-center justify-center">
                <CloseIcon className="w-4 h-4" />
            </button>
        </div>
    );
};

export default MobileDrawerHeader;
