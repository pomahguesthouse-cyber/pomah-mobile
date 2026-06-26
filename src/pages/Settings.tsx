import { useState, useEffect } from 'react';
import { LogOut, User, Bell, Shield, Sun, MonitorSmartphone, Bot } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useTheme } from '../hooks/useTheme';

export default function Settings() {
  const { isLightMode, toggleTheme } = useTheme();
  const [email, setEmail] = useState('admin@pomah.com');
  const [apiKey, setApiKey] = useState(localStorage.getItem('gemini_api_key') || '');

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user?.email) setEmail(user.email);
    });
  }, []);

  const handleApiKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setApiKey(val);
    localStorage.setItem('gemini_api_key', val);
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="flex flex-col h-full bg-background relative overflow-y-auto pb-24">
      <div className="p-4 shrink-0 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-10 border-b border-zinc-800/50">
        <h2 className="text-2xl font-bold tracking-tight text-zinc-50">Settings</h2>
      </div>

      <div className="p-4 space-y-6">
        {/* Profile Card */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center text-white text-xl font-bold shadow-lg shadow-emerald-900/20">
            SA
          </div>
          <div>
            <h3 className="font-bold text-zinc-100 text-lg">Super Admin</h3>
            <p className="text-sm text-zinc-400">{email}</p>
            <div className="mt-1 px-2 py-0.5 bg-zinc-800 text-[10px] uppercase font-bold tracking-wider rounded border border-zinc-700 inline-block text-zinc-300">
              Owner
            </div>
          </div>
        </div>

        {/* Setting Groups */}
        <div className="space-y-4">
          <SettingGroup title="Preferences">
            <SettingRow icon={<Bell />} label="Push Notifications" type="toggle" isActive={true} />
            <SettingRow icon={<Sun />} label="Tema Terang (Light Mode)" type="toggle" isActive={isLightMode} onClick={toggleTheme} />
            <SettingRow icon={<MonitorSmartphone />} label="Install App (PWA)" type="button" value="Install" />
          </SettingGroup>

          <SettingGroup title="AI Copilot">
            <SettingRow 
              icon={<Bot />} 
              label="Gemini API Key" 
              type="input" 
              value={apiKey} 
              onChange={handleApiKeyChange}
              placeholder="Paste your API Key here"
            />
          </SettingGroup>

          <SettingGroup title="Account & Security">
            <SettingRow icon={<User />} label="Edit Profile" type="link" />
            <SettingRow icon={<Shield />} label="Change Password" type="link" />
          </SettingGroup>

          <SettingGroup title="System">
            <SettingRow icon={<LogOut />} label="Sign Out" type="button" danger={true} onClick={handleSignOut} />
          </SettingGroup>
        </div>
      </div>
    </div>
  );
}

function SettingGroup({ title, children }: { title: string, children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 ml-1">{title}</h4>
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden divide-y divide-zinc-800/50">
        {children}
      </div>
    </div>
  );
}

function SettingRow({ icon, label, type, isActive, value, danger, onClick }: any) {
  return (
    <div className="flex items-center justify-between p-4 hover:bg-zinc-800/30 transition-colors cursor-pointer" onClick={onClick}>
      <div className="flex items-center gap-3">
        <div className={`text-zinc-400 ${danger ? 'text-red-400' : ''}`}>
          {icon}
        </div>
        <span className={`text-sm font-medium ${danger ? 'text-red-400' : 'text-zinc-200'}`}>{label}</span>
      </div>
      
      {type === 'toggle' && (
        <div className={`w-11 h-6 rounded-full p-1 transition-colors ${isActive ? 'bg-emerald-500' : 'bg-zinc-700'}`}>
          <div className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${isActive ? 'translate-x-5' : 'translate-x-0'}`} />
        </div>
      )}
      
      {type === 'button' && value && (
        <span className="text-xs font-semibold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-md">
          {value}
        </span>
      )}

      {type === 'input' && (
        <input 
          type="password"
          value={value}
          onChange={arguments[0].onChange}
          placeholder={arguments[0].placeholder}
          className="bg-zinc-950/50 border border-zinc-800 rounded-md px-3 py-1.5 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500 w-40 text-right"
          onClick={(e) => e.stopPropagation()}
        />
      )}
      
      {type === 'link' && (
        <span className="text-zinc-600">→</span>
      )}
    </div>
  );
}
