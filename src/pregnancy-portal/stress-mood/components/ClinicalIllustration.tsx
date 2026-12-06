import { useState } from "react";
import { ImageOff } from "lucide-react";

interface ClinicalIllustrationProps {
  src: string;
  alt: string;
  title: string;
  className?: string;
}

export function ClinicalIllustration({
  src,
  alt,
  title,
  className = "",
}: ClinicalIllustrationProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] flex flex-col items-center justify-center p-6 text-center ${className}`}
      >
        <ImageOff className="w-6 h-6 text-[var(--color-text-brand)] mb-2" />
        <p className="text-xs font-medium text-[var(--color-text-secondary)]">{title}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
