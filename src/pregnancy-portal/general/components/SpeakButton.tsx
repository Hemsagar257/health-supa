import { Volume2, VolumeX } from "lucide-react";
import { useState } from "react";
import { UI_COPY } from "../data/i18n";
import type { AppLanguage } from "../types/maternal";
import { speakText, stopSpeaking } from "../utils/speech";

interface SpeakButtonProps {
  text: string;
  language: AppLanguage;
  compact?: boolean;
}

export function SpeakButton({ text, language, compact = false }: SpeakButtonProps) {
  const [speaking, setSpeaking] = useState(false);

  const handleToggle = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    speakText(
      text,
      language,
      () => setSpeaking(true),
      () => setSpeaking(false)
    );
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={speaking ? UI_COPY.stopListening[language] : UI_COPY.listen[language]}
      className={`inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] rounded-xl border font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        compact ? "px-3 py-2 text-sm" : "px-4 py-2.5 text-sm"
      } ${
        speaking
          ? "bg-[var(--color-bg-accent)] text-[var(--color-text-on-accent)] border-[var(--color-border-brand)]"
          : "bg-[var(--color-bg-surface-sunken)] text-[var(--color-text-brand)] border-[var(--color-berry-200)] hover:bg-[var(--color-berry-700)] hover:text-white hover:border-[var(--color-border-brand)]"
      }`}
    >
      {speaking ? <VolumeX className="w-5 h-5 shrink-0" /> : <Volume2 className="w-5 h-5 shrink-0" />}
      <span>{speaking ? UI_COPY.stopListening[language] : UI_COPY.listen[language]}</span>
    </button>
  );
}
