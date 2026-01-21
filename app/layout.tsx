import './globals.css';
import Sidebar from './components/Sidebar';
import { ThemeProvider } from './components/providers';

export const metadata = {
  title: 'School Fee Ledger',
  description: 'MVP School Fee Management System',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      {/* 
        Layout: Flex Row
        - Sidebar: Fixed width (defined in component)
        - Main: Flex-1 (takes remaining space)
      */}
      <body className="bg-background text-text-main antialiased overflow-hidden">
        <ThemeProvider>
          {/* Main Application Shell */}
          <div className="flex h-screen w-full">
            <Sidebar />
            <main className="flex-1 h-full overflow-y-auto relative flex flex-col">
              <div className="flex-1 p-8 max-w-7xl mx-auto w-full">
                {children}
              </div>
            </main>
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
