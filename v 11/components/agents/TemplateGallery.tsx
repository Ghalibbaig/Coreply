import React from 'react';
import agentTemplates from '../../lib/mock/templates';
import { AgentTemplate } from '../../types';

const TemplateCard: React.FC<{ t: AgentTemplate; onUse: (t: AgentTemplate) => void }> = ({ t, onUse }) => (
  <div className="group bg-white dark:bg-[#0B0C0F] rounded-2xl border border-gray-100 dark:border-white/[0.06] p-4 sm:p-6 shadow-sm">
    <div className="flex items-start gap-3">
      <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-xl">{t.emoji || '🤖'}</div>
      <div className="flex-1">
        <h4 className="font-bold text-sm text-gray-900 dark:text-white">{t.name}</h4>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{t.description}</p>
      </div>
    </div>
    <div className="flex items-center justify-between mt-4">
      <div className="flex items-center gap-2 text-xs text-gray-500">
        {t.industry && <span className="px-2 py-1 rounded-md bg-gray-100 dark:bg-gray-900">{t.industry}</span>}
      </div>
      <button onClick={() => onUse(t)} className="text-sm font-semibold text-primary-600 dark:text-primary-400">Use template</button>
    </div>
  </div>
);

const TemplateGallery: React.FC<{ onUseTemplate: (t: AgentTemplate) => void }> = ({ onUseTemplate }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {agentTemplates.map(t => (
        <TemplateCard key={t.id} t={t as AgentTemplate} onUse={onUseTemplate} />
      ))}
    </div>
  );
};

export default TemplateGallery;
