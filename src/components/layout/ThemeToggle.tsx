import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useCampus } from '../../context/CampusContext';

export const ThemeToggle: React.FC = () => {
  const { theme, toggleTheme } = useCampus();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
      title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200/80 bg-white/85 text-zinc-700 shadow-sm backdrop-blur-md transition hover:bg-zinc-100 active:scale-95 dark:border-zinc-700/80 dark:bg-zinc-900/85 dark:text-zinc-200 dark:hover:bg-zinc-800"
    >
      {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
    </button>
  );
};
