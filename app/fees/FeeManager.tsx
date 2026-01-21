'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useRouter } from 'next/navigation';
import FeeWizard from './FeeWizard';

interface FeeManagerProps {
    categories: any[];
}

export default function FeeManager({ categories }: FeeManagerProps) {
    const router = useRouter();
    const [wizardName, setWizardName] = useState('');
    const [wizardMatrix, setWizardMatrix] = useState<Record<string, Record<string, string>>>({});
    const [isLoading, setIsLoading] = useState(false);

    // 1. Group Raw Categories by Name (for the History List)
    // 1. Group Raw Categories by Name
    // We also want to know which one is currently "Active" in DB
    const distinctFeeGroups = Array.from(new Set(categories.map(c => c.name))).map(name => {
        const rows = categories.filter(c => c.name === name);
        // If *any* row in this group is active, we consider the group active.
        const isActive = rows.some(r => r.is_active);
        return { name, isActive };
    });

    // Auto-load the ACTIVE structure on mount
    useEffect(() => {
        if (!wizardName) {
            const activeGroup = distinctFeeGroups.find(g => g.isActive);
            if (activeGroup) {
                handleLoad(activeGroup.name);
            } else if (distinctFeeGroups.length > 0) {
                // Fallback: If none active, maybe load most recent? 
                // User said "Load the one in use". If none marked, we might wait or load first.
                // Let's load first to ensure "Never Empty".
                handleLoad(distinctFeeGroups[0].name);
            }
        }
    }, [categories]);

    const handleLoad = (name: string) => {
        // Construct Matrix from existing DB records
        // Find all records with this name
        const relatedFees = categories.filter(c => c.name === name);

        const newMatrix: Record<string, Record<string, string>> = {};

        relatedFees.forEach(fee => {
            const amount = fee.default_amount.toString();
            const terms = fee.term ? fee.term.split(',') : [];
            const classes = fee.target_classes || [];

            classes.forEach((cls: string) => {
                if (!newMatrix[cls]) newMatrix[cls] = {};
                terms.forEach((t: string) => {
                    newMatrix[cls][t] = amount;
                });
            });
        });

        setWizardName(name);
        setWizardMatrix(newMatrix);

        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleSelect = async (name: string) => {
        setIsLoading(true);
        // 1. Load into Wizard (Visual)
        handleLoad(name);

        // 2. Set Active in DB (Logic)
        // Reset all to false
        await supabase.from('fee_categories').update({ is_active: false }).neq('id', 0); // Updates all
        // Set current to true
        await supabase.from('fee_categories').update({ is_active: true }).eq('name', name);

        router.refresh();
        setIsLoading(false);
    };

    const handleDeleteGroup = async (name: string) => {
        if (!confirm(`Are you sure you want to delete ALL fees named "${name}"? This removes debts from students!`)) return;
        setIsLoading(true);
        const { error } = await supabase.from('fee_categories').delete().eq('name', name);
        if (error) alert(error.message);
        else router.refresh();
        setIsLoading(false);
    };

    // Save Logic (Update to set Active=true on save)
    const handleSave = async (name: string, matrix: Record<string, Record<string, string>>, termIds: Record<string, string>) => {
        // Check if we're modifying an existing fee structure
        const existingFee = categories.find(c => c.name === name);

        if (existingFee) {
            const confirmed = confirm(
                `⚠️ WARNING: You are about to replace the existing "${name}" fee structure.\n\n` +
                `This will:\n` +
                `- Delete all old fees with this name\n` +
                `- Remove old fee assignments from students\n` +
                `- Create new fees based on your changes\n` +
                `- Assign new fees to all active students\n\n` +
                `Student balances will be recalculated automatically.\n\n` +
                `Are you sure you want to continue?`
            );

            if (!confirmed) return;
        }

        setIsLoading(true);

        // 1. Transform Matrix to List
        const flatList: { cls: string, term: string, amount: number, termId: string }[] = [];
        const classes = ['P.1', 'P.2', 'P.3', 'P.4', 'P.5', 'P.6', 'P.7'];
        const terms = ['Term 1', 'Term 2', 'Term 3'];

        classes.forEach(c => {
            terms.forEach(t => {
                const val = matrix[c]?.[t];
                const termId = termIds[t];
                if (val && parseFloat(val) > 0 && termId) {
                    flatList.push({ cls: c, term: t, amount: parseFloat(val), termId });
                }
            });
        });

        if (flatList.length === 0) {
            alert('No amounts to save.');
            setIsLoading(false);
            return;
        }

        // 2. Atomic Replace logic
        const { error: deleteError } = await supabase.from('fee_categories').delete().eq('name', name);
        if (deleteError) {
            alert('Error clearing old fees: ' + deleteError.message);
            setIsLoading(false);
            return;
        }

        // Deactivate others
        await supabase.from('fee_categories').update({ is_active: false }).neq('id', 0);

        // 3. Optimize Grouping (Reduce DB Rows)
        const groupings: Record<string, string[]> = {};

        flatList.forEach(item => {
            const key = `${item.amount}|${item.term}|${item.termId}`;
            if (!groupings[key]) groupings[key] = [];
            groupings[key].push(item.cls);
        });

        // Merge Terms if same amount/classes
        interface Rule { amount: number; terms: string[]; termIds: string[]; classes: string[] }
        let rules: Rule[] = [];

        Object.entries(groupings).forEach(([key, clsList]) => {
            const [amtStr, term, termId] = key.split('|');
            const amount = parseFloat(amtStr);
            const sortedClasses = clsList.sort().join(',');

            const existing = rules.find(r => r.amount === amount && r.classes.sort().join(',') === sortedClasses);
            if (existing) {
                existing.terms.push(term);
                existing.termIds.push(termId);
            } else {
                rules.push({ amount, terms: [term], termIds: [termId], classes: clsList });
            }
        });

        // 4. Insert New Rules (Marked Active!)
        for (const rule of rules) {
            const termString = rule.terms.sort().join(',');
            // Use first termId if multiple (or we could create separate records)
            const primaryTermId = rule.termIds[0];

            const { data: feeCat, error } = await supabase.from('fee_categories').insert({
                name: name,
                default_amount: rule.amount,
                term: termString,
                term_id: primaryTermId,
                target_classes: rule.classes,
                is_active: true
            }).select().single();

            if (!error && feeCat) {
                // Only assign fees for current or future terms (terms that haven't ended)
                const today = new Date().toISOString().split('T')[0];
                const { data: termData } = await supabase
                    .from('academic_terms')
                    .select('end_date')
                    .eq('id', primaryTermId)
                    .single();

                // Only assign if term hasn't ended yet
                if (termData && termData.end_date >= today) {
                    // Auto-assign to active, non-graduated students only with term_id
                    const { data: students } = await supabase
                        .from('students')
                        .select('id, grade_class')
                        .in('grade_class', rule.classes)
                        .eq('active', true)
                        .eq('graduated', false);

                    if (students?.length) {
                        const assignments = students.map(s => ({
                            student_id: s.id,
                            fee_category_id: feeCat.id,
                            amount: rule.amount,
                            term_id: primaryTermId
                        }));
                        await supabase.from('fee_assignments').insert(assignments);
                    }
                }
            }
        }

        alert('Fee Structure Saved & Activated!');
        router.refresh();
        setIsLoading(false);
    };

    return (
        <div className="space-y-8 animate-fade-in">
            {/* The Wizard (Top) */}
            <FeeWizard
                initialName={wizardName}
                initialMatrix={wizardMatrix}
                onSave={handleSave}
                isLoading={isLoading}
            />

            {/* History List (Bottom) */}
            <div className="card">
                <h3 className="text-xl font-bold mb-4">Saved Fee Structures</h3>
                <div className="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Fee Name</th>
                                <th>Selection</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {distinctFeeGroups.length === 0 && (
                                <tr><td colSpan={3} className="text-center p-4">No fees recorded yet.</td></tr>
                            )}
                            {distinctFeeGroups.map(group => (
                                <tr key={group.name} className={group.isActive ? 'bg-success/10' : ''}>
                                    <td className="font-bold text-lg">
                                        {group.name}
                                        {group.isActive && <span className="ml-2 text-xs bg-success text-white px-2 py-1 rounded-full">In Use</span>}
                                    </td>
                                    <td>
                                        {group.isActive ? (
                                            <span className="font-bold text-success flex items-center gap-1">
                                                ✅ Active
                                            </span>
                                        ) : (
                                            <button
                                                onClick={() => handleSelect(group.name)}
                                                disabled={isLoading}
                                                className="btn btn-primary text-xs py-1 px-4 shadow-sm"
                                            >
                                                Select
                                            </button>
                                        )}
                                    </td>
                                    <td>
                                        <button
                                            onClick={() => handleDeleteGroup(group.name)}
                                            className="text-danger hover:underline text-sm font-bold opacity-50 hover:opacity-100"
                                        >
                                            Delete
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
