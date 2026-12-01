import React from "react";

export type LogoVariant =
  | "symbol"
  | "horizontal"
  | "horizontal-light"
  | "monochrome";

interface CineVaultLogoProps {
  variant?: LogoVariant;
  size?: number;
  showTagline?: boolean;
  className?: string;
}

export const CineVaultSymbol: React.FC<{
  size?: number;
  monochrome?: boolean;
  lightSurface?: boolean;
}> = ({ size = 28, monochrome = false, lightSurface = false }) => {
  const outerStroke = monochrome
    ? "currentColor"
    : lightSurface
      ? "#7C3AED"
      : "#8B5CF6";
  const innerAccent = monochrome
    ? "currentColor"
    : lightSurface
      ? "#8B5CF6"
      : "#A78BFA";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className="cv-brand-symbol"
    >
      <rect
        x="6"
        y="10"
        width="52"
        height="44"
        rx="10"
        stroke={outerStroke}
        strokeWidth="4.25"
      />
      <line
        x1="15.5"
        y1="19"
        x2="15.5"
        y2="45"
        stroke={innerAccent}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeOpacity={monochrome ? 0.7 : 0.85}
      />
      <line
        x1="48.5"
        y1="19"
        x2="48.5"
        y2="45"
        stroke={innerAccent}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeOpacity={monochrome ? 0.7 : 0.85}
      />
      <path
        d="M 38.75 23.25 A 10.5 10.5 0 1 0 38.75 40.75"
        stroke={outerStroke}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="32" cy="32" r="3.25" fill={innerAccent} />
    </svg>
  );
};

export const CineVaultLogo: React.FC<CineVaultLogoProps> = ({
  variant = "horizontal",
  size = 32,
  showTagline = false,
  className = "",
}) => {
  const isSymbolOnly = variant === "symbol";
  const isMono = variant === "monochrome";
  const isLight = variant === "horizontal-light";

  if (isSymbolOnly) {
    return (
      <span className={`cv-logo-wrap ${className}`.trim()}>
        <CineVaultSymbol size={size} />
      </span>
    );
  }

  return (
    <div className={`cv-logo-lockup ${isLight ? "is-light" : ""} ${className}`.trim()}>
      <CineVaultSymbol size={size} monochrome={isMono} lightSurface={isLight} />
      <div className="cv-logo-text-group">
        <span className="cv-logo-wordmark">CINEVAULT</span>
        {showTagline && (
          <span className="cv-logo-tagline">Your Personal Cinema</span>
        )}
      </div>
    </div>
  );
};
