import { ArrowRight } from "lucide-react";
import { NUTRIENT_INFO_CARDS } from "../../data/mealPlanningData";
import type {
  AppLanguage,
  MealNutrientFocus,
  PregnantWoman,
} from "../../types/maternal";
import { SpeakButton } from "../SpeakButton";

interface NutritionInfoViewProps {
  woman: PregnantWoman;
  language: AppLanguage;
  onExploreNutrientRecipes: (nutrient: MealNutrientFocus) => void;
}

export function NutritionInfoView({
  woman,
  language,
  onExploreNutrientRecipes,
}: NutritionInfoViewProps) {
  const headerTitle =
    language === "hi"
      ? "गर्भावस्था के ज़रूरी पोषक तत्व"
      : language === "kn"
        ? "ಗರ್ಭಾವಸ್ಥೆಯ ಮುಖ್ಯ ಪೋಷಕಾಂಶಗಳು"
        : "Key Nutrients for Your Stage";

  const trimesterText =
    woman.trimester === "postpartum"
      ? language === "hi"
        ? "प्रसव के बाद लक्ष्य"
        : language === "kn"
          ? "ಹೆರಿಗೆಯ ನಂತರದ ಗುರಿ"
          : "Postpartum daily target"
      : language === "hi"
        ? `तिमाही ${woman.trimester} का रोज़ का लक्ष्य`
        : language === "kn"
          ? `${woman.trimester}ನೇ ತ್ರೈಮಾಸಿಕದ ದಿನದ ಗುರಿ`
          : `Trimester ${woman.trimester} daily target`;

  return (
    <div className="space-y-6 mhc-fade-up">
      <section className="mhc-hero p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text-brand)]">
            Week {woman.pregnancyWeek} · {trimesterText}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--color-text-brand)] mt-0.5">
            {headerTitle}
          </h2>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">
            {language === "hi"
              ? "सरल भाषा में समझें कि हर पोषक तत्व क्यों ज़रूरी है। व्यंजन देखने के लिए कार्ड पर टैप करें।"
              : language === "kn"
                ? "ಪ್ರತಿ ಪೋಷಕಾಂಶ ಏಕೆ ಮುಖ್ಯ ಎಂಬುದನ್ನು ಸರಳವಾಗಿ ತಿಳಿಯಿರಿ ಮತ್ತು ಅಡುಗೆ ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ."
                : "Plain-language guide to what baby and you need right now — tap any card to see matching recipes."}
          </p>
        </div>
        <SpeakButton
          text={`${headerTitle}. Showing ${trimesterText} for Iron, Calcium, Folate, Protein, DHA, and Vitamin D.`}
          language={language}
        />
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {NUTRIENT_INFO_CARDS.map((card) => {
          const target = card.targetsByTrimester[woman.trimester];
          const speakText = `${card.name[language]}. Daily target: ${target}. ${card.whyMatters[language]} Everyday sources: ${card.sources
            .map((s) => s.label)
            .join(", ")}.`;

          return (
            <article
              key={card.key}
              className="mhc-card mhc-card-hover p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="text-4xl leading-none shrink-0" aria-hidden="true">
                      {card.emoji}
                    </span>
                    <div>
                      <h3 className="text-lg font-bold text-[var(--color-text-primary)]">
                        {card.name[language]}
                      </h3>
                      <p className="text-sm font-bold text-[var(--color-text-brand)] tabular-nums">
                        {target}
                      </p>
                    </div>
                  </div>
                  <SpeakButton text={speakText} language={language} compact />
                </div>

                <p className="text-sm leading-relaxed text-[var(--color-text-secondary)]">
                  {card.whyMatters[language]}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {card.sources.map((src) => (
                    <div
                      key={src.label}
                      className="px-2.5 py-2 rounded-xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] text-center"
                    >
                      <div className="text-xl leading-none" aria-hidden="true">
                        {src.emoji}
                      </div>
                      <div className="text-xs font-semibold text-[var(--color-text-primary)] mt-1">
                        {src.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onExploreNutrientRecipes(card.key)}
                className="mhc-btn-primary min-h-[44px] w-full px-4 py-2.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {language === "hi"
                    ? `${card.name.hi} वाले व्यंजन देखें`
                    : language === "kn"
                      ? `${card.name.kn} ಅಡುಗೆಗಳನ್ನು ನೋಡಿ`
                      : `See ${card.name.en} Recipes`}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </article>
          );
        })}
      </section>
    </div>
  );
}
