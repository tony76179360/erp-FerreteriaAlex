import React from 'react';
import { X } from 'lucide-react';

const SlideOver = ({ isOpen, onClose, title, children }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 overflow-hidden">
            {/* Background overlay */}
            <div 
                className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity duration-300 animate-in fade-in" 
                onClick={onClose}
            ></div>

            <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
                {/* Panel */}
                <div className="w-screen max-w-md transform transition ease-out duration-300 translate-x-0 animate-in slide-in-from-right">
                    <div className="h-full flex flex-col bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200/80 dark:border-slate-800">
                        {/* Header */}
                        <div className="px-6 py-5 bg-gradient-to-r from-slate-900 to-blue-950 dark:from-slate-950 dark:to-slate-900 border-b border-slate-800 flex items-center justify-between shadow-sm">
                            <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2.5">
                                <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse"></span>
                                {title}
                            </h2>
                            <button
                                onClick={onClose}
                                className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-xl transition-all active:scale-95"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        
                        {/* Content */}
                        <div className="flex-1 p-6 overflow-y-auto custom-scrollbar">
                            {children}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SlideOver;
