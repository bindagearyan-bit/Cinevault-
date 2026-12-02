import React, { useEffect, useState } from "react";
import { CineVaultLogo } from "../brand/CineVaultLogo";

interface SplashScreenProps {
  visible: boolean;
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ visible, onComplete }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setFading(false);
    const fadeTimer = window.setTimeout(() => setFading(true), 780);
    const doneTimer = window.setTimeout(() => onComplete(), 1050);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [visible, onComplete]);

  if (!visible) return null;

  return (
    <div
      className={`cv-splash ${fading ? "is-fading" : ""}`}
      role="status"
      aria-label="Launching CineVault"
      onClick={onComplete}
    >
      <div className="cv-splash-card">
        <CineVaultLogo variant="horizontal" size={44} showTagline />
        <div className="cv-splash-bar">
          <div className="cv-splash-bar-fill" />
        </div>
        <span className="cv-splash-status">Initializing media workspace</span>
      </div>
    </div>
  );
};
