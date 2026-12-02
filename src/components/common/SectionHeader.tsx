import React from "react";
import { ChevronRight } from "lucide-react";

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  actionLabel,
  onAction,
}) => {
  return (
    <div className="cv-section-header">
      <div>
        <h2 className="cv-section-title">{title}</h2>
        {subtitle && <p className="cv-section-subtitle">{subtitle}</p>}
      </div>
      {actionLabel && onAction && (
        <button type="button" className="cv-link-btn" onClick={onAction}>
          <span>{actionLabel}</span>
          <ChevronRight size={15} strokeWidth={1.9} />
        </button>
      )}
    </div>
  );
};
