import { createContext, useContext, useState } from "react";

const TRANSLATIONS = {
  en: {
    browse: "Browse",
    dashboard: "Dashboard",
    pyqAnalyzer: "PYQ Intelligence",
    sections: "Sections",
    upload: "Upload",
    bookmarks: "Bookmarks",
    admin: "Admin",
    heroBadge: "Maharashtra Academic Resource Network",
    heroTitle: "Academic Resources",
    heroAccent: "Made Simple.",
    heroSubtitle:
      "Access verified notes, previous year papers, question banks, assignments, and lab manuals across Maharashtra universities.",
    searchPlaceholder: "Search subjects, codes (e.g. CS401), universities, or titles...",
    searchBtn: "Search",
    quickAccess: "Quick Access",
    filters: "Filters",
    clearAll: "Clear all",
    noResults: "No resources found",
    loading: "Loading...",
    logout: "Log out",
    login: "Log in",
    signup: "Sign up",
  },
  mr: {
    browse: "शोध",
    dashboard: "डॅशबोर्ड",
    pyqAnalyzer: "PYQ विश्लेषण",
    sections: "विभाग",
    upload: "अपलोड",
    bookmarks: "बुकमार्क",
    admin: "प्रशासन",
    heroBadge: "महाराष्ट्र शैक्षणिक संसाधन मंच",
    heroTitle: "शैक्षणिक संसाधने",
    heroAccent: "आता सोप्या स्वरूपात.",
    heroSubtitle:
      "महाराष्ट्रातील विद्यापीठे व महाविद्यालयांमधील नोट्स, मागील वर्षांच्या प्रश्नपत्रिका, प्रश्नसंच, असाइनमेंट्स आणि लॅब मॅन्युअल्स मिळवा.",
    searchPlaceholder: "विषय, कोड (उदा. CS401), विद्यापीठ किंवा शीर्षक शोधा...",
    searchBtn: "शोधा",
    quickAccess: "त्वरित प्रवेश",
    filters: "फिल्टर",
    clearAll: "सर्व साफ करा",
    noResults: "कोणतीही संसाधने आढळली नाहीत",
    loading: "लोड होत आहे...",
    logout: "बाहेर पडा",
    login: "लॉगिन",
    signup: "नोंदणी करा",
  },
};

const I18nContext = createContext({
  lang: "en",
  setLang: () => {},
  t: (k) => TRANSLATIONS.en[k] || k,
});

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      return localStorage.getItem("edushare_lang") === "mr" ? "mr" : "en";
    } catch {
      return "en";
    }
  });

  const setLang = (next) => {
    const valid = next === "mr" ? "mr" : "en";
    setLangState(valid);
    try {
      localStorage.setItem("edushare_lang", valid);
    } catch {}
  };

  const t = (key) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key;

  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export const useI18n = () => useContext(I18nContext);
