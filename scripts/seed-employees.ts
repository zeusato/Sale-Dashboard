
import * as XLSX from 'xlsx'
import path from 'path'
import fs from 'fs'
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

// Load .env.local
dotenv.config({ path: path.resolve(__dirname, '../.env.local') })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
    console.error('Missing Supabase credentials (URL or SERVICE_ROLE_KEY) in .env.local')
    process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

const FILE_PATH = path.resolve(__dirname, '../MG039-LMG-Danhsachremiser (tính đến 10.02).xls')

type EmployeeImportData = {
    broker_id: string
    full_name: string
    branch_code?: number | null
    manager_id?: string | null
    team_code?: string | null
    start_date?: string | null
    end_date?: string | null
}

function parseDateString(val: any): string | null {
    if (!val) return null
    let str = String(val).trim()

    // Handle "30000101"
    if (str === '30000101') return '3000-01-01'

    if (str.length === 8 && /^\d+$/.test(str)) {
        const p1 = str.slice(0, 4) // Year
        const p2 = str.slice(4, 6) // Month
        const p3 = str.slice(6, 8) // Day
        if (parseInt(p2) >= 1 && parseInt(p2) <= 12 && parseInt(p3) >= 1 && parseInt(p3) <= 31) {
            return `${p1}-${p2}-${p3}`
        }
        // Check DDMMYYYY
        const d1 = str.slice(0, 2)
        const d2 = str.slice(2, 4)
        const d3 = str.slice(4, 8)
        if (parseInt(d2) >= 1 && parseInt(d2) <= 12 && parseInt(d1) >= 1 && parseInt(d1) <= 31) {
            return `${d3}-${d2}-${d1}`
        }
    }
    const d = new Date(val)
    if (!isNaN(d.getTime())) return d.toISOString().split('T')[0]
    return null
}

async function seed() {
    console.log('Reading file:', FILE_PATH)
    if (!fs.existsSync(FILE_PATH)) {
        console.error('File not found!')
        return
    }

    const workbook = XLSX.readFile(FILE_PATH)
    const sheetName = workbook.SheetNames[0]
    const worksheet = workbook.Sheets[sheetName]
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][]

    const employees: EmployeeImportData[] = []

    for (let i = 0; i < jsonData.length; i++) {
        const row = jsonData[i]
        if (!row[0] || String(row[0]).includes('Mã user') || String(row[0]).includes('DANH SÁCH')) continue

        employees.push({
            broker_id: String(row[0]),
            branch_code: row[1] ? Number(row[1]) : null,
            full_name: String(row[2]),
            manager_id: row[3] ? String(row[3]) : null,
            team_code: row[4] ? String(row[4]) : null,
            start_date: parseDateString(row[5]),
            end_date: parseDateString(row[6]),
        })
    }

    console.log(`Prepared ${employees.length} records.`)

    const BATCH_SIZE = 100

    // PASS 1: Insert without manager_id
    console.log('PASS 1: Inserting employees (manager_id = null)...')
    for (let i = 0; i < employees.length; i += BATCH_SIZE) {
        const batch = employees.slice(i, i + BATCH_SIZE).map(e => ({
            ...e,
            manager_id: null // Remove manager dependency for first pass
        }))

        const { error } = await supabase
            .from('employees')
            .upsert(batch, { onConflict: 'broker_id' })

        if (error) console.error(`Pass 1 Batch ${i} Error:`, error.message)
        else console.log(`Pass 1: Upserted batch ${i}`)
    }

    // PASS 2: Update with manager_id
    console.log('PASS 2: Linking managers...')
    // Only need to update records that actually have a manager_id
    const employeesWithManager = employees.filter(e => e.manager_id)

    for (let i = 0; i < employeesWithManager.length; i += BATCH_SIZE) {
        const batch = employeesWithManager.slice(i, i + BATCH_SIZE)
        const { error } = await supabase
            .from('employees')
            .upsert(batch, { onConflict: 'broker_id' }) // Upsert updates existing records

        if (error) console.error(`Pass 2 Batch ${i} Error:`, error.message)
        else console.log(`Pass 2: Linked batch ${i}`)
    }

    console.log('Seeding completed.')
}

seed()
