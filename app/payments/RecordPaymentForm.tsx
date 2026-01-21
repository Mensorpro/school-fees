'use client';
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useRouter } from 'next/navigation';

export default function RecordPaymentForm() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [students, setStudents] = useState<any[]>([]);
    const [filteredStudents, setFilteredStudents] = useState<any[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [showDropdown, setShowDropdown] = useState(false);
    const [academicTerms, setAcademicTerms] = useState<any[]>([]);
    const [formData, setFormData] = useState({
        studentId: '',
        studentName: '',
        amount: '',
        method: 'Cash',
        termId: '',
        receipt: ''
    });

    useEffect(() => {
        const fetchData = async () => {
            // Only fetch active, non-graduated students
            const { data: studentsData } = await supabase
                .from('students')
                .select('id, full_name, grade_class')
                .eq('active', true)
                .eq('graduated', false)
                .order('full_name');
            if (studentsData) {
                setStudents(studentsData);
                setFilteredStudents(studentsData);
            }

            // Get only current year terms
            const currentYear = new Date().getFullYear();
            const { data: termsData } = await supabase
                .from('academic_terms')
                .select('*')
                .eq('year', currentYear)
                .order('start_date', { ascending: true });

            if (termsData) {
                setAcademicTerms(termsData);

                const now = new Date();

                // Find active term (today is between start and end)
                const activeTerm = termsData.find(t => {
                    const start = new Date(t.start_date);
                    const end = new Date(t.end_date);
                    return now >= start && now <= end;
                });

                // If active term found, use it
                if (activeTerm) {
                    setFormData(prev => ({ ...prev, termId: activeTerm.id }));
                } else {
                    // Otherwise, find next upcoming term
                    const nextTerm = termsData.find(t => {
                        const start = new Date(t.start_date);
                        return start > now;
                    });
                    if (nextTerm) {
                        setFormData(prev => ({ ...prev, termId: nextTerm.id }));
                    }
                }
            }
        };
        fetchData();
    }, []);

    const handleSearchChange = (value: string) => {
        setSearchTerm(value);
        setShowDropdown(true);

        if (value.trim() === '') {
            setFilteredStudents(students);
        } else {
            const filtered = students.filter(s =>
                s.full_name.toLowerCase().includes(value.toLowerCase()) ||
                s.grade_class.toLowerCase().includes(value.toLowerCase())
            );
            setFilteredStudents(filtered);
        }
    };

    const selectStudent = (student: any) => {
        setFormData({ ...formData, studentId: student.id, studentName: student.full_name });
        setSearchTerm(`${student.full_name} (${student.grade_class})`);
        setShowDropdown(false);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        const { error } = await supabase.from('payments').insert([{
            student_id: formData.studentId,
            amount: parseFloat(formData.amount),
            payment_method: formData.method,
            term_id: formData.termId || null,
            receipt_number: formData.receipt,
            payment_date: new Date().toISOString()
        }]);

        if (error) alert('Error recording payment: ' + error.message);
        else {
            setFormData({ ...formData, amount: '', receipt: '', studentId: '', studentName: '' });
            setSearchTerm('');
            router.refresh();
        }
        setLoading(false);
    };

    return (
        <form onSubmit={handleSubmit} className="card mb-10">
            <h3 className="text-xl font-bold mb-6">Record New Payment</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2 relative">
                    <label className="block text-sm text-text-muted mb-1">Student</label>
                    <input
                        type="text"
                        className="input"
                        placeholder="Type to search student name or class..."
                        value={searchTerm}
                        onChange={(e) => handleSearchChange(e.target.value)}
                        onFocus={() => setShowDropdown(true)}
                        required
                    />
                    {showDropdown && filteredStudents.length > 0 && (
                        <div className="absolute z-10 w-full mt-1 bg-surface border border-border rounded-md shadow-lg max-h-60 overflow-y-auto">
                            {filteredStudents.map(student => (
                                <div
                                    key={student.id}
                                    className="px-4 py-2 hover:bg-surface-hover cursor-pointer transition-colors"
                                    onClick={() => selectStudent(student)}
                                >
                                    <span className="font-medium">{student.full_name}</span>
                                    <span className="text-text-muted text-sm ml-2">({student.grade_class})</span>
                                </div>
                            ))}
                        </div>
                    )}
                    {showDropdown && filteredStudents.length === 0 && searchTerm && (
                        <div className="absolute z-10 w-full mt-1 bg-surface border border-border rounded-md shadow-lg p-4 text-center text-text-muted">
                            No students found
                        </div>
                    )}
                </div>

                <div>
                    <label className="block text-sm text-text-muted mb-1">Amount</label>
                    <input
                        type="number"
                        required
                        className="input"
                        placeholder="Enter amount"
                        value={formData.amount}
                        onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    />
                </div>

                <div>
                    <label className="block text-sm text-text-muted mb-1">Term</label>
                    <select
                        className="input bg-background"
                        value={formData.termId}
                        onChange={(e) => setFormData({ ...formData, termId: e.target.value })}
                        required
                    >
                        <option value="">-- Select Term --</option>
                        {academicTerms.map(term => {
                            const now = new Date();
                            const start = new Date(term.start_date);
                            const end = new Date(term.end_date);
                            const isActive = now >= start && now <= end;

                            return (
                                <option key={term.id} value={term.id}>
                                    {term.name} {term.year} {isActive ? '(Active)' : ''}
                                </option>
                            );
                        })}
                    </select>
                </div>

                <div>
                    <label className="block text-sm text-text-muted mb-1">Payment Method</label>
                    <select
                        className="input bg-background"
                        value={formData.method}
                        onChange={(e) => setFormData({ ...formData, method: e.target.value })}
                    >
                        <option value="Cash">Cash</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Mobile Money">Mobile Money</option>
                        <option value="Cheque">Cheque</option>
                    </select>
                </div>

                <div>
                    <label className="block text-sm text-text-muted mb-1">Receipt No. (Optional)</label>
                    <input
                        type="text"
                        className="input"
                        placeholder="e.g. RCP-1001"
                        value={formData.receipt}
                        onChange={(e) => setFormData({ ...formData, receipt: e.target.value })}
                    />
                </div>
            </div>

            <div className="mt-6 flex justify-end">
                <button type="submit" disabled={loading} className="btn btn-primary px-8">
                    {loading ? 'Processing...' : 'Record Payment'}
                </button>
            </div>
        </form>
    );
}
