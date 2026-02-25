
import React, { useState, useEffect } from 'react';
import { auth } from '../firebase';
import { getSessionsByDateRange } from '../services/dbService';
import { StudySession } from '../types';
import { formatDurationBn, formatTime12h } from './Dashboard';
// Fixed: Removed startOfMonth from imports as it was reported as missing; using native Date for start of month.
import { format, endOfMonth, eachDayOfInterval, isSameMonth, isToday, isSameDay } from 'date-fns';
import { bn } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Clock, Book, Calendar as CalendarIcon, Timer } from 'lucide-react';

const CalendarPage: React.FC = () => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchSessions = async (date: Date) => {
    if (!auth.currentUser) return;
    setLoading(true);
    const dateStr = format(date, 'yyyy-MM-dd');
    const data = await getSessionsByDateRange(auth.currentUser.uid, dateStr, dateStr);
    setSessions(data);
    setLoading(false);
  };

  useEffect(() => {
    fetchSessions(selectedDate);
  }, [selectedDate]);

  // Fixed: Replaced startOfMonth with native Date constructor
  const startOfMonthNative = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
  const days = eachDayOfInterval({
    start: startOfMonthNative,
    end: endOfMonth(currentMonth),
  });

  const nextMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));
  const prevMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));

  return (
    <div className="max-w-6xl mx-auto space-y-10 animate-fadeIn">
      <div>
        <h1 className="text-3xl font-black text-white">স্টাডি ক্যালেন্ডার</h1>
        <p className="text-slate-500 mt-1">আপনার পড়াশোনার ইতিহাস দেখুন তারিখ অনুযায়ী</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        <div className="lg:col-span-2 bg-slate-900/50 rounded-3xl p-8 border border-slate-800 shadow-xl">
          <div className="flex items-center justify-between mb-10">
            <h2 className="text-xl font-black text-white capitalize">{format(currentMonth, 'MMMM yyyy', {locale: bn})}</h2>
            <div className="flex gap-4">
              <button onClick={prevMonth} className="w-10 h-10 flex items-center justify-center bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 transition-colors">
                <ChevronLeft size={20} />
              </button>
              <button onClick={nextMonth} className="w-10 h-10 flex items-center justify-center bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 transition-colors">
                <ChevronRight size={20} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-3 text-center">
            {['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'].map(day => (
              <div key={day} className="text-[10px] font-black text-slate-600 uppercase tracking-widest pb-4">{day}</div>
            ))}
            {/* Fixed: Replaced startOfMonth with native Date constructor */}
            {Array.from({ length: new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay() }).map((_, i) => (
              <div key={`empty-${i}`} className="h-16 md:h-24"></div>
            ))}
            {days.map((day, i) => (
              <button key={i} onClick={() => setSelectedDate(day)}
                className={`
                  h-16 md:h-24 rounded-2xl flex flex-col items-center justify-center transition-all relative group
                  ${isSameDay(day, selectedDate) 
                    ? 'bg-indigo-600 text-white shadow-2xl shadow-indigo-600/30 scale-[1.05] z-10' 
                    : 'hover:bg-slate-800 text-slate-400'}
                  ${!isSameMonth(day, currentMonth) ? 'opacity-20 pointer-events-none' : ''}
                `}
              >
                <span className="text-sm font-bold">{format(day, 'd')}</span>
                {isToday(day) && !isSameDay(day, selectedDate) && (
                   <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full absolute bottom-4 animate-pulse"></div>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-slate-900/50 rounded-3xl p-8 border border-slate-800 shadow-xl h-fit">
          <h3 className="font-black text-white mb-8 pb-4 border-b border-slate-800">
            {format(selectedDate, 'd MMMM, yyyy', {locale: bn})} এর সেশনসমূহ
          </h3>
          {loading ? (
             <div className="py-20 text-center text-slate-600 animate-pulse font-bold tracking-widest uppercase text-xs">ডাটা লোড হচ্ছে...</div>
          ) : sessions.length > 0 ? (
            <div className="space-y-4">
              {sessions.map((s, i) => (
                <div key={i} className="p-5 rounded-2xl bg-slate-950/40 border border-slate-800/50 group hover:border-indigo-500/50 transition-all">
                  <div className="flex justify-between items-start gap-2">
                    <p className="font-black text-indigo-400 text-[15px] group-hover:text-indigo-300 transition-colors">{s.subject}</p>
                    <span className="text-[10px] font-black bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded-full whitespace-nowrap">
                      {formatTime12h(s.startTime)} - {formatTime12h(s.endTime)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium mb-3 mt-1 leading-relaxed">{s.topic}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-slate-600 font-bold uppercase tracking-wider">
                     <span className="flex items-center gap-1.5"><Clock size={12}/> {formatDurationBn(s.duration)}</span>
                     <span className="flex items-center gap-1.5"><Book size={12}/> {
                       s.studyType === 'Reading' ? 'পড়া' : 
                       s.studyType === 'Video Class' ? 'ভিডিও ক্লাস' : 
                       s.studyType === 'Practice' ? 'প্র্যাকটিস' : 
                       s.studyType === 'Revision' ? 'রিভিশন' : 
                       s.studyType === 'Group Study' ? 'গ্রুপ স্টাডি' : 
                       'অন্যান্য'
                     }</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-20 text-center opacity-30">
              <CalendarIcon size={40} className="mx-auto mb-4 text-slate-600" />
              <p className="text-xs font-black uppercase tracking-widest text-slate-600">কোনো তথ্য নেই</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CalendarPage;
