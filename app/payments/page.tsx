import { supabase } from '@/lib/supabaseClient';
import RecordPaymentForm from './RecordPaymentForm';
import PaymentList from './PaymentList';

export const dynamic = 'force-dynamic';

export default async function PaymentsPage() {
    const { data: payments } = await supabase
        .from('payments')
        .select(`
      *,
      students (
        full_name,
        grade_class
      )
    `)
        .order('payment_date', { ascending: false });

    return (
        <div className="container animate-fade-in">
            <h1 className="text-3xl mb-8">Transactions & Payments</h1>

            <RecordPaymentForm />

            <section className="card">
                <h2 className="text-xl mb-4">Payment History</h2>
                <PaymentList payments={payments || []} />
            </section>
        </div>
    );
}
