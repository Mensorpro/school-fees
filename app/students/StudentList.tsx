'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useRouter } from 'next/navigation';

export default function StudentList({ students, showInactive = false }: { students: any[], showInactive?: boolean }) {
    const router = useRouter();
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState({ full_name: '', grade_class: '' });
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    // Filter students based on search
    const filteredStudents = students.filter(s =>
        s.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.grade_class.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleTransfer = async (id: string, name: string) => {
        if (!confirm(`Mark ${name} as left?\n\nThis will:\n- Stop charging them fees\n- Keep their payment history\n- They won't be promoted next year`)) return;

        const { error } = await supabase
            .from('students')
            .update({
                active: false,
                transfer_date: new Date().toISOString().split('T')[0]
            })
            .eq('id', id);

        if (error) alert(error.message);
        else router.refresh();
    };

    const handleUndoTransfer = async (id: string, name: string) => {
        if (!confirm(`Reactivate ${name}?\n\nThis will:\n- Start charging them fees again\n- Include them in promotions\n- Show them in active student list`)) return;

        const { error, data: student } = await supabase
            .from('students')
            .update({
                active: true,
                transfer_date: null
            })
            .eq('id', id)
            .select('id, grade_class')
            .single();

        if (error) {
            alert(error.message);
            return;
        }

        // Assign current and future term fees
        const today = new Date().toISOString().split('T')[0];
        const { data: fees } = await supabase
            .from('fee_categories')
            .select('id, default_amount, term_id, academic_terms!inner(start_date, end_date)')
            .contains('target_classes', [student.grade_class])
            .eq('is_active', true)
            .gte('academic_terms.end_date', today);

        if (fees && fees.length > 0) {
            const assignments = fees.map(f => ({
                student_id: student.id,
                fee_category_id: f.id,
                amount: f.default_amount,
                term_id: f.term_id
            }));
            await supabase.from('fee_assignments').insert(assignments);
        }

        router.refresh();
    };

    const startEdit = (s: any) => {
        setEditingId(s.id);
        setEditForm({ full_name: s.full_name, grade_class: s.grade_class });
    };

    const cancelEdit = () => {
        setEditingId(null);
    };

    const saveEdit = async (id: string) => {
        setLoading(true);

        const oldClass = students.find(s => s.id === id)?.grade_class;
        const newClass = editForm.grade_class;
        const classChanged = oldClass !== newClass;

        const { error } = await supabase
            .from('students')
            .update({
                full_name: editForm.full_name,
                grade_class: editForm.grade_class
            })
            .eq('id', id);

        if (error) {
            alert(error.message);
            setLoading(false);
            return;
        }

        // If class changed, reassign fees
        if (classChanged) {
            // Delete old fee assignments
            await supabase.from('fee_assignments').delete().eq('student_id', id);

            // Assign new fees for current and future terms
            const today = new Date().toISOString().split('T')[0];
            const { data: fees } = await supabase
                .from('fee_categories')
                .select('id, default_amount, term_id, academic_terms!inner(start_date, end_date)')
                .contains('target_classes', [newClass])
                .eq('is_active', true)
                .gte('academic_terms.end_date', today);

            if (fees && fees.length > 0) {
                const assignments = fees.map(f => ({
                    student_id: id,
                    fee_category_id: f.id,
                    amount: f.default_amount,
                    term_id: f.term_id
                }));
                await supabase.from('fee_assignments').insert(assignments);
            }
        }

        setEditingId(null);
        router.refresh();
        setLoading(false);
    };

    return (
        <div className="space-y-4">
            {/* Search Bar */}
            <div className="flex gap-4 items-center">
                <input
                    type="text"
                    placeholder="Search by name or class..."
                    className="input flex-1"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
                {searchTerm && (
                    <button
                        onClick={() => setSearchTerm('')}
                        className="text-sm text-text-muted hover:text-text-main"
                    >
                        Clear
                    </button>
                )}
            </div>

            <div className="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Name</th>
                            <th>Class</th>
                            <th>Balance</th>
                            <th>Joined</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredStudents.length === 0 && (
                            <tr>
                                <td colSpan={6} className="text-center py-8 text-text-muted">
                                    {searchTerm ? 'No students found matching your search' : 'No students enrolled yet'}
                                </td>
                            </tr>
                        )}
                        {filteredStudents.map((s) => (
                            <tr key={s.id}>
                                {editingId === s.id ? (
                                    <>
                                        <td className="font-mono text-xs text-text-muted">{s.id.slice(0, 8)}...</td>
                                        <td>
                                            <input
                                                className="input py-1 px-2 text-sm"
                                                value={editForm.full_name}
                                                onChange={e => setEditForm({ ...editForm, full_name: e.target.value })}
                                            />
                                        </td>
                                        <td>
                                            <select
                                                className="input py-1 px-2 text-sm w-24"
                                                value={editForm.grade_class}
                                                onChange={e => setEditForm({ ...editForm, grade_class: e.target.value })}
                                            >
                                                {['P.1', 'P.2', 'P.3', 'P.4', 'P.5', 'P.6', 'P.7'].map(c => (
                                                    <option key={c} value={c}>{c}</option>
                                                ))}
                                            </select>
                                        </td>
                                        <td className="text-text-muted text-xs">
                                            {s.previous_balance > 0 ? `+$${s.previous_balance.toFixed(2)}` :
                                                s.previous_balance < 0 ? `$${s.previous_balance.toFixed(2)}` : '$0'}
                                        </td>
                                        <td className="text-text-muted">{new Date(s.created_at).toLocaleDateString()}</td>
                                        <td className="flex gap-2">
                                            <button onClick={() => saveEdit(s.id)} disabled={loading} className="text-success hover:underline font-bold text-sm">
                                                Save
                                            </button>
                                            <button onClick={cancelEdit} disabled={loading} className="text-text-muted hover:underline text-sm">
                                                Cancel
                                            </button>
                                        </td>
                                    </>
                                ) : (
                                    <>
                                        <td className="font-mono text-xs text-text-muted">{s.id.slice(0, 8)}...</td>
                                        <td className="font-semibold">
                                            {s.full_name}
                                            {!s.active && <span className="ml-2 text-xs bg-warning/20 text-warning px-2 py-0.5 rounded">Left</span>}
                                        </td>
                                        <td><span className="badge bg-primary/20 text-primary">{s.grade_class}</span></td>
                                        <td>
                                            {s.previous_balance !== undefined && s.previous_balance !== 0 ? (
                                                <span className={`text-sm font-medium ${s.previous_balance > 0 ? 'text-danger' : 'text-success'}`}>
                                                    ${Math.abs(s.previous_balance).toLocaleString()}
                                                </span>
                                            ) : (
                                                <span className="text-text-muted text-sm">-</span>
                                            )}
                                        </td>
                                        <td className="text-text-muted">{new Date(s.created_at).toLocaleDateString()}</td>
                                        <td className="flex gap-2">
                                            <button
                                                onClick={() => startEdit(s)}
                                                className="text-primary hover:text-primary-hover text-sm"
                                            >
                                                Edit
                                            </button>
                                            {s.active ? (
                                                <button
                                                    onClick={() => handleTransfer(s.id, s.full_name)}
                                                    className="text-warning hover:text-warning/80 text-sm"
                                                >
                                                    Left
                                                </button>
                                            ) : (
                                                <button
                                                    onClick={() => handleUndoTransfer(s.id, s.full_name)}
                                                    className="text-success hover:text-success/80 text-sm font-bold"
                                                >
                                                    Reactivate
                                                </button>
                                            )}
                                        </td>
                                    </>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
