import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard, UploadCloud, Mic2, Users, Settings,
  BarChart3, GitMerge, BookOpen, ChevronLeft, ChevronRight,
  LogOut, GraduationCap
} from 'lucide-react';

const studentNavItems = [
  { label: 'Dashboard',         path: '/dashboard',    icon: LayoutDashboard },
  { label: 'Team Workspace',    path: '/team',         icon: Users },
  { label: 'Viva Simulator',    path: '/viva',         icon: Mic2 },
  { label: 'Peer Review',       path: '/peer-review',  icon: BookOpen },
];

const facultyNavItems = [
  { label: 'Dashboard',         path: '/dashboard',    icon: BarChart3 },
  { label: 'Rubric Settings',   path: '/rubric',       icon: Settings },
  { label: 'Peer Review',       path: '/peer-review',  icon: BookOpen },
  { label: 'OBE Accreditation', path: '/accreditation',icon: GitMerge },
];

const Sidebar = () => {
  const { role, userProfile, logout } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const navItems = (role === 'faculty' || role === 'admin') ? facultyNavItems : studentNavItems;

  return (
    <aside
      className={`flex flex-col h-screen sticky top-0 glass-container border-r border-white/5 transition-all duration-300 ${
        collapsed ? 'w-[70px]' : 'w-64'
      }`}
    >
      {/* Logo */}
      <div className={`flex items-center gap-3 p-5 border-b border-white/5 ${collapsed ? 'justify-center' : ''}`}>
        <div className="flex-shrink-0 p-2 bg-indigo-500/15 rounded-xl border border-indigo-500/20">
          <GraduationCap size={20} className="text-indigo-400" />
        </div>
        {!collapsed && (
          <div>
            <p className="text-sm font-bold text-white leading-tight">Cloud Capstone</p>
            <p className="text-[10px] text-gray-500 capitalize">{role} Portal</p>
          </div>
        )}
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map(({ label, path, icon: Icon }) => {
          const isActive = location.pathname === path;
          return (
            <Link
              key={path}
              to={path}
              title={collapsed ? label : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group ${
                isActive
                  ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon size={18} className={`flex-shrink-0 transition-colors ${isActive ? 'text-indigo-400' : 'group-hover:text-white'}`} />
              {!collapsed && <span>{label}</span>}
              {!collapsed && isActive && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-indigo-400" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer: User + Logout */}
      <div className="p-3 border-t border-white/5">
        {!collapsed && userProfile && (
          <div className="mb-3 px-3 py-2.5 bg-white/3 rounded-xl">
            <p className="text-xs font-semibold text-white truncate">{userProfile.name}</p>
            <p className="text-[10px] text-gray-500 truncate">{userProfile.email}</p>
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            onClick={logout}
            title="Log out"
            className={`flex items-center gap-2 px-3 py-2.5 bg-white/3 hover:bg-red-950/40 hover:text-red-400 text-gray-500 rounded-xl transition-all text-xs font-medium ${collapsed ? 'w-full justify-center' : 'flex-1'}`}
          >
            <LogOut size={15} />
            {!collapsed && 'Sign Out'}
          </button>
          <button
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-2.5 bg-white/3 hover:bg-white/8 text-gray-500 hover:text-gray-300 rounded-xl transition-all flex-shrink-0"
          >
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
