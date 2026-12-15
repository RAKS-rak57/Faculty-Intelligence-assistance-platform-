import React, { useState, useEffect } from 'react';
import axios from 'axios';
import AppLayout from '../components/AppLayout';
import { Users, Plus, Trash2, CheckCircle, Clock, Circle, AlertCircle, Calendar } from 'lucide-react';

const STATUS_CONFIG = {
  todo:        { label: 'To Do',       icon: Circle,       color: 'text-gray-400',   bg: 'bg-gray-500/10 border-gray-500/20' },
  in_progress: { label: 'In Progress', icon: Clock,        color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/20' },
  done:        { label: 'Done',        icon: CheckCircle,  color: 'text-emerald-400',bg: 'bg-emerald-500/10 border-emerald-500/20' },
};

const TeamWorkspace = () => {
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [newTitle, setNewTitle] = useState('');
  const [newAssignedTo, setNewAssignedTo] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [adding, setAdding] = useState(false);

  const fetchData = async () => {
    try {
      const projRes = await axios.get('/api/projects');
      if (projRes.data.data?.length > 0) {
        const proj = projRes.data.data[0];
        setProject(proj);
        const taskRes = await axios.get(`/api/tasks/${proj.projectId}`);
        setTasks(taskRes.data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!project) return;
    setAdding(true);
    try {
      const res = await axios.post('/api/tasks', {
        projectId: project.projectId,
        title: newTitle,
        assignedTo: newAssignedTo || 'Unassigned',
        dueDate: newDueDate || null,
      });
      setTasks(prev => [...prev, res.data.data]);
      setNewTitle('');
      setNewAssignedTo('');
      setNewDueDate('');
    } catch (err) {
      console.error(err);
    } finally {
      setAdding(false);
    }
  };

  const cycleStatus = async (task) => {
    const order = ['todo', 'in_progress', 'done'];
    const nextStatus = order[(order.indexOf(task.status) + 1) % order.length];
    try {
      const res = await axios.patch(`/api/tasks/${task.taskId}`, { status: nextStatus });
      setTasks(prev => prev.map(t => t.taskId === task.taskId ? res.data.data : t));
    } catch (err) { console.error(err); }
  };

  const deleteTask = async (taskId) => {
    try {
      await axios.delete(`/api/tasks/${taskId}`);
      setTasks(prev => prev.filter(t => t.taskId !== taskId));
    } catch (err) { console.error(err); }
  };

  const total = tasks.length;
  const done = tasks.filter(t => t.status === 'done').length;
  const inProgress = tasks.filter(t => t.status === 'in_progress').length;
  const progress = total > 0 ? Math.round((done / total) * 100) : 0;

  if (loading) return (
    <AppLayout>
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-indigo-500" />
      </div>
    </AppLayout>
  );

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-8 max-w-5xl mx-auto">
        {/* Page Header */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Users className="text-indigo-400" size={26} /> Team Task Workspace
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            {project ? `Project: ${project.title}` : 'No active project. Please create one from the Dashboard.'}
          </p>
        </div>

        {!project ? (
          <div className="glass-container rounded-2xl p-8 text-center text-gray-500">
            <AlertCircle className="mx-auto mb-3 text-yellow-500" size={32} />
            <p>Initialize a project from the Dashboard first.</p>
          </div>
        ) : (
          <>
            {/* Progress Overview */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Total Tasks',   value: total,      color: 'text-white' },
                { label: 'In Progress',   value: inProgress, color: 'text-yellow-400' },
                { label: 'Completed',     value: done,       color: 'text-emerald-400' },
                { label: 'Completion %',  value: `${progress}%`, color: 'text-indigo-400' },
              ].map(({ label, value, color }) => (
                <div key={label} className="glass-container rounded-xl p-4 border border-slate-800">
                  <p className="text-xs text-gray-500 font-medium">{label}</p>
                  <p className={`text-3xl font-extrabold mt-1 ${color}`}>{value}</p>
                </div>
              ))}
            </div>

            {/* Progress Bar */}
            <div className="glass-container rounded-xl p-4 border border-slate-800">
              <div className="flex justify-between text-xs text-gray-400 mb-2">
                <span>Overall Completion</span>
                <span className="font-semibold text-white">{progress}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full transition-all duration-700"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            {/* Add Task Form */}
            <div className="glass-container rounded-2xl p-6 border border-slate-800">
              <h2 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
                <Plus size={16} className="text-indigo-400" /> Add New Task
              </h2>
              <form onSubmit={handleAddTask} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div className="sm:col-span-2">
                  <label className="text-xs text-gray-500 mb-1 block uppercase tracking-wide">Task Title</label>
                  <input
                    required
                    type="text"
                    value={newTitle}
                    onChange={e => setNewTitle(e.target.value)}
                    placeholder="e.g. Design database schema"
                    className="w-full px-3 py-2.5 rounded-xl glass-input text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block uppercase tracking-wide">Assigned To</label>
                  <input
                    type="text"
                    value={newAssignedTo}
                    onChange={e => setNewAssignedTo(e.target.value)}
                    placeholder="Team member name"
                    className="w-full px-3 py-2.5 rounded-xl glass-input text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block uppercase tracking-wide">Due Date</label>
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={e => setNewDueDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl glass-input text-sm"
                  />
                </div>
                <div className="sm:col-span-4">
                  <button
                    type="submit"
                    disabled={adding}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-xl transition-all disabled:opacity-50"
                  >
                    {adding ? 'Adding...' : 'Add Task'}
                  </button>
                </div>
              </form>
            </div>

            {/* Task Columns */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {['todo', 'in_progress', 'done'].map(status => {
                const cfg = STATUS_CONFIG[status];
                const StatusIcon = cfg.icon;
                const filtered = tasks.filter(t => t.status === status);
                return (
                  <div key={status} className={`glass-container rounded-2xl p-4 border ${cfg.bg} space-y-3`}>
                    <div className="flex items-center gap-2 mb-4">
                      <StatusIcon size={16} className={cfg.color} />
                      <h3 className={`text-sm font-bold ${cfg.color}`}>{cfg.label}</h3>
                      <span className="ml-auto text-xs bg-slate-800 text-gray-400 px-2 py-0.5 rounded-full">
                        {filtered.length}
                      </span>
                    </div>

                    {filtered.length === 0 && (
                      <p className="text-xs text-gray-600 text-center py-4">No tasks here.</p>
                    )}

                    {filtered.map(task => (
                      <div
                        key={task.taskId}
                        className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 space-y-2 hover:border-slate-700 transition-all"
                      >
                        <p className="text-xs font-semibold text-white leading-tight">{task.title}</p>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-gray-500">
                            👤 {task.assignedTo}
                          </span>
                          {task.dueDate && (
                            <span className="text-[10px] text-gray-500 flex items-center gap-1">
                              <Calendar size={9} /> {task.dueDate}
                            </span>
                          )}
                        </div>
                        <div className="flex gap-2 pt-1">
                          <button
                            onClick={() => cycleStatus(task)}
                            className="flex-1 text-[10px] py-1 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white rounded-lg border border-indigo-500/20 transition-all font-semibold"
                          >
                            Next Status →
                          </button>
                          <button
                            onClick={() => deleteTask(task.taskId)}
                            className="p-1 bg-red-950/20 hover:bg-red-950/60 text-red-500 rounded-lg border border-red-500/10 transition-all"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
};

export default TeamWorkspace;
