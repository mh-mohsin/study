
import React, { useState } from 'react';
import { auth } from '../firebase';
import { getAllSessions } from '../services/dbService';
import { jsPDF } from "jspdf";
import autoTable from 'jspdf-autotable';
import { FileText, Download, Calendar, Filter, Clock } from 'lucide-react';
import { format, endOfMonth, isWithinInterval } from 'date-fns';
import { StudySession } from '../types';

// Helper for English duration formatting in PDF
const formatDurationEng = (mins: number) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h} Hr ${m} Min`;
  if (h > 0) return `${h} Hr`;
  return `${m} Min`;
};

const formatTime12h = (timeStr: string) => {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hours = h % 12 || 12;
  const minutes = m.toString().padStart(2, '0');
  return `${hours}:${minutes} ${period}`;
};

const Reports: React.FC = () => {
  const [generating, setGenerating] = useState(false);
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));

  const generateReport = async (type: 'day' | 'month' | 'full') => {
    if (!auth.currentUser) return;
    setGenerating(true);
    try {
      const allSessions = await getAllSessions(auth.currentUser.uid);
      let filtered = allSessions;
      let periodLabel = 'Lifetime';

      if (type === 'day') {
        filtered = allSessions.filter(s => s.date === selectedDate);
        periodLabel = `Date: ${format(new Date(selectedDate + 'T00:00:00'), 'dd/MM/yyyy')}`;
      } else if (type === 'month') {
        const start = new Date(selectedMonth + '-01T00:00:00');
        const end = endOfMonth(start);
        filtered = allSessions.filter(s => {
          const d = new Date(s.date + 'T00:00:00');
          return isWithinInterval(d, { start, end });
        });
        periodLabel = `Month: ${format(start, 'MMMM yyyy')}`;
      }

      // Sort by date ascending for the report flow
      filtered.sort((a, b) => a.date.localeCompare(b.date));

      // Calculate Subject Distribution
      const totalDuration = filtered.reduce((acc, s) => acc + s.duration, 0);
      const subjectMap: Record<string, { sessions: number, duration: number }> = {};
      filtered.forEach(s => {
        if (!subjectMap[s.subject]) subjectMap[s.subject] = { sessions: 0, duration: 0 };
        subjectMap[s.subject].sessions += 1;
        subjectMap[s.subject].duration += s.duration;
      });

      const subjectData = Object.keys(subjectMap).map(name => ({
        name,
        sessions: subjectMap[name].sessions,
        duration: subjectMap[name].duration,
        percentage: totalDuration > 0 ? (subjectMap[name].duration / totalDuration) * 100 : 0
      })).sort((a, b) => b.duration - a.duration);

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
      doc.text(`${type === 'full' ? 'Lifetime' : type === 'month' ? 'Monthly' : 'Daily'} Report`, pageWidth / 2, 38, { align: 'center' });

      // --- STUDENT INFORMATION ---
      let currentY = 65;
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text("STUDENT INFORMATION", 14, currentY);
      
      currentY += 10;
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text(`Name: ${auth.currentUser.displayName || 'User'}`, 14, currentY);
      doc.text(`Generated On: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, pageWidth - 14, currentY, { align: 'right' });
      
      currentY += 7;
      doc.text(`Email: ${auth.currentUser.email}`, 14, currentY);
      
      doc.setDrawColor(226, 232, 240);
      doc.line(14, currentY + 10, pageWidth - 14, currentY + 10);

      // --- SUMMARY OVERVIEW ---
      currentY += 20;
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text("SUMMARY OVERVIEW", 14, currentY);

      const avgMins = filtered.length > 0 ? totalDuration / filtered.length : 0;

      autoTable(doc, {
        startY: currentY + 5,
        head: [['Total Sessions', 'Total Study Time', 'Average per Session']],
        body: [[filtered.length, formatDurationEng(totalDuration), formatDurationEng(Math.round(avgMins))]],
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
        head: [['Subject', 'Sessions', 'Time Spent', 'Share']],
        body: subjectData.map(d => [d.name, d.sessions, formatDurationEng(d.duration), `${d.percentage.toFixed(1)}%`]),
        headStyles: { fillColor: [67, 56, 202], textColor: [255, 255, 255], fontStyle: 'bold' },
        styles: { fontSize: 10, cellPadding: 4, font: 'helvetica' },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { left: 14, right: 14 }
      });

      // --- DETAILED LOGS ---
      currentY = (doc as any).lastAutoTable.finalY + 15;
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("DETAILED LOGS", 14, currentY);
      
      const uniqueDates = Array.from(new Set(filtered.map(s => s.date))).sort();
      
      uniqueDates.forEach((dateStr) => {
        const dateSessions = filtered.filter(s => s.date === dateStr);
        const formattedDate = format(new Date(dateStr + 'T00:00:00'), 'EEEE, dd MMMM yyyy');
        const dayTotal = dateSessions.reduce((acc, s) => acc + s.duration, 0);
        
        let tableStartY = (doc as any).lastAutoTable.finalY + 12;

        // Check for new page
        if (tableStartY > pageHeight - 60) {
            doc.addPage();
            tableStartY = 20;
        }

        doc.setFontSize(11);
        doc.setTextColor(67, 56, 202);
        doc.setFont("helvetica", "bold");
        doc.text(formattedDate, 14, tableStartY);

        autoTable(doc, {
          startY: tableStartY + 4,
          head: [['Time', 'Subject', 'Topic', 'Method', 'Duration']],
          body: [
            ...dateSessions.map((s) => [
              `${formatTime12h(s.startTime)} - ${formatTime12h(s.endTime)}`, 
              s.subject, 
              s.topic, 
              s.studyType, 
              formatDurationEng(s.duration)
            ]),
            [{ content: `TOTAL FOR THIS DAY`, colSpan: 4, styles: { halign: 'right', fontStyle: 'bold' } }, { content: formatDurationEng(dayTotal), styles: { fontStyle: 'bold' } }]
          ],
          headStyles: { fillColor: [71, 85, 105], textColor: [255, 255, 255] },
          styles: { fontSize: 9, cellPadding: 4, font: 'helvetica' },
          margin: { left: 14, right: 14 },
          theme: 'grid',
          columnStyles: {
            0: { cellWidth: 40 },
            1: { cellWidth: 35 },
            2: { cellWidth: 'auto' },
            3: { cellWidth: 25 },
            4: { cellWidth: 30 }
          }
        });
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

      doc.save(`Study_Report_${type}_${format(new Date(), 'yyyyMMdd_HHmm')}.pdf`);
    } catch (err) {
      console.error(err);
      alert("Error generating report. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-10 animate-fadeIn">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-3xl font-black text-white">রিপোর্ট জেনারেট করুন</h1>
          <p className="text-slate-500 mt-1">আপনার পড়াশোনার ইতিহাস আকর্ষণীয় পিডিএফ ফরম্যাটে ডাউনলোড করুন</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Daily Report Card */}
        <div className="bg-slate-900 p-8 rounded-[2.5rem] border border-slate-800 shadow-xl flex flex-col hover:border-indigo-500/30 transition-all group">
          <div className="w-14 h-14 bg-indigo-500/10 rounded-2xl flex items-center justify-center mb-6 text-indigo-400 group-hover:scale-110 transition-transform">
            <Calendar size={26} />
          </div>
          <h3 className="text-xl font-black mb-2 text-white">দৈনিক রিপোর্ট</h3>
          <p className="text-slate-500 text-xs mb-6 font-medium leading-relaxed">নির্দিষ্ট দিনের সেশন এবং বণ্টন দেখুন।</p>
          
          <div className="mb-6 space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">তারিখ</label>
            <input 
              type="date" 
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
            />
          </div>

          <button 
            onClick={() => generateReport('day')}
            disabled={generating}
            className="w-full flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-500 text-white py-4 rounded-2xl font-black transition-all shadow-xl shadow-indigo-600/20 active:scale-95 disabled:opacity-50"
          >
            <Download size={18} /> {generating ? 'তৈরি হচ্ছে...' : 'ডাউনলোড PDF'}
          </button>
        </div>

        {/* Monthly Report Card */}
        <div className="bg-slate-900 p-8 rounded-[2.5rem] border border-slate-800 shadow-xl flex flex-col hover:border-purple-500/30 transition-all group">
          <div className="w-14 h-14 bg-purple-500/10 rounded-2xl flex items-center justify-center mb-6 text-purple-400 group-hover:scale-110 transition-transform">
            <Filter size={26} />
          </div>
          <h3 className="text-xl font-black mb-2 text-white">মাসিক রিপোর্ট</h3>
          <p className="text-slate-500 text-xs mb-6 font-medium leading-relaxed">পুরো মাসের পড়াশোনার বণ্টন ও সেশনসমূহ।</p>
          
          <div className="mb-6 space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">মাস</label>
            <input 
              type="month" 
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white focus:ring-2 focus:ring-purple-500 outline-none transition-all"
            />
          </div>

          <button 
            onClick={() => generateReport('month')}
            disabled={generating}
            className="w-full flex items-center justify-center gap-3 bg-purple-600 hover:bg-purple-500 text-white py-4 rounded-2xl font-black transition-all shadow-xl shadow-purple-600/20 active:scale-95 disabled:opacity-50"
          >
            <Download size={18} /> {generating ? 'তৈরি হচ্ছে...' : 'ডাউনলোড PDF'}
          </button>
        </div>

        {/* Full Diary Card */}
        <div className="bg-slate-900 p-8 rounded-[2.5rem] border border-slate-800 shadow-xl flex flex-col hover:border-orange-500/30 transition-all group">
          <div className="w-14 h-14 bg-orange-500/10 rounded-2xl flex items-center justify-center mb-6 text-orange-400 group-hover:scale-110 transition-transform">
            <FileText size={26} />
          </div>
          <h3 className="text-xl font-black mb-2 text-white">সম্পূর্ণ ডায়েরি</h3>
          <p className="text-slate-500 text-xs mb-6 font-medium leading-relaxed">শুরু থেকে আজ পর্যন্ত সমস্ত সেশনের ইতিহাস।</p>
          
          <div className="mb-[116px]"></div>

          <button 
            onClick={() => generateReport('full')}
            disabled={generating}
            className="w-full flex items-center justify-center gap-3 bg-orange-600 hover:bg-orange-500 text-white py-4 rounded-2xl font-black transition-all shadow-xl shadow-orange-600/20 active:scale-95 disabled:opacity-50"
          >
            <Download size={18} /> {generating ? 'তৈরি হচ্ছে...' : 'ডাউনলোড PDF'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Reports;
