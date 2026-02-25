
import React, { useState } from 'react';
import { auth } from '../firebase';
import { sendPasswordResetEmail } from 'firebase/auth';
import { Link } from 'react-router-dom';
import { BookOpen, Mail, ArrowLeft, Sparkles, CheckCircle } from 'lucide-react';

const ForgotPassword: React.FC = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    try {
      await sendPasswordResetEmail(auth, email);
      setMessage("পাসওয়ার্ড রিসেট লিঙ্ক আপনার ইমেইলে পাঠানো হয়েছে। অনুগ্রহ করে ইনবক্স চেক করুন।");
    } catch (err: any) {
      if (err.code === 'auth/user-not-found') {
        setError("এই ইমেইল দিয়ে কোনো অ্যাকাউন্ট পাওয়া যায়নি।");
      } else {
        setError("পাসওয়ার্ড রিসেট করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-6">
      <div className="w-full max-w-md bg-slate-900 rounded-[2.5rem] shadow-2xl border border-slate-800 overflow-hidden animate-fadeIn relative">
        <div className="absolute top-0 right-0 p-8 text-indigo-500/20">
          <Sparkles size={80} />
        </div>
        <div className="p-10 md:p-14 relative z-10">
          <div className="flex flex-col items-center mb-12">
            <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-2xl shadow-indigo-600/30 mb-6">
              <BookOpen size={32} />
            </div>
            <h1 className="text-2xl font-black text-white text-center">পাসওয়ার্ড রিসেট</h1>
            <p className="text-slate-500 mt-2 font-medium text-center">আপনার অ্যাকাউন্টের ইমেইলটি দিন</p>
          </div>
          
          {error && (
            <div className="mb-8 p-4 bg-rose-500/10 text-rose-400 text-sm rounded-2xl border border-rose-500/20 text-center font-bold">
              {error}
            </div>
          )}

          {message && (
            <div className="mb-8 p-6 bg-emerald-500/10 text-emerald-400 text-sm rounded-2xl border border-emerald-500/20 text-center font-bold flex flex-col items-center gap-3">
              <CheckCircle size={32} />
              {message}
            </div>
          )}
          
          <form onSubmit={handleReset} className="space-y-6">
            <div>
              <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">ইমেইল ঠিকানা</label>
              <div className="relative group">
                <Mail className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-600 group-focus-within:text-indigo-500 transition-colors" size={20} />
                <input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@email.com"
                  className="w-full pl-14 pr-6 py-4 rounded-2xl border border-slate-800 bg-slate-950 text-white focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 outline-none transition-all placeholder:text-slate-800"
                />
              </div>
            </div>
            
            <button disabled={loading || !!message} type="submit" 
              className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white py-5 rounded-2xl font-black text-lg shadow-2xl shadow-indigo-600/30 transition-all flex items-center justify-center gap-3 disabled:opacity-50 active:scale-95"
            >
              {loading ? "পাঠানো হচ্ছে..." : "রিসেট লিঙ্ক পাঠান"}
            </button>
          </form>
          
          <div className="mt-12 text-center">
            <Link to="/login" className="text-slate-500 hover:text-indigo-400 transition-colors font-bold flex items-center justify-center gap-2">
              <ArrowLeft size={18} /> লগইন পেজে ফিরে যান
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
