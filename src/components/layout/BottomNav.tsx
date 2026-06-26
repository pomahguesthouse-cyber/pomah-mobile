import { NavLink } from 'react-router-dom';
import { Home, CalendarDays, Sparkles, CheckSquare, MessageSquare } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: (string | undefined | null | false)[]) {
  return twMerge(clsx(inputs));
}

export default function BottomNav() {
  const links = [
    { to: '/', icon: Home, label: 'Home' },
    { to: '/bookings', icon: CalendarDays, label: 'Bookings' },
    { to: '/ai-copilot', icon: Sparkles, label: 'AI' },
    { to: '/whatsapp', icon: MessageSquare, label: 'WhatsApp' },
    { to: '/settings', icon: CheckSquare, label: 'Settings' },
  ];

  return (
    <nav className="flex items-center justify-around px-2 py-2 border-t border-zinc-800 bg-zinc-950/90 backdrop-blur-lg pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      {links.map((link) => {
        const Icon = link.icon;
        return (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === '/'}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center w-16 py-1 gap-1 rounded-xl transition-all active:scale-95',
                isActive
                  ? 'text-emerald-500'
                  : 'text-zinc-500 hover:text-zinc-300'
              )
            }
          >
            {({ isActive }) => (
              <>
                <div
                  className={cn(
                    'p-1.5 rounded-full transition-colors',
                    isActive ? 'bg-emerald-500/10' : 'bg-transparent'
                  )}
                >
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.5 : 2} />
                </div>
                <span className="text-[10px] font-medium tracking-wide">
                  {link.label}
                </span>
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
