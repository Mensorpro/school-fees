'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, GraduationCap, Banknote, CreditCard, User, Sun, Moon, Settings } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

export default function Sidebar() {
    const pathname = usePathname();
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);

    // Prevent hydration mismatch
    useEffect(() => {
        setMounted(true);
    }, []);

    const navItems = [
        { name: 'Dashboard', href: '/', icon: <LayoutDashboard size={20} /> },
        { name: 'Students', href: '/students', icon: <GraduationCap size={20} /> },
        { name: 'Fees Structure', href: '/fees', icon: <Banknote size={20} /> },
        { name: 'Payments', href: '/payments', icon: <CreditCard size={20} /> },
        { name: 'Settings', href: '/settings', icon: <Settings size={20} /> },
    ];

    return (
        <aside className="w-64 h-full bg-surface border-r border-border flex flex-col shrink-0 transition-all duration-300">
            {/* Logo Area */}
            <div className="p-6 border-b border-border/50">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white font-bold shadow-lg shadow-primary/20">
                        <span className="text-xl">L</span>
                    </div>
                    <div>
                        <h1 className="font-bold text-lg tracking-tight text-text-main leading-none">
                            Fee Ledger
                        </h1>
                        <span className="text-xs text-text-muted font-medium">Finance Admin</span>
                    </div>
                </div>
            </div>

            {/* Navigation */}
            <nav className="flex-1 px-3 py-6 space-y-1">
                <div className="text-[10px] font-bold text-text-muted uppercase tracking-wider mb-2 px-3 opacity-70">
                    Main Menu
                </div>
                {navItems.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                        <Link
                            key={item.name}
                            href={item.href}
                            className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-200 group ${isActive
                                ? 'bg-primary/10 text-primary border-r-2 border-primary'
                                : 'text-text-muted hover:text-text-main hover:bg-surface-hover'
                                }`}
                        >
                            <span className={`transition-colors ${isActive ? 'text-primary' : 'text-text-muted group-hover:text-primary'}`}>
                                {item.icon}
                            </span>
                            {item.name}
                        </Link>
                    );
                })}
            </nav>

            {/* User Profile & Theme Toggle */}
            <div className="p-4 border-t border-border/50 space-y-2">

                {/* Theme Toggle Button */}
                {mounted && (
                    <button
                        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                        className="w-full flex items-center gap-3 px-2 py-2 rounded-lg text-text-muted hover:bg-surface-hover hover:text-primary transition-colors text-xs font-medium"
                    >
                        {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                        <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
                    </button>
                )}

                <div className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-surface-hover cursor-pointer transition-colors">
                    <div className="w-8 h-8 rounded-full bg-surface-hover flex items-center justify-center border border-border">
                        <User size={16} className="text-text-muted" />
                    </div>
                    <div className="overflow-hidden">
                        <p className="text-sm font-medium text-text-main truncate">Administrator</p>
                        <p className="text-[10px] text-text-muted truncate">admin@school.com</p>
                    </div>
                </div>
            </div>
        </aside>
    );
}
