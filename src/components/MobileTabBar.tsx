import React from 'react';
import { Bookmark, Crown, Film, Settings } from 'lucide-react';
import { AppSection } from '../types';

interface MobileTabBarProps {
  activeSection: AppSection;
  hasAllAccess: boolean;
  onSelectSection: (section: AppSection) => void;
  onGoHome: () => void;
  onOpenSettings: () => void;
}

export const MobileTabBar: React.FC<MobileTabBarProps> = ({
  activeSection,
  hasAllAccess,
  onSelectSection,
  onGoHome,
  onOpenSettings,
}) => {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--rideau-border)] bg-[var(--rideau-bg-alpha)] backdrop-blur-md md:hidden pb-[env(safe-area-inset-bottom,0px)]"
      aria-label="Navigation mobile"
    >
      <div className="grid h-14 grid-cols-4 items-center">
        <button
          type="button"
          onClick={() => {
            onSelectSection('catalogue');
            onGoHome();
          }}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeSection === 'catalogue' ? 'text-[#ffb020]' : 'text-[var(--rideau-muted)]'
          }`}
        >
          <Film className="h-5 w-5" aria-hidden="true" />
          <span>Séries</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('liste')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeSection === 'liste' ? 'text-[#ffb020]' : 'text-[var(--rideau-muted)]'
          }`}
        >
          <Bookmark className="h-5 w-5" aria-hidden="true" />
          <span>Ma liste</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('pass')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeSection === 'pass' ? 'text-[#ffb020]' : 'text-[var(--rideau-muted)]'
          }`}
        >
          <Crown className="h-5 w-5" aria-hidden="true" />
          <span>{hasAllAccess ? 'Pass actif' : 'Pass 30j'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[var(--rideau-muted)] transition-colors hover:text-[var(--rideau-text)]"
        >
          <Settings className="h-5 w-5" aria-hidden="true" />
          <span>Paramètres</span>
        </button>
      </div>
    </nav>
  );
};
