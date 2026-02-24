
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'

// Load .env.local
dotenv.config({ path: path.resolve(__dirname, '../.env.local') })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase credentials in .env.local')
    process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function testConnection() {
    console.log('Testing connection to:', supabaseUrl)

    const { data, error } = await supabase.from('employees').select('count', { count: 'exact', head: true })

    if (error) {
        console.error('Connection Failed:', error.message)
        // Common error: Table does not exist
        if (error.code === '42P01') {
            console.error('Hint: Did you run the "supabase_schema.sql" script in Supabase SQL Editor?')
        }
    } else {
        console.log('Connection Successful!')
        console.log('Employees table accessible. Row count:', data) // data is null for head:true usually, count is in count
    }
}

testConnection()
