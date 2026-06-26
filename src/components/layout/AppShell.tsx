import { Outlet } from 'react-router-dom';
import BottomNav from './BottomNav';
import { useAppNotifications } from '../../hooks/useAppNotifications';

export default function AppShell() {
  useAppNotifications();
  
  return (
    <div className="flex flex-col h-[100dvh] bg-background text-zinc-50 overflow-hidden">
      {/* Top Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
            <span className="text-emerald-500 font-bold text-lg">P</span>
          </div>
          <h1 className="font-semibold text-lg tracking-tight">Manager OS</h1>
        </div>
        <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-medium">
          SA
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto overscroll-contain pb-safe">
        <Outlet />
      </main>

      {/* Bottom Navigation */}
      <BottomNav />
    </div>
  );
}
