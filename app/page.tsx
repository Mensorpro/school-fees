import { supabase } from '@/lib/supabaseClient';
import DefaultersList from './DefaultersList';

// Force dynamic rendering to get fresh data on every request
export const dynamic = 'force-dynamic';

export default async function Dashboard() {
  // Fetch active students with balances > 0 (only active, non-graduated students)
  const { data: activeStudents } = await supabase
    .from('students')
    .select('id')
    .eq('active', true)
    .eq('graduated', false);

  const activeStudentIds = activeStudents?.map(s => s.id) || [];

  // Fetch defaulters (balance > 0) - only active students
  const { data: defaulters, error } = await supabase
    .from('student_balances')
    .select('*')
    .in('student_id', activeStudentIds)
    .gt('current_balance', 0)
    .order('current_balance', { ascending: false });

  if (error) {
    console.error('Error fetching defaulters:', JSON.stringify(error, null, 2));
  }

  const totalOutstanding = defaulters?.reduce((sum, s) => sum + (s.current_balance || 0), 0) || 0;

  return (
    <div className="container animate-fade-in">
      <header className="mb-8 flex justify-between items-end">
        <div>
          <h1 className="text-3xl mb-2">Dashboard</h1>
          <p className="text-text-muted">Overview of outstanding fees</p>
        </div>
        <div className="card bg-surface px-6 py-4 border-primary border">
          <p className="text-sm text-text-muted uppercase font-bold tracking-wider">Total Arrears</p>
          <p className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-danger to-warning">
            ${totalOutstanding.toLocaleString()}
          </p>
        </div>
      </header>

      <section className="card">
        <h2 className="text-xl mb-4 text-danger flex items-center gap-2">
          <span>⚠️</span> Defaulters List
        </h2>

        <DefaultersList defaulters={defaulters || []} />
      </section>
    </div>
  );
}
