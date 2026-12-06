import {
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  Copy,
  Download,
  Droplets,
  FileCheck2,
  Share2,
} from "lucide-react";
import { useMemo, useState } from "react";
import type {
  AppLanguage,
  AshaWorker,
  MoodCheckIn,
  NutritionLog,
  PortalTab,
  PregnantWoman,
} from "../types/maternal";
import {
  buildDailySummaryShareMessage,
  buildTrendSeries,
  buildWhatsAppShareUrl,
  computePeriodBreakdown,
  computeTodayDayScorePct,
  generateNutritionPdfReport,
  generateTodaySummaryLine,
  generateTrendTakeaway,
  getScoreTier,
  hasAnyLoggedData,
  type ReportRangeDays,
} from "../utils/nutritionReport";
import { getStageTargets } from "../utils/stageNutrition";
import {
  DatePickerBanner,
  MonthCalendarCard,
  formatReadableDate,
  formatShortCalendarDate,
} from "./MonthCalendarCard";
import { SpeakButton } from "./SpeakButton";

interface FoodSummaryScreenProps {
  woman: PregnantWoman;
  asha: AshaWorker;
  todayLog: NutritionLog;
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  moodLogs: MoodCheckIn[];
  nutritionLogs: NutritionLog[];
  language: AppLanguage;
  onNavigate: (tab: PortalTab) => void;
}

export function FoodSummaryScreen({
  woman,
  asha,
  todayLog,
  selectedDate,
  onSelectDate,
  moodLogs,
  nutritionLogs,
  language,
  onNavigate,
}: FoodSummaryScreenProps) {
  const [rangeDays, setRangeDays] = useState<ReportRangeDays>(7);
  const [viewMode, setViewMode] = useState<"7d" | "30d" | "calendar">("7d");
  const [downloading, setDownloading] = useState(false);
  const [downloadedFile, setDownloadedFile] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [shareStatus, setShareStatus] = useState<"idle" | "opened" | "copied">("idle");

  const todayDate = new Date();
  const todayIso = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, "0")}-${String(todayDate.getDate()).padStart(2, "0")}`;
  const isViewingToday = selectedDate === todayIso;
  const targets = getStageTargets(woman.pregnancyWeek, woman.stage);
  const todayHasData = hasAnyLoggedData(todayLog);
  const dayScorePct = computeTodayDayScorePct(todayLog, targets);
  const scoreTier = getScoreTier(dayScorePct);
  const todaySummaryLine = generateTodaySummaryLine(todayLog, targets, language);

  const shareMessage = useMemo(
    () =>
      buildDailySummaryShareMessage({
        woman,
        asha,
        todayLog,
        dayScorePct,
        summaryLine: todaySummaryLine,
        targets,
        language,
      }),
    [woman, asha, todayLog, dayScorePct, todaySummaryLine, targets, language]
  );

  const whatsappShareUrl = useMemo(
    () => buildWhatsAppShareUrl(asha.phone, shareMessage),
    [asha.phone, shareMessage]
  );

  const handleCopyShareMessage = async () => {
    try {
      await navigator.clipboard?.writeText(shareMessage);
      setShareStatus("copied");
    } catch {
      setShareStatus("opened");
    }
  };

  const trendSeries = useMemo(
    () =>
      buildTrendSeries(
        nutritionLogs,
        rangeDays,
        todayDate,
        woman.pregnancyWeek,
        woman.stage,
        language
      ),
    [nutritionLogs, rangeDays, woman.pregnancyWeek, woman.stage, language]
  );

  const periodBreakdown = useMemo(
    () => computePeriodBreakdown(trendSeries, rangeDays),
    [trendSeries, rangeDays]
  );

  const trendTakeaway = useMemo(
    () => generateTrendTakeaway(trendSeries, periodBreakdown, language),
    [trendSeries, periodBreakdown, language]
  );

  const handleDownloadPdf = async () => {
    setDownloading(true);
    setDownloadError(null);
    setDownloadedFile(null);
    try {
      const filename = await generateNutritionPdfReport({
        woman,
        nutritionLogs,
        todayDate: new Date(),
        daysCount: rangeDays,
      });
      setDownloadedFile(filename);
    } catch {
      setDownloadError(
        language === "hi"
          ? "रिपोर्ट बनाने में समस्या आई। कृपया फिर से कोशिश करें।"
          : language === "kn"
            ? "ವರದಿ ತಯಾರಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."
            : "Could not create PDF report. Please try again."
      );
    } finally {
      setDownloading(false);
    }
  };

  const foodCategoryItems = [
    {
      key: "fruits",
      emoji: "🍊",
      label: { en: "Fruits", hi: "फल", kn: "ಹಣ್ಣುಗಳು" }[language],
      count: todayLog.fruits,
      isAmber: false,
    },
    {
      key: "greens",
      emoji: "🥬",
      label: { en: "Greens / Vegetables", hi: "हरी सब्ज़ी", kn: "ಸೊಪ್ಪು / ತರಕಾರಿ" }[language],
      count: todayLog.greens,
      isAmber: false,
    },
    {
      key: "protein",
      emoji: "🥚",
      label: { en: "Dal / Eggs / Protein", hi: "दाल / अंडा / प्रोटीन", kn: "ಬೇಳೆ / ಮೊಟ್ಟೆ" }[language],
      count: todayLog.protein,
      isAmber: false,
    },
    {
      key: "grains",
      emoji: "🍚",
      label: { en: "Roti / Rice", hi: "रोटी / चावल", kn: "ರೊಟ್ಟಿ / ಅನ್ನ" }[language],
      count: todayLog.grains,
      isAmber: false,
    },
    {
      key: "dairy",
      emoji: "🥛",
      label: { en: "Milk / Dairy", hi: "दूध / दही", kn: "ಹಾಲು / ಮೊಸರು" }[language],
      count: todayLog.dairy,
      isAmber: false,
    },
    {
      key: "nuts",
      emoji: "🥜",
      label: { en: "Nuts / Seeds", hi: "मेवे / बीज", kn: "ಬೀಜಗಳು" }[language],
      count: todayLog.nuts,
      isAmber: false,
    },
    {
      key: "junkFood",
      emoji: "🍬",
      label: { en: "Sugary / Fried food", hi: "मिठाई / तला खाना", kn: "ಸಿಹಿ / ಕರಿದ ತಿಂಡಿ" }[language],
      count: todayLog.junkFood,
      isAmber: true,
    },
  ];

  const oilDisplay =
    todayLog.oilLevel === "low"
      ? { en: "Low", hi: "कम", kn: "ಕಡಿಮೆ" }[language]
      : todayLog.oilLevel === "high"
        ? { en: "High", hi: "ज़्यादा", kn: "ಹೆಚ್ಚು" }[language]
        : { en: "Medium", hi: "मध्यम", kn: "ಮಧ್ಯಮ" }[language];

  const tierBarColor =
    scoreTier === "strong"
      ? "bg-[var(--color-bg-accent)]"
      : scoreTier === "lighter"
        ? "bg-[var(--color-berry-600)]"
        : "bg-[var(--color-bg-surface)]";

  const tierTextColor =
    scoreTier === "strong" ? "text-[var(--color-text-brand)]" : "text-[var(--color-text-secondary)]";

  const tierLabel =
    !todayHasData
      ? language === "hi"
        ? "अभी दर्ज नहीं"
        : language === "kn"
          ? "ಇನ್ನೂ ದಾಖಲಾಗಿಲ್ಲ"
          : "Not logged yet"
      : scoreTier === "strong"
        ? language === "hi"
          ? "मज़बूत दिन (70%+)"
          : language === "kn"
            ? "ಉತ್ತಮ ದಿನ (70%+)"
            : "Strong day"
        : scoreTier === "lighter"
          ? language === "hi"
            ? "हल्का दिन (45–69%)"
            : language === "kn"
              ? "ಸಾಧಾರಣ ದಿನ (45–69%)"
              : "Lighter day"
          : language === "hi"
            ? "थोड़ा और जोड़ें (<45%)"
            : language === "kn"
              ? "ಇನ್ನಷ್ಟು ಸೇರಿಸಿ (<45%)"
              : "Gentle boost day";

  const screenTitle =
    language === "hi"
      ? "भोजन का दैनिक सारांश"
      : language === "kn"
        ? "ಆಹಾರ ಸೇವನೆಯ ದಿನದ ಸಾರಾಂಶ"
        : "Food Intake Summary";

  const selectedDateLabel = formatReadableDate(selectedDate, language);
  const listenText = `${screenTitle} for ${selectedDateLabel}. Day score is ${dayScorePct} percent. ${todaySummaryLine} Water: ${todayLog.waterGlasses} of 8 glasses. Iron tablet: ${todayLog.ironTaken ? "taken" : "not taken yet"}. Calcium tablet: ${todayLog.calciumTaken ? "taken" : "not taken yet"}.`;

  return (
    <div className="space-y-6 pb-8 mhc-fade-up">
      {/* Shared Nutrition Mode Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] w-full sm:w-fit">
        <button
          type="button"
          onClick={() => onNavigate("nutrition")}
          className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface-sunken)] whitespace-nowrap cursor-pointer transition-colors"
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
          className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-berry-600)] text-white border border-[var(--color-berry-200)] shadow-sm text-sm font-bold whitespace-nowrap cursor-pointer"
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
          className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface-sunken)] whitespace-nowrap cursor-pointer transition-colors"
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
          className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface-sunken)] whitespace-nowrap cursor-pointer transition-colors"
        >
          {language === "hi"
            ? "भोजन और डाइट प्लान"
            : language === "kn"
              ? "ಆಹಾರ ಮತ್ತು ಡಯಟ್"
              : "Meal & Diet Plan"}
        </button>
      </div>

      {/* Header Card with Listen + Download Report */}
      <section className="mhc-hero p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-[var(--color-text-brand)]">
              {woman.name} · Week {woman.pregnancyWeek} · {targets.stageLabel[language]} · {todayLog.date}
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-[var(--color-text-brand)]">
              {screenTitle}
            </h1>
            <p className="text-sm sm:text-base text-[var(--color-text-secondary)]">
              {isViewingToday
                ? language === "hi"
                  ? "आज आपने जो भी खाया, पिया और गोलियाँ लीं — सब एक जगह।"
                  : language === "kn"
                    ? "ಇಂದು ನೀವು ತಿಂದ ಆಹಾರ, ಕುಡಿದ ನೀರು ಮತ್ತು ಮಾತ್ರೆಗಳ ಸಂಪೂರ್ಣ ವಿವರ."
                    : "Everything you logged today from your saved food, water, and tablet entries."
                : language === "hi"
                  ? `${selectedDateLabel} को दर्ज किए गए भोजन, पानी और गोलियों का पूरा विवरण।`
                  : language === "kn"
                    ? `${selectedDateLabel} ರಂದು ದಾಖಲಿಸಿದ ಆಹಾರ, ನೀರು ಮತ್ತು ಮಾತ್ರೆಗಳ ವಿವರ.`
                    : `Everything logged for ${selectedDateLabel} from your saved food, water, and tablet entries.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <SpeakButton text={listenText} language={language} />
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                navigator.clipboard?.writeText(shareMessage).catch(() => {});
                setShareStatus("opened");
              }}
              aria-label={`Share daily nutrition summary with ${asha.name} via WhatsApp`}
              className="mhc-btn-secondary inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] px-4 py-2.5 rounded-xl font-semibold text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Share2 className="w-5 h-5 text-[var(--color-text-brand)] shrink-0" />
              <span>
                {language === "hi"
                  ? "शेयर करें"
                  : language === "kn"
                    ? "ಹಂಚಿಕೊಳ್ಳಿ"
                    : "Share"}
              </span>
            </a>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="mhc-btn-primary inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] px-4 py-2.5 rounded-xl font-semibold text-sm whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              <Download className="w-5 h-5 shrink-0" />
              <span>
                {downloading
                  ? language === "hi"
                    ? "रिपोर्ट बन रही है..."
                    : language === "kn"
                      ? "ವರದಿ ತಯಾರಾಗುತ್ತಿದೆ..."
                      : "Creating PDF..."
                  : language === "hi"
                    ? "रिपोर्ट डाउनलोड करें"
                    : language === "kn"
                      ? "ವರದಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ"
                      : "Download Report"}
              </span>
            </button>
          </div>
        </div>

        {shareStatus !== "idle" && (
          <div
            role="status"
            className="p-3.5 rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-berry-200)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm font-medium text-[var(--color-text-primary)]"
          >
            <div className="flex items-center gap-2.5">
              <Share2 className="w-5 h-5 text-[var(--color-text-brand)] shrink-0" />
              <span>
                {shareStatus === "copied"
                  ? language === "hi"
                    ? `${asha.name} को भेजने के लिए आज का सारांश कॉपी हो गया।`
                    : language === "kn"
                      ? `${asha.name} ಅವರಿಗೆ ಕಳುಹಿಸಲು ಇಂದಿನ ಸಾರಾಂಶ ಕಾಪಿ ಆಗಿದೆ.`
                      : `Daily summary copied to clipboard for ${asha.name}.`
                  : language === "hi"
                    ? `WhatsApp पर ${asha.name} (${asha.phone}) को भेजने के लिए तैयार · संदेश कॉपी भी किया गया।`
                    : language === "kn"
                      ? `WhatsApp ಮೂಲಕ ${asha.name} (${asha.phone}) ಅವರಿಗೆ ಕಳುಹಿಸಲು ಸಿದ್ಧವಾಗಿದೆ.`
                      : `Ready in WhatsApp for ${asha.name} (${asha.phone}) · Summary also copied to clipboard.`}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyShareMessage}
              className="mhc-btn-secondary min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 shrink-0" />
              <span>
                {language === "hi"
                  ? "संदेश कॉपी करें"
                  : language === "kn"
                    ? "ಸಂದೇಶ ಕಾಪಿ ಮಾಡಿ"
                    : "Copy Message"}
              </span>
            </button>
          </div>
        )}

        {downloadedFile && (
          <div
            role="status"
            className="p-3.5 rounded-2xl bg-[var(--color-bg-brand-subtle)] border border-[var(--color-berry-200)] flex items-center gap-2.5 text-sm font-semibold text-[var(--color-text-brand)]"
          >
            <FileCheck2 className="w-5 h-5 shrink-0" />
            <span>
              {language === "hi"
                ? `PDF रिपोर्ट डाउनलोड हो गई: ${downloadedFile}`
                : language === "kn"
                  ? `PDF ವರದಿ ಡೌನ್‌ಲೋಡ್ ಆಗಿದೆ: ${downloadedFile}`
                  : `PDF report downloaded (${downloadedFile})`}
            </span>
          </div>
        )}

        {downloadError && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-[var(--color-bg-accent)] border border-[var(--color-border-brand)] text-sm font-bold text-[var(--color-text-on-accent)]"
          >
            {downloadError}
          </div>
        )}

        <DatePickerBanner
          woman={woman}
          selectedDate={selectedDate}
          onSelectDate={onSelectDate}
          nutritionLogs={nutritionLogs}
          moodLogs={moodLogs}
          language={language}
          disableFuture
          labelPrefix={language === "hi" ? "चुनी हुई तारीख" : language === "kn" ? "ಆಯ್ಕೆ ಮಾಡಿದ ದಿನಾಂಕ" : "Viewing Date"}
          title={language === "hi" ? "पोषण कैलेंडर" : language === "kn" ? "ಪೋಷಣೆ ಕ್ಯಾಲೆಂಡರ್" : "Nutrition Calendar"}
        />
      </section>

      {/* Overall Day Score % + Real Auto-Generated Summary */}
      <section className="mhc-card p-5 sm:p-6">
        <div className="p-5 rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
              <span className="text-[var(--color-text-tertiary)]">
                {isViewingToday
                  ? language === "hi"
                    ? "आज का पोषण स्कोर"
                    : language === "kn"
                      ? "ಇಂದಿನ ಪೋಷಣೆಯ ಸ್ಕೋರ್"
                      : "Overall Day Score"
                  : language === "hi"
                    ? `${formatShortCalendarDate(selectedDate)} का स्कोर`
                    : language === "kn"
                      ? `${formatShortCalendarDate(selectedDate)} ಸ್ಕೋರ್`
                      : `Day Score · ${formatShortCalendarDate(selectedDate)}`}
              </span>
              <span aria-hidden="true" className="text-[var(--color-text-tertiary)]">
                ·
              </span>
              <span className={tierTextColor}>{tierLabel}</span>
            </div>

            <div className="flex items-baseline gap-3">
              <span className={`text-4xl sm:text-5xl font-bold font-display tabular-nums ${tierTextColor}`}>
                {dayScorePct}%
              </span>
              <span className="text-sm font-medium text-[var(--color-text-secondary)]">
                {language === "hi"
                  ? `${targets.stageLabel.hi} लक्ष्य के अनुसार`
                  : language === "kn"
                    ? `${targets.stageLabel.kn} ಗುರಿಗೆ ಅನುಗುಣವಾಗಿ`
                    : `of your ${targets.stageLabel.en} daily stage target`}
              </span>
            </div>

            <div
              className="w-full max-w-xl h-4 rounded-full bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] p-0.5 overflow-hidden"
              role="progressbar"
              aria-valuenow={dayScorePct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Today's overall nutrition day score"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${tierBarColor}`}
                style={{ width: `${dayScorePct > 0 ? Math.max(6, dayScorePct) : 0}%` }}
              />
            </div>

            <p className="text-base font-medium text-[var(--color-text-primary)] pt-1">
              🌿 {todaySummaryLine}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("nutrition")}
            className="mhc-btn-primary min-h-[48px] px-5 py-3 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>
              {language === "hi"
                ? "आज का खाना अपडेट करें"
                : language === "kn"
                  ? "ಇಂದಿನ ಆಹಾರ ಬದಲಾಯಿಸಿ"
                  : "Update Food Log"}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </section>

      {/* Logged Food Categories Grid + Water & Tablets */}
      <section className="mhc-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-[var(--color-text-primary)]">
            {isViewingToday
              ? language === "hi"
                ? "आज दर्ज किए गए भोजन और पानी"
                : language === "kn"
                  ? "ಇಂದು ದಾಖಲಿಸಿದ ಆಹಾರ ಮತ್ತು ನೀರು"
                  : "What You Logged Today"
              : language === "hi"
                ? `${formatShortCalendarDate(selectedDate)} को दर्ज भोजन और पानी`
                : language === "kn"
                  ? `${formatShortCalendarDate(selectedDate)} ರಂದು ದಾಖಲಿಸಿದ ಆಹಾರ`
                  : `What You Logged · ${formatShortCalendarDate(selectedDate)}`}
          </h2>
          <span className="text-xs font-medium text-[var(--color-text-tertiary)]">
            {todayLog.date} ·{" "}
            {todayHasData
              ? language === "hi"
                ? "सहेजी गई प्रविष्टि"
                : language === "kn"
                  ? "ಉಳಿಸಿದ ದಾಖಲೆಯಿಂದ"
                  : isViewingToday
                    ? "Live from today's saved log"
                    : `Saved log for ${formatShortCalendarDate(selectedDate)}`
              : language === "hi"
                ? "इस तारीख की कोई प्रविष्टि नहीं"
                : language === "kn"
                  ? "ಈ ದಿನಾಂಕಕ್ಕೆ ಯಾವುದೇ ದಾಖಲೆಯಿಲ್ಲ"
                  : isViewingToday
                    ? "No entries logged yet today"
                    : `No entries logged for ${formatShortCalendarDate(selectedDate)}`}
          </span>
        </div>

        {/* 8 Food Category Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {foodCategoryItems.map((item) => {
            const limitActive = item.isAmber && item.count >= 2;
            return (
              <div
                key={item.key}
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-2 ${
                  limitActive
                    ? "bg-[var(--color-bg-accent)] border-[var(--color-border-brand)] text-[var(--color-text-on-accent)]"
                    : "bg-[var(--color-bg-surface-sunken)] border-[var(--color-border-subtle)] text-[var(--color-text-primary)]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-3xl leading-none shrink-0" aria-hidden="true">
                    {item.emoji}
                  </span>
                  <span className={`text-sm font-semibold leading-snug ${limitActive ? "text-[var(--color-text-on-accent)]" : "text-[var(--color-text-primary)]"}`}>
                    {item.label}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2 pt-1">
                  <span
                    className={`text-2xl font-bold tabular-nums ${
                      limitActive
                        ? "text-[var(--color-text-on-accent)]"
                        : item.count > 0
                          ? "text-[var(--color-text-brand)]"
                          : "text-[var(--color-text-tertiary)]"
                    }`}
                  >
                    {item.count}
                  </span>
                  <span className={`text-xs font-medium ${limitActive ? "text-[var(--color-text-on-accent)]" : "text-[var(--color-text-tertiary)]"}`}>
                    {language === "hi"
                      ? "बार"
                      : language === "kn"
                        ? "ಬಾರಿ"
                        : item.count === 1
                          ? "serving"
                          : "servings"}
                  </span>
                </div>
              </div>
            );
          })}

          {/* Oil / Ghee Summary Card */}
          <div className="p-4 rounded-2xl border bg-[var(--color-bg-surface-sunken)] border-[var(--color-border-subtle)] flex flex-col justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="text-3xl leading-none shrink-0" aria-hidden="true">
                🧂
              </span>
              <span className="text-sm font-semibold text-[var(--color-text-primary)] leading-snug">
                {language === "hi"
                  ? "तेल / घी"
                  : language === "kn"
                    ? "ಎಣ್ಣೆ / ತುಪ್ಪ"
                    : "Oil / Ghee"}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 pt-1">
              <span className="text-xl font-bold text-[var(--color-text-brand)]">{oilDisplay}</span>
              <span className="text-xs font-medium text-[var(--color-text-tertiary)]">
                {language === "hi" ? "मात्रा" : language === "kn" ? "ಪ್ರಮಾಣ" : "level"}
              </span>
            </div>
          </div>
        </div>

        {/* Water & Iron/Calcium Tablet Status Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          {/* Water Glasses Card */}
          <div className="lg:col-span-6 p-4 rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-base text-[var(--color-text-primary)] inline-flex items-center gap-2">
                <Droplets className="w-5 h-5 text-[var(--color-text-brand)] shrink-0" />
                <span>
                  {language === "hi"
                    ? "पानी के गिलास"
                    : language === "kn"
                      ? "ಕುಡಿದ ನೀರು"
                      : "Water Glasses"}
                </span>
              </span>
              <span className="text-xl font-bold text-[var(--color-text-brand)] tabular-nums">
                {todayLog.waterGlasses} / 8
              </span>
            </div>

            <div className="grid grid-cols-8 gap-1.5" aria-hidden="true">
              {Array.from({ length: 8 }).map((_, idx) => {
                const filled = idx < todayLog.waterGlasses;
                return (
                  <div
                    key={idx}
                    className={`h-8 rounded-lg border flex items-center justify-center text-xs font-bold tabular-nums ${
                      filled
                        ? "bg-[var(--color-berry-600)] border-[var(--color-berry-200)] text-white"
                        : "bg-[var(--color-bg-canvas)] border-[var(--color-border-subtle)] text-[var(--color-text-tertiary)]"
                    }`}
                  >
                    {idx + 1}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Iron Tablet Status */}
          <div
            className={`lg:col-span-3 p-4 rounded-2xl border flex items-center justify-between gap-3 ${
              todayLog.ironTaken
                ? "bg-[var(--color-bg-brand-subtle)] border-[var(--color-berry-200)]"
                : "bg-[var(--color-bg-surface-sunken)] border-[var(--color-border-subtle)]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-3xl leading-none shrink-0" aria-hidden="true">
                💊
              </span>
              <div className="min-w-0">
                <div className="font-semibold text-sm sm:text-base text-[var(--color-text-primary)]">
                  {language === "hi"
                    ? "आयरन गोली"
                    : language === "kn"
                      ? "ಕಬ್ಬಿಣ ಮಾತ್ರೆ"
                      : "Iron / Vitamin"}
                </div>
                <div
                  className={`text-xs font-bold mt-0.5 ${
                    todayLog.ironTaken ? "text-[var(--color-text-brand)]" : "text-[var(--color-text-tertiary)]"
                  }`}
                >
                  {todayLog.ironTaken
                    ? language === "hi"
                      ? "आज ले ली ✓"
                      : language === "kn"
                        ? "ತೆಗೆದುಕೊಂಡಿದ್ದೇನೆ ✓"
                        : "Taken today"
                    : language === "hi"
                      ? "अभी बाकी है"
                      : language === "kn"
                        ? "ಇನ್ನೂ ತೆಗೆದುಕೊಂಡಿಲ್ಲ"
                        : "Not taken yet"}
                </div>
              </div>
            </div>
            {todayLog.ironTaken ? (
              <CheckCircle2 className="w-6 h-6 text-[var(--color-text-brand)] shrink-0" />
            ) : (
              <CircleDashed className="w-6 h-6 text-[var(--color-text-tertiary)] shrink-0" />
            )}
          </div>

          {/* Calcium Tablet Status */}
          <div
            className={`lg:col-span-3 p-4 rounded-2xl border flex items-center justify-between gap-3 ${
              todayLog.calciumTaken
                ? "bg-[var(--color-bg-brand-subtle)] border-[var(--color-berry-200)]"
                : "bg-[var(--color-bg-surface-sunken)] border-[var(--color-border-subtle)]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-3xl leading-none shrink-0" aria-hidden="true">
                🩸
              </span>
              <div className="min-w-0">
                <div className="font-semibold text-sm sm:text-base text-[var(--color-text-primary)]">
                  {language === "hi"
                    ? "कैल्शियम गोली"
                    : language === "kn"
                      ? "ಕ್ಯಾಲ್ಸಿಯಂ ಮಾತ್ರೆ"
                      : "Calcium Tablet"}
                </div>
                <div
                  className={`text-xs font-bold mt-0.5 ${
                    todayLog.calciumTaken ? "text-[var(--color-text-brand)]" : "text-[var(--color-text-tertiary)]"
                  }`}
                >
                  {todayLog.calciumTaken
                    ? language === "hi"
                      ? "आज ले ली ✓"
                      : language === "kn"
                        ? "ತೆಗೆದುಕೊಂಡಿದ್ದೇನೆ ✓"
                        : "Taken today"
                    : language === "hi"
                      ? "अभी बाकी है"
                      : language === "kn"
                        ? "ಇನ್ನೂ ತೆಗೆದುಕೊಂಡಿಲ್ಲ"
                        : "Not taken yet"}
                </div>
              </div>
            </div>
            {todayLog.calciumTaken ? (
              <CheckCircle2 className="w-6 h-6 text-[var(--color-text-brand)] shrink-0" />
            ) : (
              <CircleDashed className="w-6 h-6 text-[var(--color-text-tertiary)] shrink-0" />
            )}
          </div>
        </div>
      </section>

      {/* Last 7 / 30 Days Nutrition Trend Card */}
      <section className="mhc-card p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[var(--color-text-primary)]">
              {rangeDays === 7
                ? language === "hi"
                  ? "पिछले 7 दिनों का पोषण रुझान"
                  : language === "kn"
                    ? "ಕಳೆದ 7 ದಿನಗಳ ಪೋಷಣೆ"
                    : "Last 7 Days Nutrition Trend"
                : language === "hi"
                  ? "पिछले 30 दिनों का पोषण रुझान"
                  : language === "kn"
                    ? "ಕಳೆದ 30 ದಿನಗಳ ಪೋಷಣೆ"
                    : "Last 30 Days Nutrition Trend"}
            </h2>
            <p className="text-sm text-[var(--color-text-tertiary)] mt-0.5">
              {language === "hi"
                ? "हल्का मिंट = मज़बूत दिन · सेज = मध्यम · गहरा हरा = हल्का दिन"
                : language === "kn"
                  ? "ಮಿಂಟ್ = ಉತ್ತಮ ದಿನ · ಹಸಿರು = ಸಾಧಾರಣ · ಗಾಢ ಹಸಿರು = ಕಡಿಮೆ"
                  : "Soft mint = strong day · Sage = steady · Deep teal = boost day"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* 7 Days / 30 Days / Calendar Switcher */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)]">
              <button
                type="button"
                onClick={() => {
                  setRangeDays(7);
                  setViewMode("7d");
                }}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  viewMode === "7d"
                    ? "bg-[var(--color-berry-600)] text-white border border-[var(--color-berry-200)]"
                    : "text-[var(--color-text-tertiary)] hover:text-white"
                }`}
              >
                {language === "hi" ? "7 दिन" : language === "kn" ? "7 ದಿನ" : "7 Days"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRangeDays(30);
                  setViewMode("30d");
                }}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  viewMode === "30d"
                    ? "bg-[var(--color-berry-600)] text-white border border-[var(--color-berry-200)]"
                    : "text-[var(--color-text-tertiary)] hover:text-white"
                }`}
              >
                {language === "hi" ? "30 दिन" : language === "kn" ? "30 ದಿನ" : "30 Days"}
              </button>
              <button
                type="button"
                onClick={() => setViewMode("calendar")}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  viewMode === "calendar"
                    ? "bg-[var(--color-berry-600)] text-white border border-[var(--color-berry-200)]"
                    : "text-[var(--color-text-tertiary)] hover:text-white"
                }`}
              >
                {language === "hi" ? "कैलेंडर" : language === "kn" ? "ಕ್ಯಾಲೆಂಡರ್" : "Calendar"}
              </button>
            </div>

            {/* 3-Green Palette Legend */}
            <div className="flex items-center gap-4 text-xs font-semibold text-[var(--color-text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[var(--color-bg-accent)]" />
                <span>70%+</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[var(--color-berry-600)]" />
                <span>45–69%</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[var(--color-bg-surface)] border border-[var(--color-berry-200)]" />
                <span>&lt;45%</span>
              </span>
            </div>
          </div>
        </div>

        {/* Chart Tray or Full Month Calendar */}
        {viewMode === "calendar" ? (
          <MonthCalendarCard
            woman={woman}
            selectedDate={selectedDate}
            onSelectDate={onSelectDate}
            nutritionLogs={nutritionLogs}
            moodLogs={moodLogs}
            language={language}
            disableFuture
            title={
              language === "hi"
                ? "मासिक पोषण कैलेंडर"
                : language === "kn"
                  ? "ತಿಂಗಳ ಪೋಷಣೆ ಕ್ಯಾಲೆಂಡರ್"
                  : "Monthly Nutrition Calendar"
            }
          />
        ) : (
          <div className="p-4 sm:p-5 rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)]">
            {viewMode === "7d" ? (
              <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-52 pt-4">
                {trendSeries.map((day) => {
                  const isPicked = day.date === selectedDate;
                  const shortCal = formatShortCalendarDate(day.date);

                  if (!day.hasData || day.scorePct === null) {
                    return (
                      <button
                        key={day.date}
                        type="button"
                        onClick={() => onSelectDate(day.date)}
                        className="h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer group"
                      >
                        <span className="text-[11px] font-semibold text-[var(--color-text-tertiary)] whitespace-nowrap">
                          {language === "hi" ? "डेटा नहीं" : language === "kn" ? "ಡೇಟಾ ಇಲ್ಲ" : "No data"}
                        </span>
                        <div
                          className={`w-full max-w-[44px] flex-1 bg-[var(--color-bg-canvas)] rounded-2xl border border-dashed p-1 flex items-center justify-center transition-colors ${
                            isPicked
                              ? "border-[var(--color-border-brand)] ring-2 ring-[var(--color-berry-600)]/25"
                              : "border-[var(--color-border-subtle)] group-hover:border-[var(--color-border-brand)]"
                          }`}
                        >
                          <span className="text-[10px] font-semibold text-[var(--color-text-tertiary)]">
                            —
                          </span>
                        </div>
                        <span className="text-xs font-bold text-[var(--color-text-primary)] whitespace-nowrap">
                          {day.shortLabel}
                        </span>
                        <span className="text-[10px] font-medium text-[var(--color-text-tertiary)] whitespace-nowrap">
                          {shortCal}
                        </span>
                      </button>
                    );
                  }

                  const barColor =
                    day.scorePct >= 70
                      ? "bg-[var(--color-bg-accent)]"
                      : day.scorePct >= 45
                        ? "bg-[var(--color-berry-600)]"
                        : "bg-[var(--color-bg-surface)]";
                  const textTone =
                    day.scorePct >= 70 ? "text-[var(--color-text-brand)]" : "text-[var(--color-text-secondary)]";

                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => onSelectDate(day.date)}
                      className="h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer group"
                    >
                      <span className={`text-xs font-bold tabular-nums ${textTone}`}>
                        {day.scorePct}%
                      </span>
                      <div
                        className={`w-full max-w-[44px] flex-1 bg-[var(--color-bg-canvas)] rounded-2xl border p-1 flex items-end transition-all ${
                          isPicked
                            ? "border-[var(--color-border-brand)] ring-2 ring-[var(--color-berry-600)]/25"
                            : "border-[var(--color-border-subtle)] group-hover:border-[var(--color-border-brand)]"
                        }`}
                      >
                        <div
                          className={`w-full rounded-xl transition-all duration-300 ${barColor}`}
                          style={{ height: `${Math.max(14, day.scorePct)}%` }}
                          title={`${day.date}: ${day.scorePct}%`}
                        />
                      </div>
                      <span
                        className={`text-xs font-bold whitespace-nowrap ${
                          isPicked ? "text-[var(--color-text-brand)]" : "text-[var(--color-text-primary)]"
                        }`}
                      >
                        {day.shortLabel}
                      </span>
                      <span className="text-[10px] font-medium text-[var(--color-text-tertiary)] whitespace-nowrap">
                        {shortCal}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <div className="min-w-[660px] grid grid-cols-30 gap-1.5 items-end h-48 pt-4">
                  {trendSeries.map((day, idx) => {
                    const showLabel = idx % 5 === 0 || idx === trendSeries.length - 1;
                    const isPicked = day.date === selectedDate;
                    if (!day.hasData || day.scorePct === null) {
                      return (
                        <button
                          key={day.date}
                          type="button"
                          onClick={() => onSelectDate(day.date)}
                          title={`${day.date}: No data`}
                          className="h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer"
                        >
                          <span className="text-[10px] text-[var(--color-text-tertiary)] h-4">
                            ·
                          </span>
                          <div
                            className={`w-full flex-1 bg-[var(--color-bg-surface-sunken)] rounded-lg border border-dashed ${
                              isPicked ? "border-[var(--color-border-brand)]" : "border-[var(--color-border-subtle)]"
                            }`}
                          />
                          <span className="text-[10px] font-semibold text-[var(--color-text-tertiary)] h-4 whitespace-nowrap">
                            {showLabel ? formatShortCalendarDate(day.date) : ""}
                          </span>
                        </button>
                      );
                    }

                    const barColor =
                      day.scorePct >= 70
                        ? "bg-[var(--color-bg-accent)]"
                        : day.scorePct >= 45
                          ? "bg-[var(--color-berry-600)]"
                          : "bg-[var(--color-bg-surface)]";

                    return (
                      <button
                        key={day.date}
                        type="button"
                        onClick={() => onSelectDate(day.date)}
                        title={`${day.date}: ${day.scorePct}%`}
                        className="h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer"
                      >
                        <span className="text-[9px] font-bold tabular-nums text-[var(--color-text-secondary)] h-4">
                          {showLabel ? `${day.scorePct}%` : ""}
                        </span>
                        <div
                          className={`w-full flex-1 bg-[var(--color-bg-canvas)] rounded-lg border p-0.5 flex items-end ${
                            isPicked ? "border-[var(--color-border-brand)] ring-1 ring-[var(--color-berry-600)]/25" : "border-[var(--color-border-subtle)]"
                          }`}
                        >
                          <div
                            className={`w-full rounded-md ${barColor}`}
                            style={{ height: `${Math.max(14, day.scorePct)}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-semibold text-[var(--color-text-primary)] h-4 whitespace-nowrap">
                          {showLabel ? formatShortCalendarDate(day.date) : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Period Real Averages & Plain-Language Trend Take-Away */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)]">
            <div className="text-xs font-medium text-[var(--color-text-tertiary)]">
              {language === "hi" ? "दर्ज दिन" : language === "kn" ? "ದಾಖಲಾದ ದಿನ" : "Logged Days"}
            </div>
            <div className="text-xl font-bold text-[var(--color-text-primary)] tabular-nums mt-0.5">
              {periodBreakdown.loggedDaysCount} / {rangeDays}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)]">
            <div className="text-xs font-medium text-[var(--color-text-tertiary)]">
              {language === "hi" ? "औसत स्कोर" : language === "kn" ? "ಸರಾಸರಿ ಸ್ಕೋರ್" : "Avg Day Score"}
            </div>
            <div className="text-xl font-bold text-[var(--color-text-brand)] tabular-nums mt-0.5">
              {periodBreakdown.avgScorePct !== null
                ? `${periodBreakdown.avgScorePct}%`
                : "No data"}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)]">
            <div className="text-xs font-medium text-[var(--color-text-tertiary)]">
              {language === "hi" ? "औसत पानी" : language === "kn" ? "ಸರಾಸರಿ ನೀರು" : "Avg Water / Day"}
            </div>
            <div className="text-xl font-bold text-[var(--color-text-brand)] tabular-nums mt-0.5">
              {periodBreakdown.averages.waterGlasses !== null
                ? `${periodBreakdown.averages.waterGlasses} / 8`
                : "No data"}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)]">
            <div className="text-xs font-medium text-[var(--color-text-tertiary)]">
              {language === "hi" ? "आयरन नियमितता" : language === "kn" ? "ಕಬ್ಬಿಣ ಮಾತ್ರೆ" : "Iron Adherence"}
            </div>
            <div className="text-xl font-bold text-[var(--color-text-brand)] tabular-nums mt-0.5">
              {periodBreakdown.ironAdherencePct !== null
                ? `${periodBreakdown.ironAdherencePct}%`
                : "No data"}
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-berry-200)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm sm:text-base font-medium text-[var(--color-text-primary)]">
            {trendTakeaway}
          </p>
          <SpeakButton text={trendTakeaway} language={language} compact />
        </div>
      </section>
    </div>
  );
}
