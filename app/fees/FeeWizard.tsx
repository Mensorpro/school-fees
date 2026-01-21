'use client';
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';

interface FeeWizardProps {
    initialName?: string;
    initialMatrix?: Record<string, Record<string, string>>;
    onSave: (name: string, matrix: Record<string, Record<string, string>>, termIds: Record<string, string>) => Promise<void>;
    isLoading?: boolean;
}

export default function FeeWizard({ initialName = '', initialMatrix = {}, onSave, isLoading = false }: FeeWizardProps) {
    const [feeName, setFeeName] = useState(initialName);
    const [defaultAmount, setDefaultAmount] = useState('');
    const [matrix, setMatrix] = useState<Record<string, Record<string, string>>>(initialMatrix);
    const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
    const [selectedTerms, setSelectedTerms] = useState<string[]>([]);
    const [academicTerms, setAcademicTerms] = useState<any[]>([]);
    const [termIds, setTermIds] = useState<Record<string, string>>({});

    const classes = ['P.1', 'P.2', 'P.3', 'P.4', 'P.5', 'P.6', 'P.7'];
    const terms = ['Term 1', 'Term 2', 'Term 3'];

    // Fetch academic terms on mount
    useEffect(() => {
        const fetchTerms = async () => {
            const { data } = await supabase
                .from('academic_terms')
                .select('*')
                .order('year', { ascending: false });
            if (data) {
                setAcademicTerms(data);
                // Map term names to IDs for current year
                const currentYear = new Date().getFullYear();
                const mapping: Record<string, string> = {};
                data.forEach(t => {
                    if (t.year === currentYear) {
                        mapping[t.name] = t.id;
                    }
                });
                setTermIds(mapping);
            }
        };
        fetchTerms();
    }, []);

    // Update state when initial props change (e.g. loading a template)
    useEffect(() => {
        if (initialName) setFeeName(initialName);
        if (initialMatrix) setMatrix(initialMatrix);
    }, [initialName, initialMatrix]);

    const handleFill = () => {
        if (!defaultAmount) return;
        const targetClasses = selectedClasses.length ? selectedClasses : classes;
        const targetTerms = selectedTerms.length ? selectedTerms : terms;
        const newMatrix: any = { ...matrix };
        targetClasses.forEach(c => {
            if (!newMatrix[c]) newMatrix[c] = {};
            targetTerms.forEach(t => {
                newMatrix[c][t] = defaultAmount;
            });
        });
        setMatrix(newMatrix);
    };

    const updateCell = (cls: string, term: string, val: string) => {
        setMatrix(prev => ({
            ...prev,
            [cls]: {
                ...(prev[cls] || {}),
                [term]: val
            }
        }));
    };

    const handleSave = () => {
        if (!feeName) {
            alert('Please enter a Fee Name');
            return;
        }
        if (Object.keys(termIds).length === 0) {
            alert('No academic terms found. Please create terms in Settings first.');
            return;
        }
        onSave(feeName, matrix, termIds);
    };

    const toggleSelection = (value: string, items: string[], setItems: React.Dispatch<React.SetStateAction<string[]>>) => {
        setItems(prev => (prev.includes(value) ? prev.filter(item => item !== value) : [...prev, value]));
    };

    return (
        <div className="card h-full border-t-4 border-t-primary shadow-xl">
            <h3 className="text-xl font-bold mb-4 text-primary">
                Fee Structure Wizard
            </h3>
            <p className="text-sm text-text-muted mb-6">
                Define the fee structure for the entire academic year. Use "Fill Selected Cells" for speed, then adjust individual amounts.
            </p>

            <div className="space-y-6">
                <div className="bg-surface p-4 rounded-lg border border-border">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end mb-4">
                        <div className="md:col-span-1">
                            <label className="block text-sm font-bold text-text-muted mb-1">Fee Name</label>
                            <input
                                className="input font-bold"
                                placeholder="e.g. Tuition 2026"
                                value={feeName}
                                onChange={(e) => setFeeName(e.target.value)}
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-text-muted mb-1">Default Amount</label>
                            <input
                                type="number"
                                className="input"
                                placeholder="Enter amount"
                                value={defaultAmount}
                                onChange={(e) => setDefaultAmount(e.target.value)}
                            />
                        </div>
                        <button type="button" onClick={handleFill} className="btn btn-secondary py-2 font-bold">
                            Fill Selected Cells
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-border/50">
                        {/* Terms First */}
                        <div>
                            <label className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
                                1. Apply to Terms (Select)
                            </label>
                            <div className="flex flex-wrap gap-3">
                                {terms.map(t => (
                                    <label key={t} className="flex items-center gap-2 text-sm cursor-pointer hover:text-primary">
                                        <input
                                            type="checkbox"
                                            className="checkbox checkbox-primary"
                                            checked={selectedTerms.includes(t)}
                                            onChange={() => toggleSelection(t, selectedTerms, setSelectedTerms)}
                                        />
                                        {t}
                                    </label>
                                ))}
                            </div>
                        </div>

                        {/* Classes Second */}
                        <div>
                            <label className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
                                2. Apply to Classes (Select)
                            </label>
                            <div className="flex flex-wrap gap-3">
                                {classes.map(cls => (
                                    <label key={cls} className="flex items-center gap-2 text-sm cursor-pointer hover:text-primary">
                                        <input
                                            type="checkbox"
                                            className="checkbox checkbox-primary"
                                            checked={selectedClasses.includes(cls)}
                                            onChange={() => toggleSelection(cls, selectedClasses, setSelectedClasses)}
                                        />
                                        {cls}
                                    </label>
                                ))}
                            </div>
                        </div>
                    </div>
                    <p className="text-xs text-text-muted mt-2 italic">
                        * Leave selections empty to fill ALL.
                    </p>
                </div>

                <div className="overflow-x-auto border rounded-lg">
                    <table className="w-full text-sm">
                        <thead className="bg-surface">
                            <tr>
                                <th className="p-3 text-left font-bold text-text-muted border-b border-border">Class</th>
                                {terms.map(t => <th key={t} className="p-3 text-center font-bold text-text-muted border-b border-border border-l">{t}</th>)}
                                <th className="p-3 text-center font-bold text-primary border-b border-border border-l">Yr Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {classes.map(cls => {
                                const rowTotal = terms.reduce((sum, t) => sum + (parseFloat(matrix[cls]?.[t] || '0') || 0), 0);
                                return (
                                    <tr key={cls} className="hover:bg-surface/50 transition-colors">
                                        <td className="font-bold p-3 border-b border-border">{cls}</td>
                                        {terms.map(t => (
                                            <td key={t} className="p-1 border-b border-border border-l">
                                                <input
                                                    className="input text-sm py-2 px-2 text-center w-full bg-transparent focus:bg-background focus:ring-2 focus:ring-primary border-none"
                                                    placeholder="-"
                                                    value={matrix[cls]?.[t] || ''}
                                                    onChange={(e) => updateCell(cls, t, e.target.value)}
                                                />
                                            </td>
                                        ))}
                                        <td className="p-3 border-b border-border border-l text-center font-bold text-primary">
                                            {rowTotal > 0 ? rowTotal.toLocaleString() : '-'}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                <div className="flex justify-end">
                    <button
                        onClick={handleSave}
                        disabled={isLoading}
                        className="btn btn-primary px-8 py-3 text-lg font-bold shadow-lg hover:shadow-primary/30 transition-all flex items-center gap-2"
                    >
                        {isLoading ? 'Processing...' : 'Save Fee Structure'}
                    </button>
                </div>
            </div>
        </div>
    );
}
