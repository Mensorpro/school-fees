'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { Calendar } from 'lucide-react';

interface TermSelectorProps {
    onTermChange: (termId: string | null) => void;
    selectedTermId?: string | null;
}

export default function TermSelector({ onTermChange, selectedTermId }: TermSelectorProps) {
    const [terms, setTerms] = useState<any[]>([]);
    const [activeTerm, setActiveTerm] = useState<any>(null);

    useEffect(() => {
        const fetchTerms = async () => {
            const { data } = await supabase
                .from('academic_terms')
                .select('*')
                .order('year', { ascending: false })
                .order('start_date', { ascending: true });

            if (data) {
                setTerms(data);
                // Find active term
                const now = new Date();
                const active = data.find(t => {
                    const start = new Date(t.start_date);
                    const end = new Date(t.end_date);
                    return now >= start && now <= end;
                });
                setActiveTerm(active);

                // Auto-select active term if no selection
                if (!selectedTermId && active) {
                    onTermChange(active.id);
                }
            }
        };
        fetchTerms();
    }, []);

    return (
        <div className="flex items-center gap-3">
            <Calendar size={18} className="text-text-muted" />
            <select
                className="input py-2 px-3 text-sm bg-surface border-border"
                value={selectedTermId || ''}
                onChange={(e) => onTermChange(e.target.value || null)}
            >
                <option value="">All Terms</option>
                {terms.map(term => (
                    <option key={term.id} value={term.id}>
                        {term.name} {term.year}
                        {activeTerm?.id === term.id ? ' (Active)' : ''}
                    </option>
                ))}
            </select>
        </div>
    );
}
