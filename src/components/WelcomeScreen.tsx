import React from 'react';
import { BarChart3, Code2, Compass, Mail } from 'lucide-react';
import { PROMPT_SUGGESTIONS } from '../constants/models';
import { BackgroundMode, PromptSuggestion } from '../types/chat';
import { AILogo } from './AILogo';

interface WelcomeScreenProps {
  onSelectPrompt: (prompt: string) => void;
  backgroundMode: BackgroundMode;
}

const iconMap: Record<PromptSuggestion['icon'], React.ReactNode> = {
  code: <Code2 className="h-4 w-4 text-sky-300/85" />,
  mail: <Mail className="h-4 w-4 text-amber-300/85" />,
  compass: <Compass className="h-4 w-4 text-emerald-300/85" />,
  chart: <BarChart3 className="h-4 w-4 text-rose-300/85" />,
};

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onSelectPrompt,
  backgroundMode,
}) => {
  const isAmbient = backgroundMode === 'ambient';

  return (
    <div className="mx-auto flex w-full max-w-[768px] flex-1 flex-col items-center justify-center px-4 pb-8 pt-6 sm:px-6">
      <div className="animate-fade-up flex flex-col items-center text-center">
        <AILogo
          size={58}
          className="drop-shadow-[0_8px_24px_rgba(124,124,244,0.28)]"
        />
        <h1 className="mt-5 bg-gradient-to-r from-[#C85CF2] via-[#7C7CF4] to-[#14C9F3] bg-clip-text text-[27px] font-semibold tracking-[-0.02em] text-transparent sm:text-[31px]">
          Nexora AI
        </h1>
        <p className={`mt-2 text-[15.5px] ${isAmbient ? 'text-[#c4c4c4]' : 'text-[#a3a3a3]'}`}>
          How can I help you today?
        </p>
      </div>

      <div
        className="animate-fade-up mt-9 grid w-full max-w-[680px] grid-cols-1 gap-3 sm:grid-cols-2"
        style={{ animationDelay: '60ms' }}
      >
        {PROMPT_SUGGESTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectPrompt(item.prompt)}
            className={`group flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all duration-150 ${
              isAmbient
                ? 'border-white/[0.09] bg-white/[0.035] hover:border-white/[0.18] hover:bg-white/[0.07]'
                : 'border-white/[0.09] bg-transparent hover:border-white/[0.16] hover:bg-[#2a2a2a]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.05] transition-colors group-hover:bg-white/[0.09]">
                {iconMap[item.icon]}
              </span>
              <span className="text-[14px] font-medium text-[#ECECEC]">
                {item.title}
              </span>
            </div>
            <p className="line-clamp-2 pl-0.5 text-[13px] leading-snug text-[#9a9a9a] transition-colors group-hover:text-[#b8b8b8]">
              {item.subtitle}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
};
