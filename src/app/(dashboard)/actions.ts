'use server'

import { createServiceClient } from '@/lib/supabase/server'

export type DashboardStats = {
    yearlySales: number
    yearlySalesChange: number | null
    yearlyFees: number
    yearlyFeesChange: number | null
    monthlySales: number
    monthlySalesChange: number | null
    monthlyFees: number
    monthlyFeesChange: number | null
    mgCount: number
    ctvCount: number
}

export async function getDashboardStats(): Promise<DashboardStats> {
    const supabase = createServiceClient()

    const now = new Date()
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth() + 1 // 1-indexed
    const prevYear = currentYear - 1
    const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1
    const prevMonthYear = currentMonth === 1 ? currentYear - 1 : currentYear

    // Format date ranges
    const yearStart = `${currentYear}-01-01`
    const yearEnd = `${currentYear}-12-31`
    const prevYearStart = `${prevYear}-01-01`
    const prevYearEnd = `${prevYear}-12-31`

    // Use first day of next month with lt() to avoid invalid dates (e.g. Feb 31)
    const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1
    const nextMonthYear = currentMonth === 12 ? currentYear + 1 : currentYear
    const monthStart = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`
    const monthEndExcl = `${nextMonthYear}-${String(nextMonth).padStart(2, '0')}-01`

    const prevNextMonth = prevMonth === 12 ? 1 : prevMonth + 1
    const prevNextMonthYear = prevMonth === 12 ? prevMonthYear + 1 : prevMonthYear
    const prevMonthStart = `${prevMonthYear}-${String(prevMonth).padStart(2, '0')}-01`
    const prevMonthEndExcl = `${prevNextMonthYear}-${String(prevNextMonth).padStart(2, '0')}-01`

    // Fetch all in parallel
    const [
        currentYearData,
        prevYearData,
        currentMonthData,
        prevMonthData,
        employeesData,
    ] = await Promise.all([
        // Current year totals
        supabase
            .from('sales_records')
            .select('transaction_value, transaction_fee')
            .gte('report_date', yearStart)
            .lte('report_date', yearEnd),
        // Previous year totals
        supabase
            .from('sales_records')
            .select('transaction_value, transaction_fee')
            .gte('report_date', prevYearStart)
            .lte('report_date', prevYearEnd),
        // Current month totals
        supabase
            .from('sales_records')
            .select('transaction_value, transaction_fee')
            .gte('report_date', monthStart)
            .lt('report_date', monthEndExcl),
        // Previous month totals
        supabase
            .from('sales_records')
            .select('transaction_value, transaction_fee')
            .gte('report_date', prevMonthStart)
            .lt('report_date', prevMonthEndExcl),
        // Employee counts
        supabase
            .from('employees')
            .select('broker_id'),
    ])

    // Sum helper
    const sumField = (rows: any[] | null, field: string): number => {
        if (!rows) return 0
        return rows.reduce((acc, row) => acc + (Number(row[field]) || 0), 0)
    }

    // Calculate % change helper
    const pctChange = (current: number, previous: number): number | null => {
        if (previous === 0) return current > 0 ? 100 : null
        return ((current - previous) / previous) * 100
    }

    const yearlySales = sumField(currentYearData.data, 'transaction_value')
    const prevYearlySales = sumField(prevYearData.data, 'transaction_value')
    const yearlyFees = sumField(currentYearData.data, 'transaction_fee')
    const prevYearlyFees = sumField(prevYearData.data, 'transaction_fee')

    const monthlySales = sumField(currentMonthData.data, 'transaction_value')
    const prevMonthlySales = sumField(prevMonthData.data, 'transaction_value')
    const monthlyFees = sumField(currentMonthData.data, 'transaction_fee')
    const prevMonthlyFees = sumField(prevMonthData.data, 'transaction_fee')

    // Count MG vs CTV by broker_id pattern
    const employees = employeesData.data || []
    const mgCount = employees.filter((e: any) => /^MG\d/i.test(e.broker_id)).length
    const ctvCount = employees.filter((e: any) => !/^MG\d/i.test(e.broker_id)).length

    return {
        yearlySales,
        yearlySalesChange: pctChange(yearlySales, prevYearlySales),
        yearlyFees,
        yearlyFeesChange: pctChange(yearlyFees, prevYearlyFees),
        monthlySales,
        monthlySalesChange: pctChange(monthlySales, prevMonthlySales),
        monthlyFees,
        monthlyFeesChange: pctChange(monthlyFees, prevMonthlyFees),
        mgCount,
        ctvCount,
    }
}

export type TeamSalesData = {
    team_code: string
    team_name: string
    sales: number
    fees: number
}

export async function getTeamSalesData(period: 'year' | 'month' = 'year', dateStr?: string): Promise<TeamSalesData[]> {
    const supabase = createServiceClient()

    const today = new Date()
    const targetDate = dateStr ? new Date(dateStr) : today
    const currentYear = targetDate.getFullYear()
    const currentMonth = targetDate.getMonth() + 1

    let startDate: string
    let endDate: string

    if (period === 'month') {
        const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1
        const nextMonthYear = currentMonth === 12 ? currentYear + 1 : currentYear
        startDate = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`
        endDate = `${nextMonthYear}-${String(nextMonth).padStart(2, '0')}-01` // Exlusive for lt()
    } else {
        startDate = `${currentYear}-01-01`
        endDate = `${currentYear + 1}-01-01` // Exclusive for lt()
    }

    // Fetch sales records filtered by period
    const { data: salesData } = await supabase
        .from('sales_records')
        .select('broker_id, transaction_value, transaction_fee')
        .gte('report_date', startDate)
        .lt('report_date', endDate)

    // Fetch all employees to map team
    const { data: employees } = await supabase
        .from('employees')
        .select('broker_id, team_code')

    // Fetch all teams to get team names
    const { data: teams } = await supabase
        .from('teams')
        .select('team_code, team_name')

    if (!salesData || !employees || !teams) return []

    // 1. Create broker_id -> team_code map
    const brokerTeamMap: Record<string, string> = {}
    employees.forEach((emp: any) => {
        brokerTeamMap[emp.broker_id] = emp.team_code
    })

    // 2. Create team_code -> team_name map
    const teamNameMap: Record<string, string> = {}
    teams.forEach((t: any) => {
        teamNameMap[t.team_code] = t.team_name
    })

    // 3. Aggregate by team
    const teamAgg: Record<string, { sales: number; fees: number, name: string }> = {}

    for (const row of salesData) {
        const teamCode = brokerTeamMap[row.broker_id]
        if (!teamCode) continue // Skip if no team found

        if (!teamAgg[teamCode]) {
            teamAgg[teamCode] = {
                sales: 0,
                fees: 0,
                name: teamNameMap[teamCode] || teamCode // Fallback to code if name not found
            }
        }
        teamAgg[teamCode].sales += Number(row.transaction_value) || 0
        teamAgg[teamCode].fees += Number(row.transaction_fee) || 0
    }

    // 4. Convert to array and sort descending by sales
    return Object.entries(teamAgg)
        .map(([team_code, data]) => ({
            team_code,
            team_name: data.name,
            sales: data.sales,
            fees: data.fees,
        }))
        .sort((a, b) => b.sales - a.sales)
}

export type TopBrokerData = {
    broker_id: string
    full_name: string
    team_code: string | null
    sales: number
    fees: number
}

export async function getTopBrokers(period: 'year' | 'month' = 'year', dateStr?: string): Promise<TopBrokerData[]> {
    // ... (unchanged setup) ... 
    // This tool call only replaces the end of the file, I need to match the context carefully or use the whole function. 
    // I will use a smaller chunk to just update the type and the mapping logic at the end.
    // But `getTopBrokers` is long. I'll target the interface and the return map.

    // Actually, I need to see the file content again to be precise with line numbers or context.
    // The previous view_file output (Step 770) shows lines up to 293.
    // I will replace `TopBrokerData` definition and the final mapping block.

    // Let's use the content from Step 770/781.
    // I'll replace the type definition and the bottom part of the function.

    const supabase = createServiceClient()

    const today = new Date()
    const targetDate = dateStr ? new Date(dateStr) : today
    const currentYear = targetDate.getFullYear()
    const currentMonth = targetDate.getMonth() + 1

    let startDate: string
    let endDate: string

    if (period === 'month') {
        const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1
        const nextMonthYear = currentMonth === 12 ? currentYear + 1 : currentYear
        startDate = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`
        endDate = `${nextMonthYear}-${String(nextMonth).padStart(2, '0')}-01`
    } else {
        startDate = `${currentYear}-01-01`
        endDate = `${currentYear + 1}-01-01`
    }

    // 1. Fetch all sales records for the period
    const { data: salesData } = await supabase
        .from('sales_records')
        .select('broker_id, transaction_value, transaction_fee')
        .gte('report_date', startDate)
        .lt('report_date', endDate)

    if (!salesData) return []

    // 2. Aggregate by broker_id
    const brokerAgg: Record<string, { sales: number; fees: number }> = {}
    for (const row of salesData) {
        if (!row.broker_id) continue

        if (!brokerAgg[row.broker_id]) {
            brokerAgg[row.broker_id] = { sales: 0, fees: 0 }
        }
        brokerAgg[row.broker_id].sales += Number(row.transaction_value) || 0
        brokerAgg[row.broker_id].fees += Number(row.transaction_fee) || 0
    }

    // 3. Convert to array, sort desc, take top 10
    const topBrokers = Object.entries(brokerAgg)
        .map(([broker_id, data]) => ({
            broker_id,
            sales: data.sales,
            fees: data.fees,
        }))
        .sort((a, b) => b.sales - a.sales)
        .slice(0, 10)

    if (topBrokers.length === 0) return []

    // 4. Fetch names and team codes for top 10 brokers
    const brokerIds = topBrokers.map(b => b.broker_id)
    const { data: employees } = await supabase
        .from('employees')
        .select('broker_id, full_name, team_code')
        .in('broker_id', brokerIds)

    const nameMap: Record<string, { name: string, team: string | null }> = {}
    if (employees) {
        employees.forEach((emp: any) => {
            nameMap[emp.broker_id] = {
                name: emp.full_name,
                team: emp.team_code || null
            }
        })
    }

    // 5. Combine data
    return topBrokers.map(broker => ({
        ...broker,
        full_name: nameMap[broker.broker_id]?.name || broker.broker_id,
        team_code: nameMap[broker.broker_id]?.team || null,
    }))
}
