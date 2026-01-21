'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useRouter } from 'next/navigation';

export default function FeeList({ fees }: { fees: any[] }) {
    const router = useRouter();
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState({ name: '', amount: '', term: '' });
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    // Filter fees based on search
    const filteredFees = fees.filter(f =>
        f.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        f.term?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        f.target_classes?.some((c: string) => c.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    const handleDelete = async (id: string, name: string) => {
        if (!confirm(`Are you sure you want to delete "${name}"? This will remove it from all students!`)) return;

        const { error } = await supabase.from('fee_categories').delete().eq('id', id);
        if (error) alert(error.message);
        else router.refresh();
    };

    const startEdit = (fee: any) => {
        setEditingId(fee.id);
        setEditForm({
            name: fee.name,
            amount: fee.default_amount,
            term: fee.term || ''
        });
    };

    const cancelEdit = () => {
        setEditingId(null);
        setEditForm({ name: '', amount: '', term: '' });
    };

    const saveEdit = async (id: string) => {
        setLoading(true);
        const { error } = await supabase
            .from('fee_categories')
            .update({
                name: editForm.name,
                default_amount: parseFloat(editForm.amount),
                term: editForm.term
            })
            .eq('id', id);

        if (error) alert(error.message);
        else {
            setEditingId(null);
            router.refresh();
        }
        setLoading(false);
    };

    return (
        <div className="space-y-4">
            {/* Search Bar */}
            <div className="flex gap-4 items-center">
                <input
                    type="text"
                    placeholder="Search by fee name, term, or class..."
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
                            <th>Fee Name</th>
                            <th>Terms</th>
                            <th>Classes</th>
                            <th>Amount</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredFees.length === 0 && (
                            <tr>
                                <td colSpan={5} className="text-center py-8 text-text-muted">
                                    {searchTerm ? 'No fees found matching your search' : 'No fees created yet'}
                                </td>
                            </tr>
                        )}
                        {filteredFees.map((fee) => (
                            <tr key={fee.id}>
                                {editingId === fee.id ? (
                                    <>
                                        <td>
                                            <input
                                                className="input py-1 px-2 text-sm"
                                                value={editForm.name}
                                                onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                                            />
                                        </td>
                                        <td>
                                            <input
                                                className="input py-1 px-2 text-sm"
                                                value={editForm.term}
                                                onChange={e => setEditForm({ ...editForm, term: e.target.value })}
                                            />
                                        </td>
                                        <td className="text-muted text-xs">
                                            (Cannot edit classes)
                                        </td>
                                        <td>
                                            <input
                                                type="number"
                                                className="input py-1 px-2 text-sm w-24"
                                                value={editForm.amount}
                                                onChange={e => setEditForm({ ...editForm, amount: e.target.value })}
                                            />
                                        </td>
                                        <td className="flex gap-2">
                                            <button onClick={() => saveEdit(fee.id)} disabled={loading} className="text-success hover:underline font-bold text-sm">
                                                Save
                                            </button>
                                            <button onClick={cancelEdit} disabled={loading} className="text-text-muted hover:underline text-sm">
                                                Cancel
                                            </button>
                                        </td>
                                    </>
                                ) : (
                                    <>
                                        <td className="font-semibold">{fee.name}</td>
                                        <td>
                                            <span className="badge bg-secondary bg-opacity-20 text-pink-300">
                                                {fee.term?.replace(/,/g, ', ') || 'All'}
                                            </span>
                                        </td>
                                        <td className="text-xs max-w-xs break-words">
                                            {fee.target_classes?.join(', ') || 'None'}
                                        </td>
                                        <td className="font-mono font-bold">${fee.default_amount}</td>
                                        <td className="flex gap-2">
                                            <button
                                                onClick={() => startEdit(fee)}
                                                className="text-primary hover:text-primary-hover text-sm"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                onClick={() => handleDelete(fee.id, fee.name)}
                                                className="text-danger hover:text-red-400 text-sm"
                                            >
                                                Delete
                                            </button>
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
