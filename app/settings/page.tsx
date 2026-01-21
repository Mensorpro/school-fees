'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { Calendar, CheckCircle, Clock, AlertCircle } from 'lucide-react';

export default function SettingsPage() {
    const [terms, setTerms] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editDates, setEditDates] = useState({ start_date: '', end_date: '' });
    const [academicYear, setAcademicYear] = useState<number>(new Date().getFullYear());

    useEffect(() => {
        initializeTerms();
    }, []);

    const initializeTerms = async () => {
        // Current academic year is always the current calendar year
        const academicYr = new Date().getFullYear();
        setAcademicYear(academicYr);

        // Auto-ensure current year terms exist (using database function)
        await supabase.rpc('auto_ensure_current_year_terms');

        // Auto-assign fees for current term if not already assigned
        await supabase.rpc('auto_assign_fees_for_new_term');

        // Auto-promote students if it's a new year (after Term 3 ends)
        await supabase.rpc('auto_promote_students_if_new_year');

        // Fetch terms
        await fetchTerms(academicYr);
    };

    const fetchTerms = async (year: number) => {
        const { data } = await supabase
            .from('academic_terms')
            .select('*')
            .eq('year', year)
            .order('start_date', { ascending: true });

        if (data) setTerms(data);
        setLoading(false);
    };

    const startEdit = (term: any) => {
        setEditingId(term.id);
        setEditDates({
            start_date: term.start_date,
            end_date: term.end_date
        });
    };

    const cancelEdit = () => {
        setEditingId(null);
        setEditDates({ start_date: '', end_date: '' });
    };

    const saveEdit = async () => {
        if (!editDates.start_date || !editDates.end_date) {
            alert('Please fill in both dates');
            return;
        }

        const { error } = await supabase
            .from('academic_terms')
            .update({
                start_date: editDates.start_date,
                end_date: editDates.end_date
            })
            .eq('id', editingId);

        if (error) alert(error.message);
        else {
            cancelEdit();
            fetchTerms(academicYear);
        }
    };

    // Calculated Active/Next Term
    const now = new Date();
    const currentActive = terms.find(t => {
        const start = new Date(t.start_date);
        const end = new Date(t.end_date);
        return now >= start && now <= end;
    });

    const nextTerm = !currentActive ? terms.find(t => {
        const start = new Date(t.start_date);
        return start > now;
    }) : null;

    return (
        <div className="space-y-6 animate-fade-in pb-12">
            <header>
                <h1 className="text-3xl mb-2">System Settings</h1>
                <p className="text-text-muted">Academic Year {academicYear} - Terms auto-managed by system</p>
                <p className="text-xs text-text-muted mt-1">
                    Current Date: {new Date().toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                    })}
                </p>
            </header>

            {/* Current Status Card */}
            <div className="card bg-surface relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-5">
                    <Calendar size={150} className="text-primary" />
                </div>

                <h2 className="text-xl mb-6 flex items-center gap-2 text-text-muted font-bold uppercase tracking-wider text-xs">
                    <Clock className="text-primary" size={16} /> Current Status
                </h2>

                {loading ? (
                    <div className="z-10">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-warning/10 text-warning text-xs font-bold uppercase mb-2">
                            <AlertCircle size={12} />
                            Loading
                        </div>
                        <p className="text-2xl text-text-muted font-light">
                            Loading academic calendar...
                        </p>
                    </div>
                ) : currentActive ? (
                    <div className="z-10">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-success/10 text-success text-xs font-bold uppercase mb-2">
                            <span className="w-2 h-2 rounded-full bg-success animate-pulse"></span>
                            Active Term
                        </div>
                        <p className="text-5xl font-bold text-primary mb-2">
                            {currentActive.name}
                        </p>
                        <p className="text-2xl text-text-main font-medium mb-1">
                            Academic Year {currentActive.year}
                        </p>
                        <p className="text-text-muted mt-2 border-t border-border pt-2 w-fit">
                            {new Date(currentActive.start_date).toLocaleDateString()} — {new Date(currentActive.end_date).toLocaleDateString()}
                        </p>
                    </div>
                ) : nextTerm ? (
                    <div className="z-10">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-warning/10 text-warning text-xs font-bold uppercase mb-2">
                            <AlertCircle size={12} />
                            Holiday Period
                        </div>
                        <p className="text-3xl text-text-main font-light mb-2">
                            Next term starts soon
                        </p>
                        <p className="text-xl text-primary font-bold">
                            {nextTerm.name}
                        </p>
                        <p className="text-text-muted mt-2">
                            Starts: {new Date(nextTerm.start_date).toLocaleDateString()}
                        </p>
                    </div>
                ) : (
                    <div className="z-10">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-warning/10 text-warning text-xs font-bold uppercase mb-2">
                            <AlertCircle size={12} />
                            All Terms Completed
                        </div>
                        <p className="text-2xl text-text-muted font-light">
                            Academic year {academicYear} has ended
                        </p>
                    </div>
                )}
            </div>

            {/* Academic Calendar Table */}
            <div className="card bg-surface overflow-hidden">
                <div className="p-6 border-b border-border">
                    <h2 className="text-xl font-bold">Academic Year {academicYear}</h2>
                    <p className="text-sm text-text-muted">Click "Edit Dates" to adjust term dates if needed</p>
                </div>
                <div className="table-container border-none rounded-none">
                    <table className="w-full">
                        <thead className="bg-surface-hover">
                            <tr>
                                <th className="pl-6">Term</th>
                                <th>Start Date</th>
                                <th>End Date</th>
                                <th>Duration</th>
                                <th>Status</th>
                                <th className="pr-6 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {terms.map(term => {
                                const start = new Date(term.start_date);
                                const end = new Date(term.end_date);
                                const isActive = now >= start && now <= end;
                                const isEditing = editingId === term.id;
                                const duration = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));

                                return (
                                    <tr
                                        key={term.id}
                                        className={`transition-colors ${isActive ? 'bg-primary/5' : ''} ${isEditing ? 'bg-surface-hover border-l-4 border-l-primary' : ''}`}
                                    >
                                        <td className="pl-6 font-bold text-lg text-text-main">{term.name}</td>
                                        <td>
                                            {isEditing ? (
                                                <input
                                                    type="date"
                                                    className="input py-1 px-2 text-sm"
                                                    value={editDates.start_date}
                                                    onChange={e => setEditDates({ ...editDates, start_date: e.target.value })}
                                                />
                                            ) : (
                                                <span className="text-text-muted text-sm font-mono">
                                                    {new Date(term.start_date).toLocaleDateString()}
                                                </span>
                                            )}
                                        </td>
                                        <td>
                                            {isEditing ? (
                                                <input
                                                    type="date"
                                                    className="input py-1 px-2 text-sm"
                                                    value={editDates.end_date}
                                                    onChange={e => setEditDates({ ...editDates, end_date: e.target.value })}
                                                />
                                            ) : (
                                                <span className="text-text-muted text-sm font-mono">
                                                    {new Date(term.end_date).toLocaleDateString()}
                                                </span>
                                            )}
                                        </td>
                                        <td className="text-text-muted text-sm">
                                            {duration} days
                                        </td>
                                        <td>
                                            {isActive ? (
                                                <span className="badge bg-success/20 text-success flex items-center gap-1 w-fit text-xs px-2 py-1">
                                                    <CheckCircle size={10} /> Active Now
                                                </span>
                                            ) : start > now ? (
                                                <span className="text-xs text-warning font-medium">
                                                    Upcoming
                                                </span>
                                            ) : (
                                                <span className="text-xs text-text-muted font-medium opacity-50">
                                                    Completed
                                                </span>
                                            )}
                                        </td>
                                        <td className="pr-6 text-right">
                                            {isEditing ? (
                                                <div className="flex gap-2 justify-end">
                                                    <button
                                                        onClick={saveEdit}
                                                        className="text-success hover:underline text-sm font-bold"
                                                    >
                                                        Save
                                                    </button>
                                                    <button
                                                        onClick={cancelEdit}
                                                        className="text-text-muted hover:underline text-sm"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => startEdit(term)}
                                                    className="text-primary hover:text-primary-hover text-sm"
                                                >
                                                    Edit Dates
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
