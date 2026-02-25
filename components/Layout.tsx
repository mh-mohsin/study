
import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { 
  LayoutDashboard, 
  Calendar, 
  BarChart2, 
  FileText, 
  User, 
  LogOut, 
  Menu, 
  BookOpen
} from 'lucide-react';

interface LayoutProps {
  children?: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/login');
  };

  const navItems = [
    { name: 'ড্যাশবোর্ড', path: '/', icon: <LayoutDashboard size={20} /> },
    { name: 'ক্যালেন্ডার', path: '/calendar', icon: <Calendar size={20} /> },
    { name: 'বিষয় ভিত্তিক ইতিহাস', path: '/subject-history', icon: <BookOpen size={20} /> },
    { name: 'বিশ্লেষণ', path: '/analysis', icon: <BarChart2 size={20} /> },
    { name: 'রিপোর্ট', path: '/reports', icon: <FileText size={20} /> },
    { name: 'প্রোফাইল', path: '/profile', icon: <User size={20} /> },
  ];

  return (
    <div className="min-h-screen flex bg-slate-950 text-slate-100 overflow-hidden">
      {/* Mobile Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/70 z-40 md:hidden backdrop-blur-sm"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar - Made Sticky/Fixed and non-scrolling */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-72 bg-slate-900 border-r border-slate-800 
        transform transition-transform duration-300 ease-in-out md:translate-x-0
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        h-screen flex-shrink-0
      `}>
        <div className="flex flex-col h-full overflow-y-auto no-scrollbar">
          <div className="p-8 flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
              <BookOpen size={24} />
            </div>
            <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">স্টাডি ডায়েরি</span>
          </div>

          <nav className="flex-1 px-4 space-y-2">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setIsOpen(false)}
                className={({ isActive }) => `
                  flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all duration-200
                  ${isActive 
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20 font-medium' 
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'}
                `}
              >
                {item.icon}
                <span className="text-[15px]">{item.name}</span>
              </NavLink>
            ))}
          </nav>

          <div className="p-6 border-t border-slate-800">
            <button 
              onClick={handleLogout}
              className="flex w-full items-center gap-4 px-4 py-3 rounded-xl text-rose-400 hover:bg-rose-500/10 transition-colors"
            >
              <LogOut size={20} />
              <span className="text-[15px]">লগআউট</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main content wrapper */}
      <div className="flex-1 flex flex-col min-w-0 md:ml-72 h-screen overflow-hidden">
        <header className="h-20 border-b border-slate-800 bg-slate-900/50 backdrop-blur-md flex items-center justify-between px-6 md:px-10 flex-shrink-0 sticky top-0 z-30">
          <button 
            className="md:hidden text-slate-400"
            onClick={() => setIsOpen(true)}
          >
            <Menu size={24} />
          </button>
          <div className="hidden md:block">
             <h2 className="text-sm font-medium text-slate-500 uppercase tracking-widest">আমার পড়াশোনা</h2>
          </div>
          <div className="flex items-center gap-4">
             <div className="text-right hidden sm:block">
                <p className="text-sm font-semibold text-slate-200 leading-tight">{auth.currentUser?.displayName}</p>
                <p className="text-[11px] text-slate-500">অনলাইন</p>
             </div>
             <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold shadow-lg">
               {auth.currentUser?.displayName?.charAt(0) || 'U'}
             </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 md:p-10 bg-slate-950">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Layout;
