'use client';

import { useState } from 'react';

export default function DefaultersList({ defaulters }: { defaulters: any[] }) {
    const [searchTerm, setSearchTerm] = useState('');

    // Filter defaulters based on search
    const filteredDefaulters = defaulters.filter(s =>
        s.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.grade_class.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="space-y-4">
            {/* Search Bar */}
            {defaulters.length > 0 && (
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
            )}

            {defaulters.length === 0 ? (
                <p className="text-text-muted text-center py-8">Great news! No outstanding balances.</p>
            ) : (
                <div className="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Student</th>
                                <th>Class</th>
                                <th>Total Fees</th>
                                <th>Total Paid</th>
                                <th>Current Balance</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredDefaulters.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="text-center py-8 text-text-muted">
                                        No students found matching your search
                                    </td>
                                </tr>
                            ) : (
                                filteredDefaulters.map((student) => (
                                    <tr key={student.student_id}>
                                        <td className="font-semibold">{student.full_name}</td>
                                        <td><span className="badge bg-surface-hover text-text-main">{student.grade_class}</span></td>
                                        <td className="text-text-muted">${student.total_fees.toLocaleString()}</td>
                                        <td className="text-success">+${student.total_paid.toLocaleString()}</td>
                                        <td className="font-bold text-danger">-${student.current_balance.toLocaleString()}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
