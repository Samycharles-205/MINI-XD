import React, { useState, useEffect } from 'react';
import { Bot, Shield, Activity, Zap, Users, ShieldAlert } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const DashboardCard = ({ title, icon: Icon, value, description, color }: { title: string, icon: any, value: string, description: string, color: string }) => (
  <div 
    className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl hover:border-zinc-700 transition-all duration-300 transform hover:-translate-y-1"
  >
    <div className="flex items-center justify-between mb-4">
      <div className={cn("p-2 rounded-lg", color)}>
        <Icon className="w-6 h-6 text-white" />
      </div>
      <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider">Active</span>
    </div>
    <h3 className="text-zinc-400 text-sm font-medium mb-1">{title}</h3>
    <div className="text-2xl font-bold mb-2">{value}</div>
    <p className="text-zinc-500 text-xs">{description}</p>
  </div>
);

const App = () => {
  const [status, setStatus] = useState<'online' | 'offline' | 'connecting'>('connecting');
  const [botSettings, setBotSettings] = useState({ antibot: false, antifake: false, antimention: false });
  const [botUser, setBotUser] = useState<any>(null);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const response = await fetch('/api/status');
        const data = await response.json();
        setStatus(data.status);
        setBotSettings(data.settings);
        setBotUser(data.user);
      } catch (error) {
        console.error('Failed to fetch status:', error);
        setStatus('offline');
      }
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, []);
  
  return (
    <div className="min-h-screen p-8 max-w-7xl mx-auto">
      <header className="flex items-center justify-between mb-12">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-500 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Bot className="w-7 h-7 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">MINI-XD Dashboard</h1>
            <p className="text-zinc-500 text-sm">{botUser ? `Logged in as ${botUser.id.split(':')[0]}` : 'WhatsApp Bot Control Center'}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3 bg-zinc-900 border border-zinc-800 px-4 py-2 rounded-full">
          <div className={cn("w-2 h-2 rounded-full animate-pulse", 
            status === 'online' ? "bg-emerald-500" : 
            status === 'connecting' ? "bg-amber-500" : "bg-red-500")} 
          />
          <span className="text-sm font-medium capitalize">{status}</span>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        <DashboardCard 
          title="Anti-Bot" 
          icon={Shield} 
          value={botSettings.antibot ? "Enabled" : "Disabled"} 
          description="Protecting groups from automated spam"
          color={botSettings.antibot ? "bg-blue-500" : "bg-zinc-800"}
        />
        <DashboardCard 
          title="Anti-Fake" 
          icon={ShieldAlert} 
          value={botSettings.antifake ? "Enabled" : "Disabled"} 
          description="Blocking virtual numbers (+1, +44)"
          color={botSettings.antifake ? "bg-amber-500" : "bg-zinc-800"}
        />
        <DashboardCard 
          title="Anti-Mention" 
          icon={Users} 
          value={botSettings.antimention ? "Enabled" : "Disabled"} 
          description="Preventing unauthorized @everyone tags"
          color={botSettings.antimention ? "bg-purple-500" : "bg-zinc-800"}
        />
        <DashboardCard 
          title="Uptime" 
          icon={Activity} 
          value="99.9%" 
          description="Bot is running smoothly on Cloud Run"
          color="bg-emerald-500"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-zinc-900/30 border border-zinc-800 rounded-3xl p-8">
            <h2 className="text-xl font-semibold mb-6">Bot Configuration</h2>
            <div className="space-y-6">
              <div>
                <label className="text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2 block">Bot Name</label>
                <div className="bg-zinc-950 border border-zinc-800 p-3 rounded-xl font-mono text-sm">MINI-XD BOT</div>
              </div>
              <div>
                <label className="text-xs font-mono text-zinc-500 uppercase tracking-wider mb-2 block">Newsletter JID</label>
                <div className="bg-zinc-950 border border-zinc-800 p-3 rounded-xl font-mono text-sm truncate">120363233543482067@newsletter</div>
              </div>
              <div className="pt-4">
                <button className="w-full bg-zinc-100 text-zinc-950 font-bold py-3 rounded-xl hover:bg-white transition-colors">
                  Restart Bot
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default App;
