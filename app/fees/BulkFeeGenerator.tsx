'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useRouter } from 'next/navigation';

export default function BulkFeeGenerator() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [feeName, setFeeName] = useState('');
    const [defaultAmount, setDefaultAmount] = useState('');

    const classes = ['P.1', 'P.2', 'P.3', 'P.4', 'P.5', 'P.6', 'P.7'];
    const terms = ['Term 1', 'Term 2', 'Term 3'];

    // Matrix: Class -> Term -> Amount (string)
    const [matrix, setMatrix] = useState<Record<string, Record<string, string>>>({});

    const handleFill = () => {
        if (!defaultAmount) return;
        const newMatrix: any = {};
        classes.forEach(c => {
            newMatrix[c] = {};
            terms.forEach(t => {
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

    const handleSubmit = async () => {
        if (!feeName) {
            alert('Please enter a Fee Name');
            return;
        }
        setLoading(true);

        // 1. Group by Amount + Terms
        // We want to create minimal records.
        // Map: Amount -> { Term -> [Classes] }
        // Actually simpler:
        // Flatten to list of { class, term, amount }
        const flatList: { cls: string, term: string, amount: number }[] = [];

        classes.forEach(c => {
            terms.forEach(t => {
                const val = matrix[c]?.[t];
                if (val && parseFloat(val) > 0) {
                    flatList.push({ cls: c, term: t, amount: parseFloat(val) });
                }
            });
        });

        if (flatList.length === 0) {
            alert('No amounts entered.');
            setLoading(false);
            return;
        }

        // 2. Grouping Algorithm
        // Group by (Amount). Then Sub-group by (Set of Terms) ??
        // Simplest robust strategy:
        // Group by [Amount, Classes] is hard because classes vary per term?
        // Let's Group by [Amount, Term].
        // For each Term, Group by Amount.

        // Key: "Amount|Term" -> Classes[]
        const groupings: Record<string, string[]> = {};

        flatList.forEach(item => {
            const key = `${item.amount}|${item.term}`; // e.g. "500|Term 1"
            if (!groupings[key]) groupings[key] = [];
            groupings[key].push(item.cls);
        });

        // Now we have e.g.
        // "500|Term 1" -> [P1, P2, P3]
        // "600|Term 1" -> [P4]
        // "500|Term 2" -> [P1, P2, P3]

        // Optimization: Can we merge terms?
        // If "500|Term 1" has [P1,P2] and "500|Term 2" has [P1,P2] -> "500|Term 1,Term 2" -> [P1,P2]
        // Let's create an intermediate "Rule" object

        interface Rule { amount: number; terms: string[]; classes: string[] }
        let rules: Rule[] = [];

        Object.entries(groupings).forEach(([key, clsList]) => {
            const [amtStr, term] = key.split('|');
            const amount = parseFloat(amtStr);
            const sortedClasses = clsList.sort().join(','); // signature

            // Check if we already have a rule for this Amount + ClassSet
            const existing = rules.find(r => r.amount === amount && r.classes.sort().join(',') === sortedClasses);
            if (existing) {
                existing.terms.push(term);
            } else {
                rules.push({ amount, terms: [term], classes: clsList });
            }
        });

        // 3. Create Categories
        let createdCount = 0;
        for (const rule of rules) {
            const termString = rule.terms.sort().join(',');

            // Check duplication logic (optional but good safety)
            // We rely on the backend constraint to fail if exact duplicate?
            // Or our previous client check?
            // Since we allow same name if classes different, we are good.
            // But what if same name, same class, same term? "Tuition" P1 T1 exists.
            // We should maybe catch errors gracefully.

            const { data: feeCat, error } = await supabase.from('fee_categories').insert({
                name: feeName,
                default_amount: rule.amount,
                term: termString,
                target_classes: rule.classes
            }).select().single();

            if (error) {
                console.error('Error creating group:', rule, error);
                // Continues...
            } else {
                createdCount++;
                // Auto-assign to active, non-graduated students only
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
                        amount: rule.amount
                    }));
                    await supabase.from('fee_assignments').insert(assignments);
                }
            }
        }

        alert(`Processed! Created ${createdCount} new fee rules covering ${flatList.length} slots.`);
        setMatrix({});
        setFeeName('');
        setDefaultAmount('');
        router.refresh();
        setLoading(false);
    };

    return (
        <div className="card h-full border-t-4 border-t-primary">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                ⚡ Full Year Fee Wizard
            </h3>
            <p className="text-xs text-text-muted mb-4">
                Rapidly create fees for all classes and terms at once.
                Perfect for setting up "Tuition" for the whole year.
            </p>

            <div className="space-y-4">
                <div className="flex gap-4 items-end">
                    <div className="flex-1">
                        <label className="block text-sm text-text-muted mb-1">Fee Name</label>
                        <input
                            className="input"
                            placeholder="e.g. Tuition 2026"
                            value={feeName}
                            onChange={(e) => setFeeName(e.target.value)}
                        />
                    </div>
                    <div className="flex-1">
                        <label className="block text-sm text-text-muted mb-1">Default Amount</label>
                        <input
                            type="number"
                            className="input"
                            placeholder="$$$"
                            value={defaultAmount}
                            onChange={(e) => setDefaultAmount(e.target.value)}
                        />
                    </div>
                    <button type="button" onClick={handleFill} className="btn btn-secondary py-2">
                        Fill All
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr>
                                <th className="p-2 text-left">Class</th>
                                {terms.map(t => <th key={t} className="p-2 text-center">{t}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {classes.map(cls => (
                                <tr key={cls} className="border-b border-border/50">
                                    <td className="font-bold p-2">{cls}</td>
                                    {terms.map(t => (
                                        <td key={t} className="p-1">
                                            <input
                                                className="input text-xs py-1 px-2 text-center w-full bg-background"
                                                placeholder="-"
                                                value={matrix[cls]?.[t] || ''}
                                                onChange={(e) => updateCell(cls, t, e.target.value)}
                                            />
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <button
                    onClick={handleSubmit}
                    disabled={loading}
                    className="btn btn-primary w-full py-3 text-lg shadow-lg hover:shadow-primary/20 transition-all font-bold"
                >
                    {loading ? 'Generating Structure...' : '🚀 Generate Full Year Structure'}
                </button>
            </div>
        </div>
    );
}
