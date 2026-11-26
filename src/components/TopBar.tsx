import React from 'react';
import { AppSection } from '../types';

interface TopBarProps {
  brandName: string;
  activeSection: AppSection;
  hasAllAccess: boolean;
  favoritesCount: number;
  onGoHome: () => void;
  onSelectSection: (section: AppSection) => void;
  onOpenSettings: () => void;
  onOpenCodeModal: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  brandName,
  activeSection,
  hasAllAccess,
  favoritesCount,
  onGoHome,
  onSelectSection,
  onOpenSettings,
  onOpenCodeModal,
}) => {
  return (
    <header className="w-full border-b border-[var(--rideau-border)]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-4 sm:px-6">
        {/* Zone 1: Single-line brand logo & wordmark */}
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-2.5 font-serif text-2xl font-bold tracking-tight text-[var(--rideau-text)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#ffb020] focus-visible:outline-offset-4 rounded-xl"
        >
          <img
            src="/assets/aistudio/file_00000000ea488211895050f9dbf59b5f_c4bc2fc7.png"
            alt=""
            className="h-9 w-9 rounded-xl object-cover shadow-sm ring-1 ring-white/15"
          />
          <span>
            {brandName}
            <span className="text-[#ff4d6d]">.</span>
          </span>
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--rideau-muted)]" aria-label="Navigation principale">
          <button
            type="button"
            onClick={() => {
              onSelectSection('catalogue');
              onGoHome();
            }}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[var(--rideau-text)] hover:underline underline-offset-8 ${
              activeSection === 'catalogue' ? 'text-[var(--rideau-text)] underline' : ''
            }`}
          >
            Catalogue
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('liste')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[var(--rideau-text)] hover:underline underline-offset-8 ${
              activeSection === 'liste' ? 'text-[var(--rideau-text)] underline' : ''
            }`}
          >
            Ma liste{favoritesCount > 0 ? ` (${favoritesCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('pass')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[var(--rideau-text)] hover:underline underline-offset-8 ${
              activeSection === 'pass' ? 'text-[var(--rideau-text)] underline' : ''
            }`}
          >
            Pass 30 jours
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('admin')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[var(--rideau-text)] hover:underline underline-offset-8 ${
              activeSection === 'admin' ? 'text-[var(--rideau-text)] underline' : ''
            }`}
          >
            Admin
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[var(--rideau-text)] hover:underline underline-offset-8"
          >
            Paramètres
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCodeModal}
            className="min-h-[40px] rounded-full bg-[#ffb020] px-5 py-2 text-sm font-bold text-[#2a1a00] transition-transform duration-150 hover:bg-[#ffc048] active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-3 focus-visible:outline-[#f6f2ff] focus-visible:outline-offset-2"
          >
            {hasAllAccess ? 'Pass actif' : 'Code d’accès'}
          </button>
        </div>
      </div>
    </header>
  );
};
