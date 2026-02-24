
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://ntkgnwqnaxxjfqpgtifc.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im50a2dud3FuYXh4amZxcGd0aWZjIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MDg0MTg4NCwiZXhwIjoyMDg2NDE3ODg0fQ.MsMBTH9rUUPuTLQtKVKWys-dkExCpMEjPLsvO42eFnc'

const supabase = createClient(supabaseUrl, supabaseKey)

async function cleanup() {
    console.log('Deleting employees with branch_code != 100...')

    // 1. Get the list of broker_ids to delete
    const { data: employeesToDelete, error: fetchError } = await supabase
        .from('employees')
        .select('broker_id')
        .neq('branch_code', 100)

    if (fetchError) {
        console.error('Fetch error:', fetchError)
        return
    }

    if (!employeesToDelete || employeesToDelete.length === 0) {
        console.log('No records to delete.')
        return
    }

    const brokerIds = employeesToDelete.map(e => e.broker_id)
    console.log(`Found ${brokerIds.length} records to delete.`)

    // 2. Delete/Nullify references in 'profiles' first (if any)
    // Assuming we want to keep profiles but maybe unlink them? Or delete them? 
    // Given the request "xóa tất cả các record", implying we don't need them. 
    // But profiles are users. Let's try to set broker_id to null in profiles first.

    console.log('Unlinking profiles...')
    const { error: unlinkError } = await supabase
        .from('profiles')
        .update({ broker_id: null }) // Or delete if appropriate, but update is safer for now
        .in('broker_id', brokerIds)

    if (unlinkError) {
        console.error('Unlink error:', unlinkError)
        // Proceeding might fail, but let's try
    }

    // 3. Delete from employees
    const { error: deleteError } = await supabase
        .from('employees')
        .delete()
        .neq('branch_code', 100)

    if (deleteError) {
        console.error('Delete error:', deleteError)
    } else {
        console.log('Deletion complete.')
    }
}

cleanup()
