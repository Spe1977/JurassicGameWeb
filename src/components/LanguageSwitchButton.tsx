import { Globe } from 'lucide-react';
import { getUiStrings, type Language } from '../game/i18n';

interface Props {
  language: Language;
  onToggle: () => void;
  compact?: boolean;
  tabIndex?: number;
}

export function LanguageSwitchButton({
  language,
  onToggle,
  compact = false,
  tabIndex,
}: Props) {
  const t = getUiStrings(language);

  return (
    <button
      type="button"
      tabIndex={tabIndex}
      data-testid="language-switch-btn"
      onClick={(e) => {
        e.currentTarget.blur();
        onToggle();
      }}
      aria-label={t.switchToOtherLangAria}
      title={t.switchToOtherLangTitle}
      className={`pointer-events-auto inline-flex items-center gap-1 rounded-xl bg-[#121f16]/90 hover:bg-[#1f3626] border-2 border-[#d99b38]/60 text-[#fef3c7] shadow-lg transition-colors cursor-pointer ${
        compact ? 'h-9 sm:h-10 px-1.5 sm:px-2' : 'h-11 px-2.5'
      }`}
    >
      <Globe className={`${compact ? 'w-3.5 h-3.5 hidden sm:block' : 'w-4 h-4'} text-[#f5b82e] shrink-0`} />
      <span
        className={`font-display font-bold tracking-wider rounded-md transition-colors ${
          compact ? 'text-[10px] sm:text-[11px] px-1.5 py-0.5' : 'text-xs px-1.5 py-0.5'
        } ${
          language === 'it'
            ? 'bg-[#d98a1c] text-[#141c12]'
            : 'text-[#a8c4ab]'
        }`}
      >
        IT
      </span>
      <span
        className={`font-display font-bold tracking-wider rounded-md transition-colors ${
          compact ? 'text-[10px] sm:text-[11px] px-1.5 py-0.5' : 'text-xs px-1.5 py-0.5'
        } ${
          language === 'en'
            ? 'bg-[#d98a1c] text-[#141c12]'
            : 'text-[#a8c4ab]'
        }`}
      >
        EN
      </span>
    </button>
  );
}
