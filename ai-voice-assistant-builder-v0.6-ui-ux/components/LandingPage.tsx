
import React from 'react';
import { User } from '../types';

interface LandingPageProps {
    onNavigateToAuth: () => void;
    onLoginAs: (user: User) => void;
}

const LandingPage: React.FC<LandingPageProps> = ({ onNavigateToAuth }) => {
    return (
        <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-[#020617] text-center animate-in fade-in duration-500 relative overflow-hidden">
            {/* Background Effects */}
            <div className="absolute top-0 left-0 w-full h-full bg-grid-white/[0.03] pointer-events-none"></div>
            <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] bg-indigo-500/20 blur-[120px] rounded-full pointer-events-none animate-pulse-slow"></div>
            <div className="absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] bg-blue-600/10 blur-[100px] rounded-full pointer-events-none"></div>

            <div className="relative z-10 flex flex-col items-center">
                <div className="mb-8 relative group cursor-pointer" onClick={onNavigateToAuth}>
                    <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-3xl flex items-center justify-center shadow-2xl transform rotate-[-12deg] ring-1 ring-white/20 transition-transform group-hover:rotate-0">
                        <span className="font-extrabold text-5xl text-white">C</span>
                    </div>
                    <div className="absolute -top-3 -right-6 bg-gradient-to-r from-pink-500 to-rose-500 text-white text-[10px] font-bold px-3 py-1 rounded-full shadow-lg border border-white/10 uppercase tracking-wide animate-bounce">
                        v2.0 Update
                    </div>
                </div>
                
                <h1 className="text-5xl md:text-7xl font-extrabold text-white mb-6 tracking-tight leading-tight">
                    Coreply <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400">AI Studio</span>
                </h1>
                
                <p className="text-lg md:text-xl text-gray-400 max-w-2xl mx-auto mb-10 leading-relaxed">
                    The next generation of conversational AI. Build voice and chat assistants that feel human, now with <span className="text-white font-medium">real-time audio visualization</span> and advanced analytics.
                </p>
                
                <div className="flex flex-col sm:flex-row items-center gap-4 w-full max-w-md mx-auto">
                    <button 
                        onClick={onNavigateToAuth}
                        className="w-full bg-white text-gray-900 font-bold px-8 py-4 rounded-xl hover:bg-gray-100 transition-all transform hover:scale-[1.02] shadow-xl flex items-center justify-center gap-2"
                    >
                        Get Started Free <span aria-hidden="true">&rarr;</span>
                    </button>
                    <button 
                        onClick={onNavigateToAuth}
                        className="w-full bg-white/10 text-white font-semibold px-8 py-4 rounded-xl hover:bg-white/15 transition-all backdrop-blur-sm border border-white/10"
                    >
                        Sign In
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LandingPage;
