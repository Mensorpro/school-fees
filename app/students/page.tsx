import { supabase } from '@/lib/supabaseClient';
import AddStudentForm from './AddStudentForm';
import StudentList from './StudentList';

export const dynamic = 'force-dynamic';

export default async function StudentsPage({ searchParams }: { searchParams: Promise<{ showInactive?: string }> }) {
    const params = await searchParams;
    const showInactive = params.showInactive === 'true';

    // Fetch students based on filter
    const query = supabase
        .from('students')
        .select('*')
        .eq('graduated', false)
        .order('created_at', { ascending: false });

    if (!showInactive) {
        query.eq('active', true);
    }

    const { data: students } = await query;

    // Get current term to calculate previous balance
    const today = new Date().toISOString().split('T')[0];
    const { data: currentTerm } = await supabase
        .from('academic_terms')
        .select('id')
        .lte('start_date', today)
        .gte('end_date', today)
        .single();

    // Fetch balances for each student (previous terms only)
    const studentsWithBalances = await Promise.all(
        (students || []).map(async (student) => {
            // Get fees from previous terms (not current term)
            const { data: prevFees } = await supabase
                .from('fee_assignments')
                .select('amount')
                .eq('student_id', student.id)
                .neq('term_id', currentTerm?.id || '');

            // Get payments from previous terms (not current term)
            const { data: prevPayments } = await supabase
                .from('payments')
                .select('amount')
                .eq('student_id', student.id)
                .neq('term_id', currentTerm?.id || '');

            const totalPrevFees = prevFees?.reduce((sum, f) => sum + parseFloat(f.amount), 0) || 0;
            const totalPrevPaid = prevPayments?.reduce((sum, p) => sum + parseFloat(p.amount), 0) || 0;
            const previousBalance = student.opening_balance + totalPrevFees - totalPrevPaid;

            return {
                ...student,
                previous_balance: previousBalance
            };
        })
    );

    return (
        <div className="container animate-fade-in">
            <h1 className="text-3xl mb-8">Student Management</h1>

            <AddStudentForm />

            <section className="card">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl">Enrolled Students</h2>
                    <a
                        href={showInactive ? '/students' : '/students?showInactive=true'}
                        className="text-sm text-primary hover:underline"
                    >
                        {showInactive ? 'Hide Left Students' : 'Show Left Students'}
                    </a>
                </div>
                <StudentList students={studentsWithBalances || []} showInactive={showInactive} />
            </section>
        </div>
    );
}
