import { supabase } from '@/lib/supabaseClient';
import FeeManager from './FeeManager';


export const dynamic = 'force-dynamic';

export default async function FeesPage() {
    const { data: categories } = await supabase
        .from('fee_categories')
        .select('*')
        .order('created_at', { ascending: false });

    return (
        <div className="container animate-fade-in">
            <h1 className="text-3xl mb-8">Fee Management</h1>
            <FeeManager categories={categories || []} />
        </div>
    );
}
