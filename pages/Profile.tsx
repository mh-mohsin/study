
import React, { useState, useEffect, useMemo } from 'react';
import { auth } from '../firebase';
import { getUserProfile, updateUserGoal, getAllSessions } from '../services/dbService';
import { UserProfile, StudySession } from '../types';
import { formatDurationBn } from './Dashboard';
import { format } from 'date-fns';
import { Mail, Calendar, Target, Award, Clock, BookOpen, Hash, Layers } from 'lucide-react';

const Profile: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [goalHours, setGoalHours] = useState<number>(2);
  const [goalMinutes, setGoalMinutes] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!auth.currentUser) return;
      setLoading(true);
      try {
        const [p, s] = await Promise.all([
          getUserProfile(auth.currentUser.uid),
          getAllSessions(auth.currentUser.uid)
        ]);
        
        if (p) {
          setProfile(p);
          setGoalHours(Math.floor(p.dailyGoal / 60));
          setGoalMinutes(p.dailyGoal % 60);
        }
        if (s) {
          setSessions(s);
        }
      } catch (err) {
        console.error("Error fetching profile data:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const stats = useMemo(() => {
    const totalTime = sessions.reduce((acc, s) => acc + s.duration, 0);
    const totalDays = new Set(sessions.map(s => s.date)).size;
    const totalSubjects = new Set(sessions.map(s => s.subject)).size;
    const totalTopics = new Set(sessions.map(s => s.topic)).size;
    const totalSessions = sessions.length;

    return {
      totalTime,
      totalDays,
      totalSubjects,
      totalTopics,
      totalSessions
    };
  }, [sessions]);

  const handleUpdateGoal = async () => {
    if (!auth.currentUser) return;
    const totalMinutes = (goalHours * 60) + goalMinutes;
    if (totalMinutes <= 0) {
      alert("অনুগ্রহ করে সঠিক সময় দিন");
      return;
    }
    setSaving(true);
    try {
      await updateUserGoal(auth.currentUser.uid, totalMinutes);
      setProfile(p => p ? { ...p, dailyGoal: totalMinutes } : null);
      alert("লক্ষ্য আপডেট হয়েছে!");
    } catch (err) {
      console.error("Error updating goal:", err);
      alert("আপডেট করতে সমস্যা হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
      <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">লোড হচ্ছে...</p>
    </div>
  );

  if (!profile) return <div className="p-8 text-center text-slate-500 font-bold">প্রোফাইল পাওয়া যায়নি</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-fadeIn pb-20 px-4 sm:px-0">
      {/* Profile Header */}
      <div className="flex flex-col md:flex-row items-center gap-8 p-8 sm:p-10 bg-slate-900/50 border border-slate-800 rounded-[2.5rem] shadow-2xl backdrop-blur-md">
        <div className="w-24 h-24 sm:w-32 sm:h-32 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-[2rem] flex items-center justify-center text-white text-4xl sm:text-5xl font-black shadow-2xl shadow-indigo-500/20">
          {profile.name.charAt(0)}
        </div>
        <div className="text-center md:text-left">
          <h1 className="text-3xl sm:text-4xl font-black text-white mb-3">{profile.name}</h1>
          <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-6 text-slate-400 font-medium">
            <span className="flex items-center gap-2 bg-slate-800/50 px-4 py-1.5 rounded-full text-xs sm:text-sm border border-slate-700/50">
              <Mail size={14} className="text-indigo-400" /> {profile.email}
            </span>
            <span className="flex items-center gap-2 bg-slate-800/50 px-4 py-1.5 rounded-full text-xs sm:text-sm border border-slate-700/50">
              <Calendar size={14} className="text-purple-400" /> সদস্য হয়েছেন: {format(profile.createdAt, 'MMM yyyy')}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Goal Setting */}
        <div className="lg:col-span-1 bg-slate-900/50 p-8 rounded-[2.5rem] border border-slate-800 shadow-2xl flex flex-col">
          <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-8 flex items-center gap-2">
            <Target className="text-indigo-400" size={16} /> দৈনিক লক্ষ্য
          </h3>
          <div className="space-y-8 flex-1">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">ঘণ্টা</label>
                <input 
                  type="number" 
                  min="0"
                  max="24"
                  value={goalHours}
                  onChange={e => setGoalHours(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-full px-5 py-4 rounded-2xl border border-slate-800 bg-slate-950 text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-center font-black text-xl"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">মিনিট</label>
                <input 
                  type="number" 
                  min="0"
                  max="59"
                  value={goalMinutes}
                  onChange={e => setGoalMinutes(Math.min(59, Math.max(0, parseInt(e.target.value) || 0)))}
                  className="w-full px-5 py-4 rounded-2xl border border-slate-800 bg-slate-950 text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-center font-black text-xl"
                />
              </div>
            </div>
            
            <button 
              onClick={handleUpdateGoal}
              disabled={saving}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all shadow-xl shadow-indigo-600/20 disabled:opacity-50"
            >
              {saving ? 'আপডেট হচ্ছে...' : 'লক্ষ্য আপডেট করুন'}
            </button>
            
            <div className="p-4 bg-indigo-500/5 border border-indigo-500/10 rounded-2xl">
              <p className="text-[10px] text-indigo-300/60 leading-relaxed font-medium text-center">
                আপনার প্রতিদিনের পড়ার লক্ষ্য সেট করুন। এটি আপনাকে আপনার অগ্রগতি ট্র্যাক করতে সাহায্য করবে।
              </p>
            </div>
          </div>
        </div>

        {/* Milestones & Stats */}
        <div className="lg:col-span-2 bg-slate-900/50 p-8 rounded-[2.5rem] border border-slate-800 shadow-2xl">
           <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-8 flex items-center gap-2">
            <Award className="text-yellow-400" size={16} /> অর্জিত মাইলস্টোন ও পরিসংখ্যান
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <StatCard 
              label="মোট পড়ার সময়" 
              value={formatDurationBn(stats.totalTime)} 
              icon={<Clock size={20} className="text-blue-400" />} 
              subLabel="সর্বমোট অর্জিত সময়"
            />
            <StatCard 
              label="মোট পড়ার দিন" 
              value={`${stats.totalDays} দিন`} 
              icon={<Calendar size={20} className="text-purple-400" />} 
              subLabel="রেকর্ডকৃত দিন সংখ্যা"
            />
            <StatCard 
              label="মোট বিষয়" 
              value={`${stats.totalSubjects}টি`} 
              icon={<BookOpen size={20} className="text-emerald-400" />} 
              subLabel="পঠিত বিভিন্ন বিষয়"
            />
            <StatCard 
              label="মোট টপিক" 
              value={`${stats.totalTopics}টি`} 
              icon={<Hash size={20} className="text-orange-400" />} 
              subLabel="সম্পন্নকৃত টপিক"
            />
            <StatCard 
              label="মোট সেশন" 
              value={`${stats.totalSessions}টি`} 
              icon={<Layers size={20} className="text-rose-400" />} 
              subLabel="মোট স্টাডি সেশন"
            />
            <StatCard 
              label="বর্তমান স্ট্রিক" 
              value={`${profile.streak} দিন`} 
              icon={<Award size={20} className="text-indigo-400" />} 
              subLabel="টানা পড়ার রেকর্ড"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ label, value, icon, subLabel }: { label: string, value: string, icon: React.ReactNode, subLabel: string }) => (
  <div className="p-6 bg-slate-950/40 border border-slate-800/50 rounded-3xl group hover:border-indigo-500/20 transition-all">
    <div className="flex items-center gap-4 mb-3">
      <div className="p-3 bg-slate-900 rounded-2xl group-hover:scale-110 transition-transform">
        {icon}
      </div>
      <div>
        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{label}</p>
        <p className="text-xl font-black text-slate-100">{value}</p>
      </div>
    </div>
    <p className="text-[9px] text-slate-600 font-bold uppercase tracking-wider">{subLabel}</p>
  </div>
);

export default Profile;
