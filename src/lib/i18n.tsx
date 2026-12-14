import React, { createContext, useContext, useEffect, useState } from 'react';

export type LangMode = 'bn' | 'en';

interface LangContextValue {
  lang: LangMode;
  setLang: (mode: LangMode) => void;
  t: (bn: string, en: string) => string;
}

const LangContext = createContext<LangContextValue>({
  lang: 'bn',
  setLang: () => {},
  t: (bn) => bn,
});

function getInitialLang(): LangMode {
  try {
    const saved = localStorage.getItem('hu_lang');
    if (saved === 'bn' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  return 'bn';
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<LangMode>(getInitialLang);

  useEffect(() => {
    try {
      localStorage.setItem('hu_lang', lang);
    } catch {
      // ignore storage errors
    }
    document.documentElement.lang = lang;
  }, [lang]);

  const t = (bn: string, en: string): string => (lang === 'en' ? en : bn);

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  );
};

export function useLang() {
  return useContext(LangContext);
}

export const BiText: React.FC<{
  bn: string;
  en: string;
  className?: string;
  enClassName?: string;
  inline?: boolean;
}> = ({ bn, en, className = '' }) => {
  const { lang } = useLang();
  return <span className={className}>{lang === 'en' ? en : bn}</span>;
};

export const LanguageSwitcher: React.FC = () => {
  const { lang, setLang } = useLang();

  const options: Array<{ id: LangMode; label: string }> = [
    { id: 'bn', label: 'বাংলা' },
    { id: 'en', label: 'EN' },
  ];

  return (
    <div
      role="group"
      aria-label="Language Switcher"
      className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
    >
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => setLang(opt.id)}
          className={`min-h-[30px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap shrink-0 ${
            lang === opt.id
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
};
