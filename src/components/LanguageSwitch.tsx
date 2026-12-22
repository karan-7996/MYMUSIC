import { useLanguage } from '../context/LanguageContext';
import { LANG_OPTIONS } from '../i18n/translations';

interface LanguageSwitchProps {
  compact?: boolean;
}

export function LanguageSwitch({ compact = false }: LanguageSwitchProps) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      role="group"
      aria-label="Language"
      className="inline-flex items-center border border-[#17181c]/28 rounded-[3px] overflow-hidden bg-[#f4f2ed]/85 backdrop-blur-sm pointer-events-auto"
    >
      {LANG_OPTIONS.map((opt, idx) => {
        const active = lang === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            aria-pressed={active}
            title={opt.name}
            onClick={() => setLang(opt.code)}
            className={`font-mono ${
              compact ? 'text-[8.5px] px-[6px] py-[3px]' : 'text-[9px] px-[7px] py-[3.5px]'
            } leading-none cursor-pointer transition-colors whitespace-nowrap ${
              idx > 0 ? 'border-l border-[#17181c]/18' : ''
            } ${
              active
                ? 'bg-[#17181c] text-white'
                : 'bg-transparent text-[#17181c]/75 hover:text-[#17181c] hover:bg-[#17181c]/8'
            }`}
          >
            {opt.short}
          </button>
        );
      })}
    </div>
  );
}
