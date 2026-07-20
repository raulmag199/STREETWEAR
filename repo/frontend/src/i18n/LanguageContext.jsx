import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { translations } from "./translations";

const LangContext = createContext({
  lang: "en",
  setLang: () => {},
  t: (key) => key,
});

const STORAGE_KEY = "voidlab_lang";

function resolve(dict, key) {
  return key.split(".").reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), dict);
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    if (typeof window === "undefined") return "en";
    return localStorage.getItem(STORAGE_KEY) || (navigator.language?.startsWith("es") ? "es" : "en");
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.setAttribute("lang", lang);
  }, [lang]);

  const setLang = useCallback((l) => setLangState(l), []);

  const t = useCallback(
    (key, vars) => {
      const dict = translations[lang] || translations.en;
      const val = resolve(dict, key) ?? resolve(translations.en, key) ?? key;
      if (typeof val === "string" && vars) {
        return Object.entries(vars).reduce(
          (acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`, "g"), v),
          val,
        );
      }
      return val;
    },
    [lang],
  );

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  );
}

export const useT = () => useContext(LangContext);
