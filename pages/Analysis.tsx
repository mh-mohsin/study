
import React, { useState, useEffect, useMemo } from 'react';
import { auth } from '../firebase';
import { getAllSessions, getUserProfile } from '../services/dbService';
import { StudySession, UserProfile } from '../types';
import { formatDurationBn } from './Dashboard';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend
} from 'recharts';
import { format, isWithinInterval, endOfDay } from 'date-fns';
import { bn } from 'date-fns/locale/bn';
import { 
  TrendingUp, BookOpen, Target, Clock, Filter, 
  Download, Award, Book, ListOrdered, Search, FileText
} from 'lucide-react';
import { jsPDF } from "jspdf";
import autoTable from 'jspdf-autotable';

type FilterType = 'week' | 'month' | '3month' | 'custom';

const formatDurationEng = (mins: number) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h} Hr ${m} Min`;
  if (h > 0) return `${h} Hr`;
  return `${m} Min`;
};

// Local date helpers to replace potentially missing module exports
const getStartOfDay = (date: Date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const subtractDays = (date: Date, days: number) => {
  const d = new Date(date);
  d.setDate(d.getDate() - days);
  return d;
};

const Analysis: React.FC = () => {
  const uid = auth.currentUser?.uid;

  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<FilterType>('week');
  const [showCustomRange, setShowCustomRange] = useState(false);
  const [customRange, setCustomRange] = useState({
    start: format(subtractDays(new Date(), 7), 'yyyy-MM-dd'),
    end: format(new Date(), 'yyyy-MM-dd')
  });

  useEffect(() => {
    const fetchData = async () => {
      if (!uid) return;
      setLoading(true);
      try {
        const [sessionData, userProfile] = await Promise.all([
          getAllSessions(uid),
          getUserProfile(uid)
        ]);
        setSessions(sessionData || []);
        setProfile(userProfile);
      } catch (err) {
        console.error("Analysis loading error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [uid]);

  const { filteredSessions, dateRangeLabel, dateRangeLabelEng, startDate, endDate } = useMemo(() => {
    let start = new Date();
    let end = new Date();
    let label = '';
    let labelEng = '';

    if (filterType === 'week') {
      start = getStartOfDay(subtractDays(new Date(), 6));
      label = 'গত ৭ দিন';
      labelEng = 'Last 7 Days';
    } else if (filterType === 'month') {
      start = getStartOfDay(subtractDays(new Date(), 29));
      label = 'গত ৩০ দিন';
      labelEng = 'Last 30 Days';
    } else if (filterType === '3month') {
      start = getStartOfDay(subtractDays(new Date(), 89));
      label = 'গত ৯০ দিন';
      labelEng = 'Last 90 Days';
    } else {
      start = getStartOfDay(new Date(customRange.start + 'T00:00:00'));
      end = endOfDay(new Date(customRange.end + 'T00:00:00'));
      label = `কাস্টম রেঞ্জ (${format(start, 'dd/MM/yy')} - ${format(end, 'dd/MM/yy')})`;
      labelEng = `Custom Range (${format(start, 'dd/MM/yy')} - ${format(end, 'dd/MM/yy')})`;
    }

    const filtered = sessions.filter(s => {
      try {
        const sessionDate = new Date(s.date + 'T00:00:00');
        return isWithinInterval(sessionDate, { start, end: endOfDay(end) });
      } catch { return false; }
    });

    return { 
      filteredSessions: filtered, 
      dateRangeLabel: label, 
      dateRangeLabelEng: labelEng,
      startDate: start,
      endDate: end
    };
  }, [sessions, filterType, customRange]);

  const totalTime = filteredSessions.reduce((acc, s) => acc + s.duration, 0);

  const typeData = useMemo(() => {
    const map: Record<string, number> = {};
    const typeLabels: Record<string, string> = {
      'Reading': 'পড়া', 'Video Class': 'ভিডিও ক্লাস', 'Practice': 'প্র্যাকটিস',
      'Revision': 'রিভিশন', 'Group Study': 'গ্রুপ স্টাডি', 'Other': 'অন্যান্য'
    };
    filteredSessions.forEach(s => {
      const label = typeLabels[s.studyType] || s.studyType;
      map[label] = (map[label] || 0) + s.duration;
    });
    return Object.keys(map).map(name => {
      const percentage = totalTime > 0 ? (map[name] / totalTime) * 100 : 0;
      return { 
        name, 
        value: map[name],
        displayName: `${name} (${formatDurationBn(map[name])} - ${percentage.toFixed(1)}%)`
      };
    }).sort((a, b) => b.value - a.value);
  }, [filteredSessions, totalTime]);

  const subjectAnalysis = useMemo(() => {
    const map: Record<string, { duration: number, sessions: number }> = {};
    filteredSessions.forEach(s => {
      if (!map[s.subject]) map[s.subject] = { duration: 0, sessions: 0 };
      map[s.subject].duration += s.duration;
      map[s.subject].sessions += 1;
    });
    return Object.keys(map).map(name => ({
      name,
      duration: map[name].duration,
      sessions: map[name].sessions,
      percentage: totalTime > 0 ? (map[name].duration / totalTime) * 100 : 0
    })).sort((a, b) => b.duration - a.duration);
  }, [filteredSessions, totalTime]);

  const topTopics = useMemo(() => {
    const map: Record<string, { duration: number, count: number, subject: string }> = {};
    filteredSessions.forEach(s => {
      const key = `${s.subject} - ${s.topic}`;
      if (!map[key]) map[key] = { duration: 0, count: 0, subject: s.subject };
      map[key].duration += s.duration;
      map[key].count += 1;
    });
    return Object.keys(map).map(key => ({
      key,
      name: key.split(' - ')[1] || 'Unknown Topic',
      subject: map[key].subject,
      duration: map[key].duration,
      count: map[key].count
    })).sort((a, b) => b.duration - a.duration).slice(0, 10);
  }, [filteredSessions]);

  const trendData = useMemo(() => {
    const days: Date[] = [];
    let curr = new Date(startDate);
    while (curr <= endDate) {
      days.push(new Date(curr));
      curr.setDate(curr.getDate() + 1);
    }

    return days.map(date => {
      const dateStr = format(date, 'yyyy-MM-dd');
      const daySessions = sessions.filter(s => s.date === dateStr);
      const totalMins = daySessions.reduce((acc, s) => acc + s.duration, 0);
      return {
        name: format(date, 'dd MMM', { locale: bn }),
        hours: Number((totalMins / 60).toFixed(2)),
        minutes: totalMins
      };
    });
  }, [sessions, startDate, endDate]);

  const generatePDF = () => {
    if (!profile || !auth.currentUser) return;
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    // --- HEADER SECTION ---
    doc.setFillColor(67, 56, 202); // Indigo 700
    doc.rect(0, 0, pageWidth, 50, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(32);
    doc.setFont("helvetica", "bold");
    doc.text("Digital Study Diary", pageWidth / 2, 25, { align: 'center' });
    doc.setFontSize(16);
    doc.setFont("helvetica", "normal");
    doc.text("Study Analysis Report", pageWidth / 2, 38, { align: 'center' });

    // --- STUDENT INFORMATION ---
    let currentY = 65;
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("STUDENT INFORMATION", 14, currentY);
    
    currentY += 10;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Name: ${profile.name}`, 14, currentY);
    doc.text(`Generated On: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, pageWidth - 14, currentY, { align: 'right' });
    
    currentY += 7;
    doc.text(`Email: ${auth.currentUser.email}`, 14, currentY);
    doc.text(`Analysis Period: ${dateRangeLabelEng}`, pageWidth - 14, currentY, { align: 'right' });
    
    doc.setDrawColor(226, 232, 240);
    doc.line(14, currentY + 10, pageWidth - 14, currentY + 10);

    // --- SUMMARY OVERVIEW ---
    currentY += 20;
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("SUMMARY STATISTICS", 14, currentY);

    autoTable(doc, {
      startY: currentY + 5,
      head: [['Total Study Time', 'Total Sessions', 'Active Subjects']],
      body: [[formatDurationEng(totalTime), filteredSessions.length, subjectAnalysis.length]],
      headStyles: { 
        fillColor: [241, 245, 249], 
        textColor: [71, 85, 105], 
        fontStyle: 'bold', 
        halign: 'center',
        lineWidth: 0.1,
        lineColor: [226, 232, 240]
      },
      bodyStyles: { 
        halign: 'center',
        fontSize: 11,
        textColor: [30, 41, 59],
        lineWidth: 0.1,
        lineColor: [226, 232, 240]
      },
      styles: { font: 'helvetica', cellPadding: 6 },
      margin: { left: 14, right: 14 }
    });

    // --- SUBJECT DISTRIBUTION ---
    currentY = (doc as any).lastAutoTable.finalY + 15;
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("SUBJECT DISTRIBUTION", 14, currentY);

    autoTable(doc, {
      startY: currentY + 5,
      head: [['Subject', 'Sessions', 'Time Spent', 'Share (%)']],
      body: subjectAnalysis.map(s => [s.name, s.sessions, formatDurationEng(s.duration), `${s.percentage.toFixed(1)}%`]),
      headStyles: { fillColor: [67, 56, 202], textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 10, cellPadding: 4, font: 'helvetica' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 14, right: 14 }
    });

    // --- TOP TOPICS ---
    currentY = (doc as any).lastAutoTable.finalY + 15;
    if (currentY > pageHeight - 60) {
      doc.addPage();
      currentY = 20;
    }
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("TOP 10 TOPICS", 14, currentY);

    autoTable(doc, {
      startY: currentY + 5,
      head: [['Rank', 'Topic', 'Subject', 'Sessions', 'Time Spent']],
      body: topTopics.map((t, i) => [i + 1, t.name, t.subject, t.count, formatDurationEng(t.duration)]),
      headStyles: { fillColor: [71, 85, 105], textColor: [255, 255, 255] },
      styles: { fontSize: 9, cellPadding: 4, font: 'helvetica' },
      margin: { left: 14, right: 14 }
    });

    // --- FOOTER ---
    const totalPages = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(9);
      doc.setTextColor(148, 163, 184);
      const footerText = `Page ${i} of ${totalPages} - Digital Study Diary System`;
      doc.text(footerText, pageWidth / 2, pageHeight - 10, { align: 'center' });
    }

    doc.save(`Analysis_${profile.name}_${format(new Date(), 'yyyyMMdd')}.pdf`);
  };

  const COLORS = ['#6366f1', '#a855f7', '#ec4899', '#f97316', '#10b981', '#64748b', '#0ea5e9', '#ef4444'];

  if (loading) return (
    <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
      <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">এনালিসিস লোড হচ্ছে...</p>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fadeIn pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-3">
             <div className="p-3 bg-indigo-500/10 rounded-2xl text-indigo-400">
               <TrendingUp size={28} />
             </div>
             <h1 className="text-3xl font-black text-white">অগ্রগতি বিশ্লেষণ</h1>
          </div>
          <p className="text-slate-500 font-medium ml-1">আপনার শেখার অগ্রগতির বিস্তারিত চিত্র</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
           <div className="bg-slate-900/60 p-1.5 rounded-2xl border border-slate-800 flex items-center shadow-xl">
            {(['week', 'month', '3month', 'custom'] as FilterType[]).map((t) => (
              <button key={t} onClick={() => { setFilterType(t); if (t === 'custom') setShowCustomRange(!showCustomRange); else setShowCustomRange(false); }}
                className={`px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${filterType === t ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
              >
                {t === 'week' ? '৭ দিন' : t === 'month' ? '৩০ দিন' : t === '3month' ? '৯০ দিন' : 'কাস্টম'}
              </button>
            ))}
          </div>
          <button 
            onClick={generatePDF}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-indigo-400 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest border border-slate-700 transition-all shadow-xl"
          >
            <Download size={18} /> রিপোর্ট PDF
          </button>
        </div>
      </div>

      {showCustomRange && filterType === 'custom' && (
        <div className="bg-slate-900/80 p-6 rounded-3xl border border-indigo-500/20 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 animate-fadeIn shadow-2xl">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">শুরুর তারিখ</label>
            <input type="date" value={customRange.start} onChange={e => setCustomRange({...customRange, start: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 outline-none" />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">শেষ তারিখ</label>
            <input type="date" value={customRange.end} onChange={e => setCustomRange({...customRange, end: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 outline-none" />
          </div>
          <div className="flex items-end">
             <button onClick={() => setShowCustomRange(false)} className="w-full bg-indigo-600/10 text-indigo-400 border border-indigo-600/20 py-3 rounded-xl font-bold hover:bg-indigo-600 hover:text-white transition-all">প্রয়োগ করুন</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard icon={<Clock className="text-blue-400" />} label="মোট সময়" value={formatDurationBn(totalTime)} />
        <StatCard icon={<BookOpen className="text-purple-400" />} label="মোট সেশন" value={`${filteredSessions.length}টি`} />
        <StatCard icon={<Award className="text-emerald-400" />} label="সক্রিয় বিষয়" value={`${subjectAnalysis.length}টি`} />
        <StatCard icon={<Target className="text-orange-400" />} label="গড় সেশন সময়" value={filteredSessions.length ? formatDurationBn(Math.round(totalTime / filteredSessions.length)) : '০ মিনিট'} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 glass-card p-8 rounded-[2.5rem] border border-slate-800 shadow-2xl">
           <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-8">পড়াশোনার সময় (ট্রেন্ড)</h3>
           <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="colorMin" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 10, fontWeight: 'bold'}} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 10, fontWeight: 'bold'}} unit="h" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }}
                  itemStyle={{ color: '#fff' }}
                  formatter={(_val: number, _name: string, props: any) => [formatDurationBn(props.payload.minutes), 'সময়']}
                />
                <Area type="monotone" dataKey="hours" stroke="#6366f1" strokeWidth={4} fillOpacity={1} fill="url(#colorMin)" />
              </AreaChart>
            </ResponsiveContainer>
           </div>
        </div>

        <div className="glass-card p-8 rounded-[2.5rem] border border-slate-800 shadow-2xl flex flex-col items-center">
          <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-10 w-full text-left">ধরণ অনুযায়ী বণ্টন</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={typeData} innerRadius={60} outerRadius={85} paddingAngle={10} dataKey="value" stroke="none">
                  {typeData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(val: number) => [formatDurationBn(val), 'সময়']} />
                <Legend 
                  iconType="circle" 
                  wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', paddingTop: '20px' }}
                  formatter={(value, entry: any) => entry.payload.displayName || value}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3 bg-slate-900/50 rounded-[2.5rem] border border-slate-800 shadow-2xl overflow-hidden">
          <div className="p-8 border-b border-slate-800">
            <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
              <Book size={16} className="text-indigo-400" /> বিষয় ভিত্তিক সারণী
            </h3>
          </div>
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-800/20 text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest border-b border-slate-800">
                  <th className="px-4 sm:px-8 py-4 sm:py-5">বিষয়</th>
                  <th className="px-2 sm:px-6 py-4 sm:py-5 text-center">সেশন</th>
                  <th className="px-2 sm:px-6 py-4 sm:py-5 text-center">সময়</th>
                  <th className="px-4 sm:px-8 py-4 sm:py-5 text-right">হার</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {subjectAnalysis.map((s, i) => (
                  <tr key={i} className="hover:bg-slate-800/30 transition-colors group">
                    <td className="px-4 sm:px-8 py-4 sm:py-5">
                       <span className="font-bold text-slate-200 group-hover:text-indigo-400 transition-colors text-xs sm:text-sm">{s.name}</span>
                    </td>
                    <td className="px-2 sm:px-6 py-4 sm:py-5 text-center">
                       <span className="px-2 sm:px-3 py-1 bg-slate-950 rounded-lg text-[10px] sm:text-xs font-black text-slate-500">{s.sessions}টি</span>
                    </td>
                    <td className="px-2 sm:px-6 py-4 sm:py-5 text-center font-black text-indigo-400 text-[10px] sm:text-sm">
                      {formatDurationBn(s.duration)}
                    </td>
                    <td className="px-4 sm:px-8 py-4 sm:py-5 text-right">
                       <div className="flex items-center justify-end gap-2 sm:gap-3">
                         <div className="w-12 sm:w-16 h-1 bg-slate-800 rounded-full overflow-hidden hidden md:block">
                            <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${s.percentage}%` }} />
                         </div>
                         <span className="text-[10px] sm:text-xs font-black text-slate-300">{s.percentage.toFixed(1)}%</span>
                       </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-2 bg-slate-900/50 rounded-[2.5rem] border border-slate-800 p-8 shadow-2xl flex flex-col">
          <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-8 flex items-center gap-2">
            <ListOrdered size={16} className="text-emerald-400" /> শীর্ষ ১০ টপিক
          </h3>
          <div className="space-y-4 flex-1 overflow-y-auto no-scrollbar max-h-[460px]">
             {topTopics.map((t, i) => (
               <div key={i} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-slate-950/40 border border-slate-800/50 rounded-2xl group hover:border-emerald-500/20 transition-all gap-3">
                 <div className="flex items-center gap-4 min-w-0">
                   <div className="w-8 h-8 flex-shrink-0 flex items-center justify-center bg-slate-900 rounded-xl text-[10px] font-black text-slate-600 group-hover:text-emerald-400 transition-colors">
                     #{i + 1}
                   </div>
                   <div className="min-w-0">
                     <p className="text-sm font-bold text-slate-200 truncate">{t.name}</p>
                     <p className="text-[10px] text-slate-500 uppercase font-black truncate">{t.subject}</p>
                   </div>
                 </div>
                 <div className="text-left sm:text-right flex-shrink-0 sm:ml-4">
                   <p className="text-xs font-black text-emerald-400">{formatDurationBn(t.duration)}</p>
                   <p className="text-[9px] text-slate-600 font-bold uppercase">{t.count}টি সেশন</p>
                 </div>
               </div>
             ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ icon, label, value }: any) => (
  <div className="bg-slate-900/50 p-6 rounded-3xl border border-slate-800 flex items-center gap-5 hover:border-indigo-500/20 transition-all shadow-xl group">
    <div className="w-12 h-12 bg-slate-950 rounded-2xl flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
      {icon}
    </div>
    <div>
      <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">{label}</p>
      <p className="text-lg font-black text-slate-100">{value}</p>
    </div>
  </div>
);

export default Analysis;
