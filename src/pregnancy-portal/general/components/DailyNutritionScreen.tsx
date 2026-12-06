import { CheckCircle2, Cloud, CloudOff } from "lucide-react";
import type {
  AppLanguage,
  MoodCheckIn,
  NutritionLog,
  PortalTab,
  PregnantWoman,
} from "../types/maternal";
import { DatePickerBanner } from "./MonthCalendarCard";
import { NutritionLogSection } from "./NutritionLogSection";
import { SpeakButton } from "./SpeakButton";

interface DailyNutritionScreenProps {
  woman: PregnantWoman;
  log: NutritionLog;
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  nutritionLogs: NutritionLog[];
  moodLogs: MoodCheckIn[];
  language: AppLanguage;
  isOnline: boolean;
  onChange: (updated: NutritionLog) => void;
  onNavigate: (tab: PortalTab) => void;
}

export function DailyNutritionScreen({
  woman,
  log,
  selectedDate,
  onSelectDate,
  nutritionLogs,
  moodLogs,
  language,
  isOnline,
  onChange,
  onNavigate,
}: DailyNutritionScreenProps) {
  const questionHeader =
    language === "hi"
      ? "आज आपने क्या खाया और पिया?"
      : language === "kn"
        ? "ಇಂದು ನೀವು ಏನು ತಿಂದಿರಿ ಮತ್ತು ಕುಡಿದಿರಿ?"
        : "What did you eat & drink today?";

  const subCopy =
    language === "hi"
      ? "हर भोजन या पानी के गिलास पर टैप करें। यह बिना इंटरनेट के भी सुरक्षित रहता है।"
      : language === "kn"
        ? "ನೀವು ಸೇವಿಸಿದ ಆಹಾರ ಮತ್ತು ನೀರಿನ ಮೇಲೆ ಟ್ಯಾಪ್ ಮಾಡಿ. ಇಂಟರ್ನೆಟ್ ಇಲ್ಲದಿದ್ದರೂ ಇದು ಉಳಿಯುತ್ತದೆ."
        : "Tap the icons for what you ate and drank. Pick any calendar date below to update that day.";

  const savedLabel = isOnline
    ? language === "hi"
      ? "सहेजा गया · सिंक हो गया"
      : language === "kn"
        ? "ಉಳಿಸಲಾಗಿದೆ · ಸಿಂಕ್ ಆಗಿದೆ"
        : "Saved · Synced"
    : language === "hi"
      ? "फ़ोन में सहेजा गया · ऑनलाइन होने पर सिंक होगा"
      : language === "kn"
        ? "ಸ್ಥಳೀಯವಾಗಿ ಉಳಿಸಲಾಗಿದೆ · ಆನ್‌ಲೈನ್ ಆದಾಗ ಸಿಂಕ್ ಆಗುತ್ತದೆ"
        : "Saved locally · Will sync when online";

  return (
    <div className="space-y-6 pb-8 mhc-fade-up">
      {/* Mode Switcher between Log, Summary, Stage Needs & Meal Plan */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] w-full sm:w-fit">
        <button
          type="button"
          onClick={() => onNavigate("nutrition")}
          className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-berry-600)] text-white border border-[var(--color-berry-200)] shadow-sm text-sm font-bold whitespace-nowrap cursor-pointer"
        >
          {language === "hi"
            ? "आज का खाना लिखें"
            : language === "kn"
              ? "ಇಂದಿನ ಆಹಾರ ಸೇರಿಸಿ"
              : "Log Today's Food"}
        </button>
        <button
          type="button"
          onClick={() => onNavigate("food_summary")}
          className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-brand-hover)] hover:bg-[var(--color-bg-surface-sunken)] whitespace-nowrap cursor-pointer transition-colors"
        >
          {language === "hi"
            ? "आज का सारांश"
            : language === "kn"
              ? "ಇಂದಿನ ಸಾರಾಂಶ"
              : "Today's Summary"}
        </button>
        <button
          type="button"
          onClick={() => onNavigate("stage_nutrition")}
          className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-brand-hover)] hover:bg-[var(--color-bg-surface-sunken)] whitespace-nowrap cursor-pointer transition-colors"
        >
          {language === "hi"
            ? "मेरे चरण की ज़रूरतें"
            : language === "kn"
              ? "ನನ್ನ ಹಂತದ ಅಗತ್ಯಗಳು"
              : "Needs for My Stage"}
        </button>
        <button
          type="button"
          onClick={() => onNavigate("meal_planning")}
          className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-brand-hover)] hover:bg-[var(--color-bg-surface-sunken)] whitespace-nowrap cursor-pointer transition-colors"
        >
          {language === "hi"
            ? "भोजन और डाइट प्लान"
            : language === "kn"
              ? "ಆಹಾರ ಮತ್ತು ಡಯಟ್"
              : "Meal & Diet Plan"}
        </button>
      </div>

      <section className="mhc-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-[var(--color-text-brand)]">
              {questionHeader}
            </h1>
            <p className="text-sm sm:text-base text-[var(--color-text-secondary)] mt-1">
              {subCopy}
            </p>
            <div className="mt-2 flex items-center gap-2 text-xs font-semibold text-[var(--color-text-brand)]">
              {isOnline ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--color-text-brand)]" />
              ) : (
                <CloudOff className="w-4 h-4 shrink-0 text-[var(--color-text-secondary)]" />
              )}
              <span className={isOnline ? "text-[var(--color-text-brand)]" : "text-[var(--color-text-secondary)]"}>
                {savedLabel}
              </span>
              <span aria-hidden="true">·</span>
              <Cloud className="w-3.5 h-3.5 shrink-0 text-[var(--color-text-tertiary)]" />
              <span className="text-[var(--color-text-tertiary)]">{log.date}</span>
            </div>
          </div>

          <SpeakButton
            text={`${questionHeader} ${subCopy}`}
            language={language}
          />
        </div>

        <DatePickerBanner
          woman={woman}
          selectedDate={selectedDate}
          onSelectDate={onSelectDate}
          nutritionLogs={nutritionLogs}
          moodLogs={moodLogs}
          language={language}
          disableFuture
          labelPrefix={language === "hi" ? "तारीख" : language === "kn" ? "ದಿನಾಂಕ" : "Logging Date"}
          title={language === "hi" ? "भोजन कैलेंडर" : language === "kn" ? "ಆಹಾರ ಕ್ಯಾಲೆಂಡರ್" : "Food Log Calendar"}
        />

        <NutritionLogSection
          log={log}
          language={language}
          onChange={onChange}
          hideHeader
        />
      </section>
    </div>
  );
}
