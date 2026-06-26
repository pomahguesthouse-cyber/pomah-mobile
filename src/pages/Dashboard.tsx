import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Users, 
  Wallet, 
  DoorOpen, 
  DoorClosed, 
  Plus, 
  Sparkles, 
  CheckSquare, 
  BarChart3, 
  AlertCircle,
  Clock
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatDistanceToNow } from 'date-fns';

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.05 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    occupancy: '0%',
    revenue: 'Rp 0',
    checkIns: 0,
    checkOuts: 0
  });
  const [recentActivity, setRecentActivity] = useState<any[]>([]);

  const fetchDashboardData = async () => {
    try {
      // Fetch today's date string YYYY-MM-DD
      const today = new Date().toISOString().split('T')[0];
      
      // Fetch rooms count
      const { count: roomsCount } = await supabase
        .from('rooms')
        .select('*', { count: 'exact', head: true });

      // Fetch active bookings for today
      const { data: bookings } = await supabase
        .from('bookings')
        .select('status, total_amount, paid_amount, check_in, check_out, created_at, reference_code, guests(full_name)');

      if (bookings && roomsCount) {
        // Calculate Occupancy (checked in today)
        const occupied = bookings.filter(b => b.status === 'checked_in' || (b.check_in <= today && b.check_out > today && b.status !== 'cancelled')).length;
        const occPercent = Math.round((occupied / roomsCount) * 100);

        // Calculate Revenue (total paid)
        const totalRev = bookings.reduce((sum, b) => sum + (b.paid_amount || 0), 0);
        const formattedRev = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(totalRev);

        // Check-ins / Check-outs today
        const checkInsToday = bookings.filter(b => b.check_in === today).length;
        const checkOutsToday = bookings.filter(b => b.check_out === today).length;

        setStats({
          occupancy: `${occPercent}%`,
          revenue: formattedRev,
          checkIns: checkInsToday,
          checkOuts: checkOutsToday
        });

        // Set recent activity (last 3 bookings)
        const sortedBookings = [...bookings].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 3);
        setRecentActivity(sortedBookings);
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    }
  };

  useEffect(() => {
    fetchDashboardData();

    // Subscribe to realtime changes
    const channel = supabase
      .channel('dashboard_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        fetchDashboardData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms' }, () => {
        fetchDashboardData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <motion.div 
      className="p-4 space-y-6 pb-20"
      initial="hidden"
      animate="show"
      variants={containerVariants as any}
    >
      {/* Header section */}
      <motion.div variants={itemVariants as any} className="space-y-1 mt-2">
        <h2 className="text-2xl font-bold tracking-tight text-zinc-50">Overview</h2>
        <p className="text-sm text-zinc-400">Pomah Guesthouse Manager OS</p>
      </motion.div>

      {/* Google Search Console - Top Queries */}
      <motion.div variants={itemVariants as any}>
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 shadow-lg shadow-zinc-950/50 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-zinc-100 text-sm">Top Penelusuran (Queries)</h3>
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded">Search Console</div>
          </div>
          <div className="overflow-x-auto -mx-4 px-4 pb-2 scrollbar-hide">
            <table className="w-full text-left border-collapse min-w-[500px]">
              <thead>
                <tr className="border-b border-zinc-800">
                  <th className="py-2 pr-4 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Query</th>
                  <th className="py-2 px-2 text-[10px] font-bold text-zinc-500 uppercase tracking-wider text-right">Clicks</th>
                  <th className="py-2 px-2 text-[10px] font-bold text-zinc-500 uppercase tracking-wider text-right">Impressions</th>
                  <th className="py-2 px-2 text-[10px] font-bold text-zinc-500 uppercase tracking-wider text-right">CTR</th>
                  <th className="py-2 pl-4 text-[10px] font-bold text-zinc-500 uppercase tracking-wider text-right">Avg. Position</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/50">
                {[
                  { query: 'guesthouse keluarga semarang', clicks: 45, imp: 450, ctr: '10%', pos: 3 },
                  { query: 'hotel dekat unnes semarang', clicks: 19, imp: 2400, ctr: '0.79%', pos: 18 },
                  { query: 'penginapan murah di gunungpati', clicks: 17, imp: 850, ctr: '2%', pos: 6 },
                  { query: 'guesthouse semarang dekat unnes', clicks: 10, imp: 1200, ctr: '0.83%', pos: 12 },
                  { query: 'sewa kamar harian semarang', clicks: 2, imp: 1600, ctr: '0.13%', pos: 22 },
                ].map((row, i) => (
                  <tr key={i} className="hover:bg-zinc-800/20 transition-colors">
                    <td className="py-3 pr-4 text-xs font-medium text-zinc-200">{row.query}</td>
                    <td className="py-3 px-2 text-xs text-zinc-400 font-medium text-right">{row.clicks}</td>
                    <td className="py-3 px-2 text-xs text-zinc-400 font-medium text-right">{row.imp}</td>
                    <td className="py-3 px-2 text-xs text-zinc-400 font-medium text-right">{row.ctr}</td>
                    <td className="py-3 pl-4 text-xs text-emerald-400 font-bold text-right">{row.pos}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </motion.div>

      {/* KPI Grid */}
      <motion.div variants={itemVariants as any} className="grid grid-cols-2 gap-3">
        <KPICard 
          title="Occupancy" 
          value={stats.occupancy} 
          icon={<Users className="w-4 h-4 text-zinc-400" />} 
        />
        <KPICard 
          title="Total Revenue" 
          value={stats.revenue} 
          icon={<Wallet className="w-4 h-4 text-zinc-400" />} 
        />
        <KPICard 
          title="Today Check-ins" 
          value={stats.checkIns} 
          highlight="text-emerald-400" 
          icon={<DoorOpen className="w-4 h-4 text-zinc-400" />} 
        />
        <KPICard 
          title="Today Check-outs" 
          value={stats.checkOuts} 
          highlight="text-orange-400" 
          icon={<DoorClosed className="w-4 h-4 text-zinc-400" />} 
        />
      </motion.div>

      {/* Quick Actions */}
      <motion.div variants={itemVariants as any} className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">Quick Actions</h3>
        <div className="flex overflow-x-auto gap-3 pb-2 -mx-4 px-4 snap-x hide-scrollbar">
          <ActionButton onClick={() => navigate('/bookings', { state: { action: 'new_booking' } })} icon={<Plus />} label="Add Booking" bg="bg-zinc-800" />
          <ActionButton onClick={() => navigate('/copilot')} icon={<Sparkles />} label="AI Copilot" bg="bg-emerald-600" text="text-white" />
          <ActionButton icon={<CheckSquare />} label="Assign Task" bg="bg-zinc-800" />
          <ActionButton icon={<BarChart3 />} label="Finance" bg="bg-zinc-800" />
          <ActionButton icon={<AlertCircle />} label="Issues" bg="bg-zinc-800" />
        </div>
      </motion.div>

      {/* Activity Feed */}
      <motion.div variants={itemVariants as any} className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">Recent Bookings</h3>
          <button className="text-xs font-medium text-emerald-500 hover:text-emerald-400">View all</button>
        </div>
        
        <div className="bg-zinc-900 border border-zinc-800/50 rounded-2xl overflow-hidden shadow-md">
          {recentActivity.length > 0 ? recentActivity.map((activity, idx) => (
            <ActivityItem 
              key={activity.reference_code || idx}
              title={`Booking ${activity.reference_code ? '#' + activity.reference_code : ''}`} 
              desc={`Guest: ${activity.guests?.full_name || 'Unknown'}`} 
              time={formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })} 
              icon={<Wallet className="w-4 h-4 text-emerald-400" />}
              isLast={idx === recentActivity.length - 1}
            />
          )) : (
            <div className="p-4 text-sm text-zinc-500 text-center">No recent bookings found.</div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

// Subcomponents

function KPICard({ title, value, highlight, icon }: any) {
  return (
    <div className="bg-zinc-900/80 border border-zinc-800/80 rounded-2xl p-4 flex flex-col gap-3 shadow-sm relative overflow-hidden group hover:border-zinc-700 transition-colors">
      <div className="flex justify-between items-center">
        <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">{title}</span>
        {icon}
      </div>
      <div className="flex items-end justify-between">
        <span className={`text-xl font-bold tracking-tight ${highlight || 'text-zinc-50'}`}>{value}</span>
      </div>
    </div>
  );
}

function ActionButton({ icon, label, bg, text, onClick }: any) {
  return (
    <button onClick={onClick} className="flex flex-col items-center justify-center gap-2 snap-start flex-shrink-0 active:scale-95 transition-transform">
      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm ${bg} ${text || 'text-zinc-300'}`}>
        {icon}
      </div>
      <span className="text-[11px] font-medium text-zinc-400">{label}</span>
    </button>
  );
}

function ActivityItem({ title, desc, time, icon, isLast }: any) {
  return (
    <div className={`p-4 flex gap-4 ${!isLast ? 'border-b border-zinc-800/50' : ''} hover:bg-zinc-800/30 transition-colors`}>
      <div className="w-8 h-8 rounded-full bg-zinc-950 flex items-center justify-center border border-zinc-800 shrink-0">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-zinc-100 truncate">{title}</p>
        <p className="text-xs text-zinc-500 truncate mt-0.5">{desc}</p>
      </div>
      <div className="flex items-center gap-1 text-zinc-600 shrink-0">
        <Clock className="w-3 h-3" />
        <span className="text-[10px]">{time}</span>
      </div>
    </div>
  );
}
