
import React from 'react';

export const SmartProductCard: React.FC<{ data: any }> = ({ data }) => {
    return (
        <div className="group bg-white dark:bg-gray-800 p-4 rounded-[24px] shadow-2xl transition-all duration-300 hover:-translate-y-2 hover:shadow-[0_20px_40px_-15px_rgba(255,255,255,0.1)] w-full max-w-[260px] animate-slide-up my-2 text-gray-900 dark:text-white border border-gray-100 dark:border-gray-700">
            <div className="h-36 w-full bg-gray-50 dark:bg-gray-700 rounded-2xl mb-3 overflow-hidden relative">
                <img 
                    src={data.image || "https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=500&q=80"} 
                    className="w-full h-full object-cover mix-blend-multiply dark:mix-blend-normal group-hover:scale-105 transition-transform duration-500" 
                    alt={data.title} 
                />
                {data.price && (
                    <div className="absolute top-2 right-2 bg-black/70 backdrop-blur-md text-white text-[10px] font-bold px-2.5 py-1 rounded-full border border-white/10">
                        {data.price}
                    </div>
                )}
            </div>
            <h3 className="text-gray-900 dark:text-white font-bold text-sm mb-3 truncate px-1">{data.title || "Product Name"}</h3>
            <div className="flex flex-col gap-2">
                <button className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-500 text-white text-xs font-bold shadow-lg shadow-indigo-500/30 transition-transform active:scale-95 flex justify-center items-center gap-2 hover:opacity-90">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
                    Add to cart
                </button>
                <button className="w-full py-2.5 rounded-xl bg-indigo-50 dark:bg-white/5 text-indigo-700 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-100 dark:hover:bg-white/10 transition-colors">
                    View details
                </button>
            </div>
        </div>
    );
};
