import React, { createContext, useState, useEffect } from 'react';
// 🌟 ต้องเป็นจุดเดียวนะครับ เพราะตอนนี้มันอยู่โฟลเดอร์เดียวกันแล้ว
import { auth, db } from './firebaseConfig';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';

export const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const [themeColor, setThemeColor] = useState('#D47A2B');
  const [language, setLanguage] = useState('th');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        onSnapshot(doc(db, 'users', user.uid), (docSnap) => {
          if (docSnap.exists() && docSnap.data().theme) {
            setThemeColor(docSnap.data().theme);
          }
        });
      }
    });
    return () => unsubscribe();
  }, []);

  return (
    <ThemeContext.Provider
      value={{ themeColor, setThemeColor, language, setLanguage }}>
      {children}
    </ThemeContext.Provider>
  );
};
