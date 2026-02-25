
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs, 
  orderBy, 
  increment,
  Timestamp,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase';
import { StudySession, UserProfile } from '../types';

export const createUserProfile = async (uid: string, name: string, email: string) => {
  const userRef = doc(db, 'users', uid);
  await setDoc(userRef, {
    name,
    email,
    createdAt: Date.now(),
    totalStudyTime: 0,
    streak: 0,
    dailyGoal: 120, // Default 2 hours
  });
};

export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  const userRef = doc(db, 'users', uid);
  const snap = await getDoc(userRef);
  return snap.exists() ? (snap.data() as UserProfile) : null;
};

export const addStudySession = async (uid: string, session: StudySession) => {
  const sessionsRef = collection(db, 'users', uid, 'sessions');
  const userRef = doc(db, 'users', uid);
  
  // Add session
  await addDoc(sessionsRef, {
    ...session,
    createdAt: serverTimestamp()
  });

  // Update cumulative user stats
  await updateDoc(userRef, {
    totalStudyTime: increment(session.duration)
  });
};

export const getSessionsByDateRange = async (uid: string, startDate: string, endDate: string): Promise<StudySession[]> => {
  const sessionsRef = collection(db, 'users', uid, 'sessions');
  
  // We remove the orderBy clauses that require composite indexes
  // and handle sorting in memory to ensure a seamless "out-of-the-box" experience.
  const q = query(
    sessionsRef, 
    where('date', '>=', startDate), 
    where('date', '<=', endDate)
  );
  
  const querySnapshot = await getDocs(q);
  const sessions = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudySession));

  // Sort by date descending, then by startTime descending
  return sessions.sort((a, b) => {
    if (a.date !== b.date) {
      return b.date.localeCompare(a.date);
    }
    return b.startTime.localeCompare(a.startTime);
  });
};

export const getAllSessions = async (uid: string): Promise<StudySession[]> => {
  const sessionsRef = collection(db, 'users', uid, 'sessions');
  // Single field orderBy is handled by automatic indexes
  const q = query(sessionsRef, orderBy('date', 'desc'));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudySession));
};

export const updateUserGoal = async (uid: string, goal: number) => {
  const userRef = doc(db, 'users', uid);
  await updateDoc(userRef, { dailyGoal: goal });
};
