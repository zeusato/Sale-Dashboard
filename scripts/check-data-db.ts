
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(__dirname, '../.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY!
)

async function check() {
    const { data, error } = await supabase.from('employees').select('broker_id, branch_code, team_code').limit(5)
    if (error) {
        console.error(error)
    } else {
        console.table(data)
    }
}

check()
