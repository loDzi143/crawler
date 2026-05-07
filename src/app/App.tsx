import { ThemeProvider, useTheme } from 'next-themes';
import { Sun, Moon, Shield } from 'lucide-react';
import { CrawlerWidget } from './components/CrawlerWidget';
import { useEffect, useState } from 'react';

// ─── Theme Toggle ─────────────────────────────────────────────────────────────

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  if (!mounted) {
    return (
      <button className="w-8 h-8 rounded-lg border border-slate-200 dark:border-white/10 bg-transparent" />
    );
  }

  return (
    <button
      onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
      title={resolvedTheme === 'dark' ? 'Переключить на светлую тему' : 'Переключить на тёмную тему'}
      className="
        w-8 h-8 rounded-lg flex items-center justify-center
        border border-slate-200 dark:border-white/10
        bg-white dark:bg-white/5
        text-slate-500 dark:text-slate-400
        hover:bg-slate-50 dark:hover:bg-white/10
        hover:text-slate-700 dark:hover:text-slate-200
        transition-all duration-150
        shadow-sm dark:shadow-none
      "
    >
      {resolvedTheme === 'dark'
        ? <Sun size={14} className="text-amber-400" />
        : <Moon size={14} />
      }
    </button>
  );
}

// ─── Workspace Layout ─────────────────────────────────────────────────────────

function AppLayout() {
  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#0a0e18] transition-colors duration-200">

      {/* Dot grid overlay */}
      <div
        className="fixed inset-0 pointer-events-none dark:hidden"
        style={{
          backgroundImage: 'radial-gradient(circle, #94a3b8 1px, transparent 1px)',
          backgroundSize: '28px 28px',
          opacity: 0.3,
        }}
      />
      <div
        className="fixed inset-0 pointer-events-none hidden dark:block"
        style={{
          backgroundImage: 'radial-gradient(circle, #1e293b 1px, transparent 1px)',
          backgroundSize: '28px 28px',
          opacity: 0.8,
        }}
      />

      {/* ── Top bar ── */}
      <header className="
        relative z-10 h-12
        flex items-center justify-between px-6
        bg-white/90 dark:bg-[#0d1117]/95
        backdrop-blur-sm
        border-b border-slate-200 dark:border-[#21262d]
        shadow-sm dark:shadow-none
      ">
        {/* Left: brand */}
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-cyan-500/15 flex items-center justify-center">
            <Shield size={13} className="text-cyan-600 dark:text-cyan-400" />
          </div>
          <span className="text-sm text-slate-700 dark:text-slate-200">Crawler Prototype</span>
        </div>

        {/* Right: theme toggle only */}
        <ThemeToggle />
      </header>

      {/* ── Workspace ── */}
      <main className="relative z-10 flex items-center justify-center min-h-[calc(100vh-3rem)] p-6">
        <CrawlerWidget />
      </main>
    </div>
  );
}

// ─── App Root ─────────────────────────────────────────────────────────────────

export default function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" disableTransitionOnChange>
      <AppLayout />
    </ThemeProvider>
  );
}