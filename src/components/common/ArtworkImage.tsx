import React, { useEffect, useState } from "react";
import { Film } from "lucide-react";
import { toAssetUrl } from "../../services/systemBridge";

interface ArtworkImageProps {
  src?: string;
  alt: string;
  className?: string;
  placeholderLabel?: string;
  subtitle?: string;
}

export const ArtworkImage: React.FC<ArtworkImageProps> = ({
  src,
  alt,
  className = "",
  placeholderLabel = "Local Media",
  subtitle = "FFmpeg frame pending",
}) => {
  const [hasError, setHasError] = useState(false);
  const resolvedSrc = toAssetUrl(src);

  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || hasError) {
    return (
      <div className={`cv-neutral-placeholder ${className}`.trim()} aria-label={alt}>
        <div className="cv-neutral-placeholder-inner">
          <Film size={22} strokeWidth={1.6} />
          <span className="cv-neutral-placeholder-title">{placeholderLabel}</span>
          <span className="cv-neutral-placeholder-sub">{subtitle}</span>
        </div>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      className={className}
      loading="lazy"
      draggable={false}
      onError={() => setHasError(true)}
    />
  );
};
