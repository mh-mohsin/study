
import React, { useState, useEffect, useMemo } from 'react';
import { auth } from '../firebase';
import { getAllSessions } from '../services/dbService';
import { StudySession } from '../types';
import { formatDurationBn, formatTime12h } from './Dashboard';
import { format } from 'date-fns';
import { Book, Download, Search, ListFilter, Clock, Calendar } from 'lucide-react';
import { jsPDF } from "jspdf";
import autoTable from 'jspdf-autotable';

const formatDurationEng = (mins: number) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h} Hr ${m} Min`;
  if (h > 0) return `${h} Hr`;
  return `${m} Min`;
};

const SubjectHistory: React.FC = () => {
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [selectedTopic, setSelectedTopic] = useState<string>('');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      if (!auth.currentUser) return;
      setLoading(true);
      try {
        const data = await getAllSessions(auth.currentUser.uid);
        setSessions(data || []);
      } catch (err) {
        console.error("Error loading sessions:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const subjects = useMemo(() => {
    const uniqueSubjects = Array.from(new Set(sessions.map(s => s.subject)));
    return uniqueSubjects.sort();
  }, [sessions]);

  const topics = useMemo(() => {
    if (!selectedSubject) return [];
    const subjectSessions = sessions.filter(s => s.subject === selectedSubject);
    const uniqueTopics = Array.from(new Set(subjectSessions.map(s => s.topic)));
    return uniqueTopics.sort();
  }, [sessions, selectedSubject]);

  const filteredSessions = useMemo(() => {
    if (!selectedSubject) return [];
    let filtered = sessions.filter(s => s.subject === selectedSubject);
    if (selectedTopic) {
      filtered = filtered.filter(s => s.topic === selectedTopic);
    }
    return filtered.sort((a, b) => b.date.localeCompare(a.date));
  }, [sessions, selectedSubject, selectedTopic]);

  const totalDuration = filteredSessions.reduce((acc, s) => acc + s.duration, 0);

  const generatePDF = () => {
    if (!selectedSubject || filteredSessions.length === 0) return;
    setGenerating(true);
    try {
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
      doc.setFontSize(14);
      doc.setFont("helvetica", "normal");
      const title = selectedTopic ? `Subject: ${selectedSubject} | Topic: ${selectedTopic}` : `Subject History: ${selectedSubject}`;
      doc.text(title, pageWidth / 2, 38, { align: 'center' });

      // --- STUDENT INFORMATION ---
      let currentY = 65;
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text("STUDENT INFORMATION", 14, currentY);
      
      currentY += 10;
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text(`Name: ${auth.currentUser?.displayName || 'User'}`, 14, currentY);
      doc.text(`Generated On: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, pageWidth - 14, currentY, { align: 'right' });
      
      currentY += 7;
      doc.text(`Email: ${auth.currentUser?.email}`, 14, currentY);
      
      doc.setDrawColor(226, 232, 240);
      doc.line(14, currentY + 10, pageWidth - 14, currentY + 10);

      // --- SUMMARY OVERVIEW ---
      currentY += 20;
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text("STUDY SUMMARY", 14, currentY);

      autoTable(doc, {
        startY: currentY + 5,
        head: [['Subject', 'Topic', 'Total Sessions', 'Total Study Time']],
        body: [[selectedSubject, selectedTopic || 'All Topics', filteredSessions.length, formatDurationEng(totalDuration)]],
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
          fontSize: 10,
          textColor: [30, 41, 59],
          lineWidth: 0.1,
          lineColor: [226, 232, 240]
        },
        styles: { font: 'helvetica', cellPadding: 6 },
        margin: { left: 14, right: 14 }
      });

      // --- DETAILED HISTORY ---
      currentY = (doc as any).lastAutoTable.finalY + 15;
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("DETAILED STUDY LOGS", 14, currentY);

      autoTable(doc, {
        startY: currentY + 5,
        head: [['Date', 'Time', 'Topic', 'Method', 'Duration']],
        body: filteredSessions.map(s => [
          format(new Date(s.date + 'T00:00:00'), 'dd/MM/yyyy'),
          `${formatTime12h(s.startTime)} - ${formatTime12h(s.endTime)}`,
          s.topic,
          s.studyType,
          formatDurationEng(s.duration)
        ]),
        headStyles: { fillColor: [67, 56, 202], textColor: [255, 255, 255], fontStyle: 'bold' },
        styles: { fontSize: 9, cellPadding: 4, font: 'helvetica' },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { left: 14, right: 14 },
        theme: 'grid'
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

      const fileName = selectedTopic ? `History_${selectedSubject}_${selectedTopic}_${format(new Date(), 'yyyyMMdd')}.pdf` : `History_${selectedSubject}_${format(new Date(), 'yyyyMMdd')}.pdf`;
      doc.save(fileName);
    } catch (err) {
      console.error("PDF generation error:", err);
      alert("Error generating PDF.");
    } finally {
      setGenerating(false);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
      <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">লোড হচ্ছে...</p>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fadeIn pb-20 px-4 sm:px-0">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-3">
             <div className="p-3 bg-indigo-500/10 rounded-2xl text-indigo-400">
               <Book size={28} />
             </div>
             <h1 className="text-2xl sm:text-3xl font-black text-white">ইতিহাস অনুসন্ধান</h1>
          </div>
          <p className="text-slate-500 font-medium ml-1 text-sm sm:text-base">বিষয় ও টপিক ভিত্তিক পড়াশোনার রেকর্ড</p>
        </div>

        {selectedSubject && (
          <button 
            onClick={generatePDF}
            disabled={generating}
            className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all shadow-xl disabled:opacity-50 w-full md:w-auto"
          >
            <Download size={18} /> {generating ? 'তৈরি হচ্ছে...' : 'পিডিএফ ডাউনলোড'}
          </button>
        )}
      </div>

      <div className="bg-slate-900/50 p-6 sm:p-8 rounded-3xl sm:rounded-[2.5rem] border border-slate-800 shadow-2xl space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1 flex items-center gap-2">
              <ListFilter size={14} /> বিষয় নির্বাচন করুন
            </label>
            <select 
              value={selectedSubject}
              onChange={(e) => {
                setSelectedSubject(e.target.value);
                setSelectedTopic('');
              }}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-5 py-4 text-white focus:ring-2 focus:ring-indigo-500 outline-none appearance-none cursor-pointer transition-all text-sm"
            >
              <option value="">বিষয় নির্বাচন করুন...</option>
              {subjects.map(sub => (
                <option key={sub} value={sub}>{sub}</option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1 flex items-center gap-2">
              <Search size={14} /> টপিক নির্বাচন করুন (ঐচ্ছিক)
            </label>
            <select 
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
              disabled={!selectedSubject}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-5 py-4 text-white focus:ring-2 focus:ring-indigo-500 outline-none appearance-none cursor-pointer transition-all text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="">সকল টপিক</option>
              {topics.map(topic => (
                <option key={topic} value={topic}>{topic}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {selectedSubject ? (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="bg-slate-900/50 p-6 rounded-3xl border border-slate-800 flex items-center gap-5 shadow-xl">
              <div className="w-12 h-12 bg-indigo-500/10 rounded-2xl flex items-center justify-center text-indigo-400">
                <Clock size={24} />
              </div>
              <div>
                <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">মোট সময়</p>
                <p className="text-lg font-black text-slate-100">{formatDurationBn(totalDuration)}</p>
              </div>
            </div>
            <div className="bg-slate-900/50 p-6 rounded-3xl border border-slate-800 flex items-center gap-5 shadow-xl">
              <div className="w-12 h-12 bg-purple-500/10 rounded-2xl flex items-center justify-center text-purple-400">
                <LayoutList size={24} />
              </div>
              <div>
                <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">মোট সেশন</p>
                <p className="text-lg font-black text-slate-100">{filteredSessions.length}টি</p>
              </div>
            </div>
          </div>

          <div className="bg-slate-900/50 rounded-3xl sm:rounded-[2.5rem] border border-slate-800 overflow-hidden shadow-2xl">
            <div className="p-6 sm:p-8 border-b border-slate-800 bg-slate-800/20">
              <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                <Search size={16} className="text-indigo-400" /> সেশন হিস্ট্রি
              </h3>
            </div>
            
            {/* Desktop Table View */}
            <div className="hidden sm:block overflow-x-auto no-scrollbar">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-800/10 text-[10px] font-black text-slate-500 uppercase tracking-widest border-b border-slate-800">
                    <th className="px-8 py-5">তারিখ</th>
                    <th className="px-6 py-5">সময়</th>
                    <th className="px-6 py-5">টপিক</th>
                    <th className="px-6 py-5">ধরণ</th>
                    <th className="px-8 py-5 text-right">ডিউরেশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {filteredSessions.map((s, i) => (
                    <tr key={i} className="hover:bg-slate-800/30 transition-colors group">
                      <td className="px-8 py-4">
                        <div className="flex items-center gap-2 text-slate-300 font-bold text-xs">
                          <Calendar size={12} className="text-slate-500" />
                          {format(new Date(s.date + 'T00:00:00'), 'dd MMM, yyyy')}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-[10px] font-black text-indigo-400 bg-indigo-500/5 px-2 py-1 rounded-lg border border-indigo-500/10">
                          {formatTime12h(s.startTime)} - {formatTime12h(s.endTime)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-xs font-medium text-slate-200 truncate max-w-[150px]" title={s.topic}>{s.topic}</p>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-[9px] font-black uppercase tracking-wider text-slate-500 bg-slate-800 px-2 py-0.5 rounded-md">
                          {s.studyType}
                        </span>
                      </td>
                      <td className="px-8 py-4 text-right font-black text-slate-100 text-xs">
                        {formatDurationBn(s.duration)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="sm:hidden divide-y divide-slate-800">
              {filteredSessions.map((s, i) => (
                <div key={i} className="p-6 space-y-4 hover:bg-slate-800/20 transition-colors">
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2 text-slate-300 font-bold text-xs">
                      <Calendar size={12} className="text-slate-500" />
                      {format(new Date(s.date + 'T00:00:00'), 'dd MMM, yyyy')}
                    </div>
                    <span className="text-[10px] font-black text-indigo-400 bg-indigo-500/5 px-2 py-1 rounded-lg border border-indigo-500/10">
                      {formatTime12h(s.startTime)} - {formatTime12h(s.endTime)}
                    </span>
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">টপিক</p>
                    <p className="text-sm font-bold text-slate-100">{s.topic}</p>
                  </div>
                  <div className="flex justify-between items-end">
                    <div>
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">ধরণ</p>
                      <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 bg-slate-800 px-2 py-0.5 rounded-md">
                        {s.studyType}
                      </span>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">ডিউরেশন</p>
                      <p className="text-sm font-black text-indigo-400">{formatDurationBn(s.duration)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-slate-900/30 p-12 sm:p-20 rounded-3xl sm:rounded-[2.5rem] border border-dashed border-slate-800 flex flex-col items-center justify-center text-center">
          <Book size={48} className="text-slate-700 mb-4" />
          <h3 className="text-lg font-bold text-slate-500">কোনো বিষয় সিলেক্ট করা হয়নি</h3>
          <p className="text-sm text-slate-600 mt-1">উপরে ড্রপডাউন থেকে একটি বিষয় সিলেক্ট করে তার ইতিহাস দেখুন</p>
        </div>
      )}
    </div>
  );
};

const LayoutList = ({ size, className }: any) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <line x1="8" y1="6" x2="21" y2="6"></line>
    <line x1="8" y1="12" x2="21" y2="12"></line>
    <line x1="8" y1="18" x2="21" y2="18"></line>
    <line x1="3" y1="6" x2="3.01" y2="6"></line>
    <line x1="3" y1="12" x2="3.01" y2="12"></line>
    <line x1="3" y1="18" x2="3.01" y2="18"></line>
  </svg>
);

export default SubjectHistory;
