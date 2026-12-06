import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  MicOff,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { FOOD_SAFETY_LIST, type FoodSafetyEntry } from "../../data/mealPlanningData";
import type { AppLanguage } from "../../types/maternal";
import { searchFoodSafety } from "../../utils/mealPlanner";
import { SpeakButton } from "../SpeakButton";

interface FoodSafetyCheckerViewProps {
  language: AppLanguage;
}

const QUICK_SEARCH_CHIPS = [
  { label: "Raw papaya", emoji: "🍈" },
  { label: "Coffee", emoji: "☕" },
  { label: "Eggs", emoji: "🥚" },
  { label: "Paneer", emoji: "🧀" },
  { label: "Sprouts", emoji: "🌱" },
  { label: "Coconut water", emoji: "🥥" },
  { label: "Pineapple", emoji: "🍍" },
  { label: "Milk", emoji: "🥛" },
];

type VerdictFilter = "all" | "safe" | "moderation" | "avoid";

export function FoodSafetyCheckerView({ language }: FoodSafetyCheckerViewProps) {
  const [query, setQuery] = useState("");
  const [verdictFilter, setVerdictFilter] = useState<VerdictFilter>("all");
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const results = useMemo(() => {
    const matched = searchFoodSafety(query, FOOD_SAFETY_LIST);
    if (verdictFilter === "all") return matched;
    return matched.filter((entry) => entry.verdict === verdictFilter);
  }, [query, verdictFilter]);

  const handleVoiceSearch = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (ev: {
          results: ArrayLike<ArrayLike<{ transcript: string }>>;
        }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (ev: {
          results: ArrayLike<ArrayLike<{ transcript: string }>>;
        }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNote(
        language === "hi"
          ? "इस ब्राउज़र में आवाज़ खोज उपलब्ध नहीं है — ऊपर शब्द लिखें या बटन दबाएं।"
          : language === "kn"
            ? "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಹುಡುಕಾಟ ಲಭ್ಯವಿಲ್ಲ — ಮೇಲಿನ ಬಾಕ್ಸ್‌ನಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ."
            : "Voice typing is not supported in this browser — tap a food button below or type above."
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang =
        language === "hi" ? "hi-IN" : language === "kn" ? "kn-IN" : "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || "";
        if (transcript) {
          setQuery(transcript);
          setVoiceNote(null);
        }
      };
      rec.onerror = () => {
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      setListening(true);
      setVoiceNote(null);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const verdictStyle = (verdict: FoodSafetyEntry["verdict"]) => {
    if (verdict === "safe") {
      return {
        cardBg: "bg-[var(--color-status-success-bg)] border-[var(--color-status-success-border)]",
        badgeColor: "text-[var(--color-status-success-text)]",
        titleColor: "text-[var(--color-text-primary)]",
        bodyColor: "text-[var(--color-text-secondary)]",
        Icon: CheckCircle2,
        title:
          language === "hi"
            ? "खाना सुरक्षित है"
            : language === "kn"
              ? "ತಿನ್ನಲು ಸುರಕ್ಷಿತ"
              : "Safe to eat",
      };
    }
    if (verdict === "moderation") {
      return {
        cardBg: "bg-[var(--color-status-warning-bg)] border-[var(--color-status-warning-border)]",
        badgeColor: "text-[var(--color-status-warning-text)]",
        titleColor: "text-[var(--color-text-primary)]",
        bodyColor: "text-[var(--color-text-secondary)]",
        Icon: AlertTriangle,
        title:
          language === "hi"
            ? "कम मात्रा में / अच्छी तरह पकाकर"
            : language === "kn"
              ? "ಸ್ವಲ್ಪ ಪ್ರಮಾಣದಲ್ಲಿ / ಚೆನ್ನಾಗಿ ಬೇಯಿಸಿ"
              : "Eat in moderation / cook well",
      };
    }
    return {
      cardBg: "bg-[var(--color-status-error-bg)] border-[var(--color-status-error-border)]",
      badgeColor: "text-[var(--color-status-error-text)]",
      titleColor: "text-[var(--color-text-primary)]",
      bodyColor: "text-[var(--color-text-secondary)]",
      Icon: ShieldAlert,
      title:
        language === "hi"
          ? "गर्भावस्था में बचें"
          : language === "kn"
            ? "ಗರ್ಭಾವಸ್ಥೆಯಲ್ಲಿ ಬೇಡ"
            : "Avoid during pregnancy",
    };
  };

  const headerTitle =
    language === "hi"
      ? "क्या मैं यह खा सकती हूँ?"
      : language === "kn"
        ? "ನಾನು ಇದನ್ನು ತಿನ್ನಬಹುದೇ?"
        : "Can I eat ___?";

  return (
    <div className="space-y-6 mhc-fade-up">
      {/* Search Header */}
      <section className="mhc-hero p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--color-text-primary)]">
              {headerTitle}
            </h2>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">
              {language === "hi"
                ? "किसी भी खाने का नाम लिखें या बोलें — बिना इंटरनेट के भी तुरंत जवाब मिलेगा।"
                : language === "kn"
                  ? "ಯಾವುದೇ ಆಹಾರದ ಹೆಸರನ್ನು ಹುಡುಕಿ — ಇಂಟರ್ನೆಟ್ ಇಲ್ಲದೆಯೂ ಉತ್ತರ ಸಿಗುತ್ತದೆ."
                  : "Search or speak any food name for an instant offline pregnancy safety guide."}
            </p>
          </div>
          <SpeakButton
            text={`${headerTitle} Type or tap any common food below to check if it is safe, moderation, or avoid.`}
            language={language}
          />
        </div>

        {/* Search Input + Mic */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-[var(--color-text-tertiary)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                language === "hi"
                  ? "जैसे: कच्चा पपीता, कॉफी, अंडा, पनीर..."
                  : language === "kn"
                    ? "ಉದಾ: ಕಚ್ಚಾ ಪಪ್ಪಾಯಿ, ಕಾಫಿ, ಮೊಟ್ಟೆ..."
                    : "Type a food, e.g. raw papaya, coffee, eggs, paneer..."
              }
              aria-label="Search food safety"
              className="mhc-input w-full min-h-[52px] pl-12 pr-11 py-3 rounded-[var(--radius-md)] text-base font-medium"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleVoiceSearch}
            className={`min-h-[52px] px-5 py-3 rounded-[var(--radius-md)] font-semibold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
              listening
                ? "mhc-btn-lime font-bold"
                : "mhc-btn-primary"
            }`}
          >
            {listening ? (
              <>
                <MicOff className="w-5 h-5 shrink-0" />
                <span>
                  {language === "hi"
                    ? "सुन रहे हैं..."
                    : language === "kn"
                      ? "ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದೆ..."
                      : "Listening..."}
                </span>
              </>
            ) : (
              <>
                <Mic className="w-5 h-5 shrink-0" />
                <span>
                  {language === "hi"
                    ? "बोलकर खोजें"
                    : language === "kn"
                      ? "ಧ್ವನಿ ಹುಡುಕಾಟ"
                      : "Voice Search"}
                </span>
              </>
            )}
          </button>
        </div>

        {voiceNote && (
          <p className="text-xs font-medium text-[var(--color-text-brand)]">{voiceNote}</p>
        )}

        {/* Quick Tap Food Chips */}
        <div className="flex flex-wrap gap-2">
          {QUICK_SEARCH_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => setQuery(chip.label)}
              className="min-h-[44px] px-3.5 py-2 rounded-full bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-brand-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-berry-200)] text-sm font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-[var(--shadow-xs)]"
            >
              <span aria-hidden="true">{chip.emoji}</span>
              <span>{chip.label}</span>
            </button>
          ))}
        </div>

        {/* Verdict Filter Tabs */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--color-berry-200)]">
          {(
            [
              { id: "all", label: language === "hi" ? "सभी (28)" : language === "kn" ? "ಎಲ್ಲಾ (28)" : "All Foods (28)" },
              { id: "safe", label: language === "hi" ? "✓ सुरक्षित" : language === "kn" ? "✓ ಸುರಕ್ಷಿತ" : "✓ Safe" },
              { id: "moderation", label: language === "hi" ? "• सीमित मात्रा" : language === "kn" ? "• ಮಿತವಾಗಿ" : "• Moderation" },
              { id: "avoid", label: language === "hi" ? "! बचें" : language === "kn" ? "! ಬೇಡ" : "! Avoid" },
            ] as Array<{ id: VerdictFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setVerdictFilter(tab.id)}
              className={`min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] text-sm font-semibold border transition-colors cursor-pointer ${
                verdictFilter === tab.id
                  ? "bg-[var(--color-berry-600)] text-white border-[var(--color-berry-600)]"
                  : "bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)] hover:border-[var(--color-berry-200)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Results List */}
      {results.length === 0 ? (
        <section className="mhc-card p-8 text-center space-y-3">
          <div className="text-4xl" aria-hidden="true">
            🔍
          </div>
          <h3 className="text-lg font-bold text-[var(--color-text-primary)]">
            {language === "hi"
              ? `"${query}" की जानकारी सूची में नहीं मिली`
              : language === "kn"
                ? `"${query}" ಪಟ್ಟಿಯಲ್ಲಿ ಸಿಗಲಿಲ್ಲ`
                : `No exact match found for "${query}"`}
          </h3>
          <p className="text-sm text-[var(--color-text-secondary)] max-w-md mx-auto">
            {language === "hi"
              ? "अगर पक्का न हो तो अपनी आशा दीदी या डॉक्टर से पूछें, और घर पर ताज़ा पका खाना ही चुनें।"
              : language === "kn"
                ? "ಅನುಮಾನವಿದ್ದರೆ ಆಶಾ ಕಾರ್ಯಕರ್ತೆ ಅಥವಾ ವೈದ್ಯರನ್ನು ಕೇಳಿ ಮತ್ತು ತಾಜಾ ಮನೆಯ ಅಡುಗೆಯನ್ನೇ ತಿನ್ನಿ."
                : "When unsure, wash well, cook thoroughly, or ask Meena Didi (your ASHA worker)."}
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {results.map((entry) => {
            const style = verdictStyle(entry.verdict);
            const Icon = style.Icon;
            return (
              <article
                key={entry.id}
                className={`p-5 rounded-[var(--radius-lg)] border flex flex-col justify-between gap-3 transition-all shadow-[var(--shadow-xs)] ${style.cardBg}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="text-4xl leading-none shrink-0" aria-hidden="true">
                      {entry.emoji}
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-bold uppercase tracking-wide inline-flex items-center gap-1.5 ${style.badgeColor}`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{style.title}</span>
                      </div>
                      <h3 className={`text-lg font-bold mt-0.5 ${style.titleColor}`}>
                        {entry.name}
                      </h3>
                      <p className={`text-sm mt-1 leading-relaxed ${style.bodyColor}`}>
                        {entry.reason}
                      </p>
                    </div>
                  </div>
                  <SpeakButton
                    text={`${entry.name}. ${style.title}. ${entry.reason}`}
                    language={language}
                    compact
                  />
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
