'use client';

import Sidebar from "@/components/Sidebar";
import TopNav from "@/components/TopNav";
import AtlasBackdrop from "@/components/atlas/AtlasBackdrop";
import { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";

export default function UserLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const isFullScreen = pathname === '/user/codespace';
  const isCarouselHome = pathname === '/user';
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    try {
      const role = (localStorage.getItem('bvcec-user-role') || localStorage.getItem('nextgen-user-role') || '').toUpperCase();
      const id = localStorage.getItem('bvcec-user-id') || localStorage.getItem('nextgen-user-id');

      if (!id && !role) {
        router.replace('/login?role=student');
        return;
      }

      if (role === 'FACULTY') {
        router.replace('/faculty');
        return;
      }
      if (role === 'HOD') {
        router.replace('/hod');
        return;
      }
    } catch (e) {
      console.warn('UserLayout role guard error:', e);
    }
  }, [router]);

  // Keep Sidebar & TopNav mounted in the same tree position across all /user/* routes for instant transitions
  const backdropImage = pathname?.startsWith('/user/codearena')
    ? '/showcase/codearena.jpg'
    : pathname?.startsWith('/user/tasks')
      ? '/showcase/labs.jpg'
      : pathname?.startsWith('/user/visualizer')
        ? '/showcase/visualizer.jpg'
        : pathname?.startsWith('/user/leaderboard')
          ? '/showcase/leaderboard.jpg'
          : pathname?.startsWith('/user/assessments')
            ? '/showcase/assessments.jpg'
            : '/showcase/codespace.jpg';

  return (
    <div className="relative min-h-screen bg-[#0B1014] font-sans text-white">
      {!isCarouselHome && <AtlasBackdrop image={backdropImage} blur="md" dim={0.72} />}
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      <div className="relative z-10 flex flex-col min-h-screen w-full">
        <div className={isCarouselHome ? "absolute top-0 left-0 right-0 z-40" : ""}>
          <TopNav overlay={isCarouselHome} onToggleSidebar={() => setIsSidebarOpen(prev => !prev)} isSidebarOpen={isSidebarOpen} />
        </div>
        <main
          className={
            isCarouselHome
              ? "w-full"
              : isFullScreen
                ? "flex-1 w-full p-0 m-0 max-w-none overflow-hidden"
                : "flex-1 px-4 sm:px-6 py-6 w-full max-w-7xl mx-auto atlas-fade-in"
          }
        >
          {children}
        </main>
      </div>
    </div>
  );
}
