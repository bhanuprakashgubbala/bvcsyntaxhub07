'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { parseRegistrationNumber } from '@/lib/studentParser';

const UserContext = createContext(null);

export function UserProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const lastFetchedRef = useRef({ id: null, at: 0 });
  const inFlightRef = useRef(false);

  const loadUserFromStorage = useCallback((force = false) => {
    try {
      if (typeof window === 'undefined') return;
      const storedEmail = localStorage.getItem('bvcec-user-email') || localStorage.getItem('nextgen-user-email') || '';
      const storedName = localStorage.getItem('bvcec-user-name') || localStorage.getItem('nextgen-user-name') || '';
      const storedId = localStorage.getItem('bvcec-user-id') || localStorage.getItem('nextgen-user-id') || '';
      const storedRole = localStorage.getItem('bvcec-user-role') || localStorage.getItem('nextgen-user-role') || 'STUDENT';
      const storedRoll = localStorage.getItem('bvcec-user-roll') || localStorage.getItem('nextgen-user-studentid') || '';
      const storedPhone = localStorage.getItem('bvcec-user-phone') || '';
      const storedPoints = localStorage.getItem('nextgen-user-points');
      const storedSection = localStorage.getItem('bvcec-user-section') || 'CSE-A';

      if (storedEmail || storedName || storedId || storedRoll) {
        const parsed = storedEmail ? parseRegistrationNumber(storedEmail) : {};
        const effectiveName = storedName || parsed.fullName || (storedRole === 'STUDENT' ? 'Student' : 'User');
        setUser((prev) => ({
          ...prev,
          id: storedId,
          email: storedEmail,
          fullName: effectiveName,
          name: effectiveName,
          role: storedRole,
          studentId: storedRoll || parsed.studentId || '',
          rollNumber: storedRoll || parsed.rollNumber || '',
          phone: storedPhone,
          branchName: parsed.branchName || 'Computer Science and Engineering',
          branchShort: parsed.branchShort || 'CSE',
          department: (parsed.department || 'Computer Science and Engineering').replace(/\s*\([^)]*Section[^)]*\)/gi, ''),
          batchYear: parsed.batchYear || '2029',
          section: storedSection,
          organization: parsed.college || 'Bonam Venkatachalam Engineering College',
          points: parseInt(storedPoints || '0', 10),
        }));
      } else {
        setUser(null);
      }
    } catch (e) {
      console.warn('UserContext storage sync error:', e);
    } finally {
      setIsLoading(false);
    }

    // Background fresh profile refresh from server (deduplicated + 60s TTL to avoid request storms)
    try {
      if (typeof window === 'undefined') return;
      const currentId = localStorage.getItem('bvcec-user-id') || localStorage.getItem('nextgen-user-id');
      const now = Date.now();
      const isFresh = lastFetchedRef.current.id === currentId && (now - lastFetchedRef.current.at) < 60000;
      if (currentId && (force || (!isFresh && !inFlightRef.current))) {
        inFlightRef.current = true;
        lastFetchedRef.current = { id: currentId, at: now };
        fetch(`/api/user/me?userId=${currentId}`)
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data?.success && data.user) {
              const u = data.user;
              setUser((prev) => ({
                ...prev,
                ...u,
                fullName: u.fullName || prev?.fullName || prev?.name,
                name: u.fullName || prev?.name || prev?.fullName,
                points: u.totalPoints ?? prev?.points ?? 0,
              }));
              if (u.fullName) {
                localStorage.setItem('bvcec-user-name', u.fullName);
                localStorage.setItem('nextgen-user-name', u.fullName);
              }
            }
          })
          .catch(() => {})
          .finally(() => {
            inFlightRef.current = false;
          });
      }
    } catch (e) {
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    loadUserFromStorage(false);

    const handleAuthChange = () => {
      loadUserFromStorage(true);
    };

    window.addEventListener('storage', handleAuthChange);
    window.addEventListener('bvcec-auth-change', handleAuthChange);

    return () => {
      window.removeEventListener('storage', handleAuthChange);
      window.removeEventListener('bvcec-auth-change', handleAuthChange);
    };
  }, [loadUserFromStorage]);

  const updateUser = useCallback((newData) => {
    setUser((prev) => ({ ...prev, ...newData }));
  }, []);

  const refreshUser = useCallback(() => {
    loadUserFromStorage(true);
  }, [loadUserFromStorage]);

  const logout = useCallback(() => {
    try {
      localStorage.removeItem('bvcec-user-id');
      localStorage.removeItem('bvcec-user-email');
      localStorage.removeItem('bvcec-user-name');
      localStorage.removeItem('bvcec-user-role');
      localStorage.removeItem('bvcec-user-roll');
      localStorage.removeItem('bvcec-user-phone');
      localStorage.removeItem('bvcec-user-section');
      localStorage.removeItem('bvcec-user-section-id');
      localStorage.removeItem('nextgen-user-id');
      localStorage.removeItem('nextgen-user-email');
      localStorage.removeItem('nextgen-user-name');
      localStorage.removeItem('nextgen-user-role');
      localStorage.removeItem('nextgen-user-studentid');
      localStorage.removeItem('nextgen-user-dept');
      localStorage.removeItem('nextgen-user-section');
      localStorage.removeItem('nextgen-user-section-id');
      localStorage.removeItem('nextgen-user-batch');
      localStorage.removeItem('nextgen-user-points');
      setUser(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('bvcec-auth-change'));
      }
    } catch (e) {}
  }, []);

  return (
    <UserContext.Provider value={{ user, isLoading, updateUser, refreshUser, logout }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (!context) {
    return { user: null, isLoading: false, updateUser: () => {}, refreshUser: () => {}, logout: () => {} };
  }
  return context;
}

