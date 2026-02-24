'use server'

import { createClient, createServiceClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export type SalesRecordInput = {
    date: string
    broker_id: string
    broker_name: string
    team_code: string
    trading_value: number
    transaction_fee: number
    margin_fee: number
    nav: number
    debt: number
    total_assets: number
}

export type KpiRecordInput = {
    broker_id: string
    year: number
    month: number
    target_value: number
}

export async function saveSalesData(data: SalesRecordInput[]) {
    const supabase = await createClient()

    // Verify User Role (Optional for now, assuming authenticated internal user)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Unauthorized' }

    if (!data || data.length === 0) return { error: 'No data provided' }

    // Use upsert to handle potential re-runs if we had unique IDs, but we don't have unique IDs in source.
    // User requirement: "Dữ liệu sẽ được cộng dồn hoặc ghi đè nếu trùng ngày/mã?" - User didn't specify, I asked but no answer on this specific point.
    // Standard practice for daily dump is usually DELETE existing for that day & INSERT NEW.
    // Or just INSERT.
    // Given the "Report Period: From X to X", it implies we are importing data for a specific day.
    // If I import the same file twice, I probably want to replace the old data for that day to avoid duplicates.
    // Let's implement DELETE by DATE then INSERT.

    const targetDate = data[0].date

    // Use service-role client to bypass RLS for admin operations
    const adminClient = createServiceClient()

    // 1. Delete existing records for this date
    const { error: deleteError } = await adminClient
        .from('sales_records')
        .delete()
        .eq('report_date', targetDate)

    if (deleteError) {
        console.error('Delete Error:', deleteError)
        return { error: 'Failed to clear old data: ' + deleteError.message }
    }

    // 2. Map data to match DB columns
    const dbRecords = data.map(d => ({
        report_date: d.date,
        broker_id: d.broker_id,
        transaction_value: d.trading_value,
        transaction_fee: d.transaction_fee,
        margin_fee: d.margin_fee,
        nav: d.nav,
        debt: d.debt,
        total_assets: d.total_assets,
    }))

    // 3. Insert new records
    const { error: insertError } = await adminClient
        .from('sales_records')
        .insert(dbRecords)

    if (insertError) {
        console.error('Insert Error:', insertError)
        return { error: 'Failed to insert data: ' + insertError.message }
    }

    revalidatePath('/data')
    return { success: true, count: data.length }
}

export async function saveKpiDataAction(data: KpiRecordInput[]) {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Unauthorized' }

    if (!data || data.length === 0) return { error: 'No data provided' }

    const adminClient = createServiceClient()

    // 1. Fetch some context data for validation if needed
    // However, for batch import of hundreds of rows, per-row validation against DB 
    // might be slow. We'll do a basic sanitization and use UPSERT.

    const dbRecords = data.map(d => ({
        broker_id: d.broker_id,
        year: d.year,
        month: d.month,
        target_value: d.target_value
    }))

    // 2. Batch UPSERT
    const { error: upsertError } = await adminClient
        .from('kpis')
        .upsert(dbRecords, { onConflict: 'broker_id, year, month' })

    if (upsertError) {
        console.error('KPI Upsert Error:', upsertError)
        return { error: 'Failed to save KPI data: ' + upsertError.message }
    }

    revalidatePath('/sales')
    revalidatePath('/dashboard')

    return { success: true, count: data.length }
}

export async function checkNewBrokerIds(brokerIds: string[]) {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Unauthorized', newBrokerIds: [] }

    if (!brokerIds || brokerIds.length === 0) return { newBrokerIds: [] }

    // Get all existing broker_ids from employees table
    const { data: existingEmployees, error } = await supabase
        .from('employees')
        .select('broker_id')
        .in('broker_id', brokerIds)

    if (error) {
        console.error('Check broker IDs error:', error)
        return { error: 'Lỗi kiểm tra mã MG: ' + error.message, newBrokerIds: [] }
    }

    const existingIds = new Set(existingEmployees?.map(e => e.broker_id) || [])
    const newBrokerIds = brokerIds.filter(id => !existingIds.has(id))

    return { newBrokerIds }
}

export type NewEmployeeInput = {
    broker_id: string
    full_name: string
    team_code: string
    manager_id: string
    start_date?: string | null
    end_date?: string | null
}

export async function addNewEmployees(employees: NewEmployeeInput[]) {
    // Auth check via regular client
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Unauthorized', success: false }

    if (!employees || employees.length === 0) return { error: 'No data', success: false }

    // Use service-role client to bypass RLS for admin insert
    const adminClient = createServiceClient()
    const { error } = await adminClient
        .from('employees')
        .upsert(employees, { onConflict: 'broker_id' })

    if (error) {
        console.error('Add employees error:', error)
        return { error: 'Lỗi thêm nhân viên: ' + error.message, success: false }
    }

    return { success: true }
}
