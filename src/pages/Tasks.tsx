import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Circle, AlertTriangle, Wrench, Clock, Image as ImageIcon } from 'lucide-react';

const mockTasks = [
  { id: 1, title: 'Clean Room 102', assignee: 'Siti', status: 'pending', type: 'housekeeping' },
  { id: 2, title: 'Restock amenities on 2nd floor', assignee: 'Siti', status: 'completed', type: 'housekeeping' },
];

const mockMaintenance = [
  { id: 101, title: 'AC Leaking Room 204', priority: 'high', status: 'pending', time: '2h ago' },
  { id: 102, title: 'Broken Shower Handle Room 105', priority: 'medium', status: 'in-progress', time: '5h ago' },
];

export default function Tasks() {
  const [activeTab, setActiveTab] = useState('tasks');
  const [tasks, setTasks] = useState(mockTasks);

  const toggleTask = (id: number) => {
    setTasks(tasks.map(t => t.id === id ? { ...t, status: t.status === 'pending' ? 'completed' : 'pending' } : t));
  };

  return (
    <div className="flex flex-col h-full bg-background relative">
      <div className="p-4 space-y-4 shrink-0 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-10 border-b border-zinc-800/50">
        <h2 className="text-2xl font-bold tracking-tight text-zinc-50">Operations</h2>
        
        {/* Tabs */}
        <div className="flex p-1 bg-zinc-900 border border-zinc-800 rounded-xl relative">
          <button 
            onClick={() => setActiveTab('tasks')}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors relative z-10 ${activeTab === 'tasks' ? 'text-zinc-50' : 'text-zinc-400'}`}
          >
            Staff Tasks
          </button>
          <button 
            onClick={() => setActiveTab('maintenance')}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors relative z-10 ${activeTab === 'maintenance' ? 'text-zinc-50' : 'text-zinc-400'}`}
          >
            Maintenance
          </button>
          {/* Animated Tab Indicator */}
          <div 
            className={`absolute top-1 bottom-1 w-[calc(50%-4px)] bg-zinc-800 rounded-lg transition-transform duration-300 ease-out`}
            style={{ transform: activeTab === 'maintenance' ? 'translateX(calc(100% + 4px))' : 'translateX(0)' }}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 pb-24">
        <AnimatePresence mode="wait">
          {activeTab === 'tasks' ? (
            <motion.div
              key="tasks"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              className="space-y-3"
            >
              <button className="w-full py-3 border border-dashed border-zinc-700 text-zinc-400 rounded-xl text-sm font-medium hover:bg-zinc-900 transition-colors mb-2">
                + Assign New Task
              </button>
              
              {tasks.map((task) => (
                <div key={task.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex items-center gap-4">
                  <button onClick={() => toggleTask(task.id)} className="shrink-0 active:scale-90 transition-transform">
                    {task.status === 'completed' ? (
                      <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                    ) : (
                      <Circle className="w-6 h-6 text-zinc-600" />
                    )}
                  </button>
                  <div className="flex-1">
                    <p className={`font-medium transition-colors ${task.status === 'completed' ? 'text-zinc-500 line-through' : 'text-zinc-100'}`}>
                      {task.title}
                    </p>
                    <p className="text-xs text-zinc-500 mt-1">Assigned to: {task.assignee}</p>
                  </div>
                </div>
              ))}
            </motion.div>
          ) : (
            <motion.div
              key="maintenance"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className="space-y-3"
            >
              <button className="w-full py-3 border border-dashed border-zinc-700 text-zinc-400 rounded-xl text-sm font-medium hover:bg-zinc-900 transition-colors mb-2">
                + Report Issue
              </button>
              
              {mockMaintenance.map((issue) => (
                <div key={issue.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-3">
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2">
                      <div className={`p-1.5 rounded-md ${issue.priority === 'high' ? 'bg-red-500/10 text-red-400' : 'bg-orange-500/10 text-orange-400'}`}>
                        {issue.priority === 'high' ? <AlertTriangle className="w-4 h-4" /> : <Wrench className="w-4 h-4" />}
                      </div>
                      <p className="font-semibold text-zinc-100 text-sm leading-tight">{issue.title}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between mt-2 pt-3 border-t border-zinc-800/50">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 text-[10px] text-zinc-500 uppercase font-bold tracking-wider">
                        <Circle className={`w-2.5 h-2.5 ${issue.status === 'pending' ? 'fill-orange-500 text-orange-500' : 'fill-blue-500 text-blue-500'}`} />
                        {issue.status.replace('-', ' ')}
                      </span>
                      <span className="flex items-center gap-1 text-[10px] text-zinc-500">
                        <Clock className="w-3 h-3" />
                        {issue.time}
                      </span>
                    </div>
                    <button className="p-1.5 bg-zinc-800 rounded-md text-zinc-400 hover:text-zinc-300">
                      <ImageIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
