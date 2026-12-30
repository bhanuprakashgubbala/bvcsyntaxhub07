import "./globals.css";
import { UserProvider } from "@/context/UserContext";

export const metadata = {
  title: "BVC SYNTAX HUB - Bonam Venkatachalam Engineering College (Autonomous)",
  description: "Smart Digital Lab Observation, Code Space & Academic Management System - BVCEC Odalarevu",
  icons: {
    icon: "/bvc-logo.png",
    apple: "/bvc-logo.png",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="atlas-scope bg-[#0B1014] text-white min-h-screen font-sans antialiased selection:bg-[#D4EE37]/30 selection:text-white">
        <UserProvider>
          {children}
        </UserProvider>
      </body>
    </html>
  );
}
