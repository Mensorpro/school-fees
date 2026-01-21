'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useRouter } from 'next/navigation';

export default function PaymentList({ payments }: { payments: any[] }) {
    const router = useRouter();
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState({
        amount: '',
        payment_date: '',
        term: '',
        payment_method: '',
        receipt_number: ''
    });
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    // Filter payments based on search
    const filteredPayments = payments?.filter(p =>
        p.students?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.students?.grade_class?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.payment_method?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.receipt_number?.toLowerCase().includes(searchTerm.toLowerCase())
    ) || [];

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this payment?')) return;

        const { error } = await supabase.from('payments').delete().eq('id', id);
        if (error) alert(error.message);
        else router.refresh();
    };

    const startEdit = (p: any) => {
        setEditingId(p.id);
        setEditForm({
            amount: p.amount,
            payment_date: p.payment_date,
            term: p.term || 'Term 1',
            payment_method: p.payment_method || 'Cash',
            receipt_number: p.receipt_number || ''
        });
    };

    const cancelEdit = () => {
        setEditingId(null);
    };

    const saveEdit = async (id: string) => {
        setLoading(true);
        const { error } = await supabase
            .from('payments')
            .update({
                amount: parseFloat(editForm.amount),
                payment_date: editForm.payment_date,
                term: editForm.term,
                payment_method: editForm.payment_method,
                receipt_number: editForm.receipt_number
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
                    placeholder="Search by student name, class, method, or receipt..."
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
                            <th>Date</th>
                            <th>Student</th>
                            <th>Class</th>
                            <th>Term</th>
                            <th>Amount</th>
                            <th>Method</th>
                            <th>Receipt</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredPayments.length === 0 && (
                            <tr>
                                <td colSpan={8} className="text-center py-8 text-text-muted">
                                    {searchTerm ? 'No payments found matching your search' : 'No payments recorded yet'}
                                </td>
                            </tr>
                        )}
                        {filteredPayments.map((p) => (
                            <tr key={p.id}>
                                {editingId === p.id ? (
                                    <>
                                        <td>
                                            <input
                                                type="date"
                                                className="input py-1 px-2 text-xs w-28"
                                                value={editForm.payment_date}
                                                onChange={e => setEditForm({ ...editForm, payment_date: e.target.value })}
                                            />
                                        </td>
                                        <td className="text-muted text-xs">
                                            {p.students?.full_name}
                                        </td>
                                        <td className="text-muted text-xs">
                                            {p.students?.grade_class}
                                        </td>
                                        <td>
                                            <select
                                                className="input py-1 px-2 text-xs w-24"
                                                value={editForm.term}
                                                onChange={e => setEditForm({ ...editForm, term: e.target.value })}
                                            >
                                                <option>Term 1</option>
                                                <option>Term 2</option>
                                                <option>Term 3</option>
                                            </select>
                                        </td>
                                        <td>
                                            <input
                                                type="number"
                                                className="input py-1 px-2 text-xs w-24"
                                                value={editForm.amount}
                                                onChange={e => setEditForm({ ...editForm, amount: e.target.value })}
                                            />
                                        </td>
                                        <td>
                                            <select
                                                className="input py-1 px-2 text-xs w-20"
                                                value={editForm.payment_method}
                                                onChange={e => setEditForm({ ...editForm, payment_method: e.target.value })}
                                            >
                                                <option>Cash</option>
                                                <option>Bank</option>
                                                <option>Mobile Money</option>
                                            </select>
                                        </td>
                                        <td>
                                            <input
                                                type="text"
                                                className="input py-1 px-2 text-xs w-20"
                                                value={editForm.receipt_number}
                                                onChange={e => setEditForm({ ...editForm, receipt_number: e.target.value })}
                                            />
                                        </td>
                                        <td className="flex gap-2">
                                            <button onClick={() => saveEdit(p.id)} disabled={loading} className="text-success hover:underline font-bold text-xs">
                                                Save
                                            </button>
                                            <button onClick={cancelEdit} disabled={loading} className="text-text-muted hover:underline text-xs">
                                                Cancel
                                            </button>
                                        </td>
                                    </>
                                ) : (
                                    <>
                                        <td className="text-text-muted">{new Date(p.payment_date).toLocaleDateString()}</td>
                                        <td className="font-semibold">{p.students?.full_name || 'Unknown'}</td>
                                        <td><span className="badge bg-surface-hover text-text-muted">{p.students?.grade_class}</span></td>
                                        <td>{p.term || '-'}</td>
                                        <td className="font-bold text-success">+${p.amount.toLocaleString()}</td>
                                        <td className="text-text-muted text-sm">{p.payment_method}</td>
                                        <td className="font-mono text-xs text-primary">{p.receipt_number || '-'}</td>
                                        <td className="flex gap-2">
                                            <button
                                                onClick={() => startEdit(p)}
                                                className="text-primary hover:text-primary-hover text-sm"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                onClick={() => handleDelete(p.id)}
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
