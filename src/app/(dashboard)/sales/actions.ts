'use server'

import { createServiceClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export type SaleKpiPerformance = {
    id: string; // broker_id or team_code
    name: string;
    actual: number; // Total sales (personal + ctv for brokers, all for teams)
    personal_sales?: number; // MG's own sales (brokers only)
    ctv_sales?: number; // Sales from RE managed by this MG (brokers only)
    target: number;
    parent_id?: string; // team_code for brokers
    type: 'TEAM' | 'BROKER';
    branch_name?: string;
    branch_code?: number;
}

export async function getSalesKpiPerformance(
    type: 'month' | 'year',
    year: number,
    month: number // 1-12, ignored if type is 'year'
): Promise<SaleKpiPerformance[]> {
    const supabase = createServiceClient()

    // 1. Calculate date range
    let startDate: string
    let endDate: string

    if (type === 'month') {
        startDate = `${year}-${String(month).padStart(2, '0')}-01`
        const nextMonth = month === 12 ? 1 : month + 1
        const nextMonthYear = month === 12 ? year + 1 : year
        endDate = `${nextMonthYear}-${String(nextMonth).padStart(2, '0')}-01`
    } else {
        startDate = `${year}-01-01`
        endDate = `${year + 1}-01-01`
    }

    // 2. Fetch Actual Sales
    const { data: salesData } = await supabase
        .from('sales_records')
        .select('broker_id, transaction_value')
        .gte('report_date', startDate)
        .lt('report_date', endDate)

    // 3. Fetch KPIs
    // month = 0 for yearly targets
    const kpiMonth = type === 'month' ? month : 0
    const { data: kpis } = await supabase
        .from('kpis')
        .select('broker_id, target_value')
        .eq('year', year)
        .eq('month', kpiMonth)

    // 4. Fetch Teams, Employees (with manager_id) and Branches for mapping
    const [{ data: teams }, { data: employees }, { data: branches }] = await Promise.all([
        supabase.from('teams').select('team_code, team_name, branch_code'),
        supabase.from('employees').select('broker_id, full_name, team_code, branch_code, manager_id'),
        supabase.from('branches').select('branch_code, branch_name')
    ])

    if (!teams || !employees || !branches) return []

    // Build branch lookup: branch_code -> branch_name (using plain Record for reliability)
    const branchLookup: Record<string, string> = {}
    branches.forEach((b: any) => {
        branchLookup[String(b.branch_code)] = b.branch_name
    })

    // Build team -> branch lookup from teams table
    const teamBranchLookup: Record<string, string> = {}
    teams.forEach((t: any) => {
        teamBranchLookup[t.team_code] = branchLookup[String(t.branch_code)] || 'Khác'
    })

    // 5. Aggregate Sales by Broker (all brokers: MG + RE)
    const brokerSales: Record<string, number> = {}
    salesData?.forEach((row: { broker_id: string; transaction_value: number | string }) => {
        brokerSales[row.broker_id] = (brokerSales[row.broker_id] || 0) + Number(row.transaction_value)
    })

    // 6. Build MG -> RE[] mapping (CTV managed by each MG)
    const mgToCtvs: Record<string, string[]> = {}
    employees.forEach((emp: any) => {
        if (emp.broker_id.startsWith('RE') && emp.manager_id) {
            if (!mgToCtvs[emp.manager_id]) mgToCtvs[emp.manager_id] = []
            mgToCtvs[emp.manager_id].push(emp.broker_id)
        }
    })

    // 7. Build broker-to-team mapping
    const brokerToTeam: Record<string, string> = {}
    employees.forEach((emp: any) => { brokerToTeam[emp.broker_id] = emp.team_code })

    // 8. Map KPIs
    const kpiMap: Record<string, number> = {}
    kpis?.forEach((k: { broker_id: string; target_value: number | string }) => { kpiMap[k.broker_id] = Number(k.target_value) })

    // 9. Build Broker results first (so we can aggregate into teams)
    const brokerResults: SaleKpiPerformance[] = []
    employees.forEach((e: any) => {
        if (e.broker_id.startsWith('MG')) {
            const personalSales = brokerSales[e.broker_id] || 0
            const ctvIds = mgToCtvs[e.broker_id] || []
            const ctvSales = ctvIds.reduce((sum: number, ctvId: string) => sum + (brokerSales[ctvId] || 0), 0)
            const totalSales = personalSales + ctvSales

            brokerResults.push({
                id: e.broker_id,
                name: e.full_name,
                actual: totalSales,
                personal_sales: personalSales,
                ctv_sales: ctvSales,
                target: kpiMap[e.broker_id] || 0,
                parent_id: e.team_code,
                type: 'BROKER',
                branch_name: teamBranchLookup[e.team_code] || 'Khác'
            })
        }
    })

    // 10. Build Team results by aggregating from their brokers
    const result: SaleKpiPerformance[] = []
    const accountedBrokerIds = new Set<string>()

    teams.forEach((t: any) => {
        const teamBrokers = brokerResults.filter(b => b.parent_id === t.team_code)
        const teamPersonal = teamBrokers.reduce((sum, b) => sum + (b.personal_sales || 0), 0)
        const teamCtv = teamBrokers.reduce((sum, b) => sum + (b.ctv_sales || 0), 0)
        const teamTotal = teamPersonal + teamCtv

        teamBrokers.forEach(b => {
            accountedBrokerIds.add(b.id)
            // Also account for the REs managed by this broker
            const ctvIds = mgToCtvs[b.id] || []
            ctvIds.forEach(id => accountedBrokerIds.add(id))
        })

        result.push({
            id: t.team_code,
            name: t.team_name,
            actual: teamTotal,
            personal_sales: teamPersonal,
            ctv_sales: teamCtv,
            target: kpiMap[t.team_code] || 0,
            type: 'TEAM',
            branch_code: Number(t.branch_code),
            branch_name: teamBranchLookup[t.team_code] || 'Khác'
        })
    })

    // 11. Handle Orphaned/Unassigned Sales
    const unassignedBrokers: SaleKpiPerformance[] = []
    let unassignedTotal = 0

    // Build lookup for names from employees
    const empNameLookup: Record<string, string> = {}
    employees.forEach((e: any) => { empNameLookup[e.broker_id] = e.full_name })

    Object.entries(brokerSales).forEach(([brokerId, sales]) => {
        if (!accountedBrokerIds.has(brokerId)) {
            unassignedTotal += sales
            unassignedBrokers.push({
                id: brokerId,
                name: empNameLookup[brokerId] || `Broker ${brokerId}`,
                actual: sales,
                personal_sales: sales,
                ctv_sales: 0,
                target: 0,
                parent_id: 'UNASSIGNED',
                type: 'BROKER',
                branch_name: 'KHÁC'
            })
        }
    })

    if (unassignedTotal > 1) {
        result.push({
            id: 'UNASSIGNED',
            name: 'Chưa phân loại / Hệ thống',
            actual: unassignedTotal,
            personal_sales: unassignedTotal,
            ctv_sales: 0,
            target: 0,
            type: 'TEAM',
            branch_name: 'KHÁC',
            branch_code: 999
        })
        result.push(...unassignedBrokers)
    }

    // Add pre-computed broker results
    result.push(...brokerResults)

    return result
}

export async function updateKPIAction(payload: {
    broker_id: string;
    year: number;
    month: number;
    target_value: number;
    type: 'TEAM' | 'BROKER';
    parent_id?: string;
}) {
    const supabase = createServiceClient()
    const { broker_id, year, month, target_value, type, parent_id } = payload

    // Validation 1: Sum of Brokers <= Team KPI (same period)
    if (type === 'BROKER' && parent_id) {
        // Get Team KPI
        const { data: teamKpi } = await supabase
            .from('kpis')
            .select('target_value')
            .eq('broker_id', parent_id)
            .eq('year', year)
            .eq('month', month)
            .single()

        const teamLimit = Number(teamKpi?.target_value || 0)

        // Get other brokers in this team
        const { data: teamBrokers } = await supabase
            .from('employees')
            .select('broker_id')
            .eq('team_code', parent_id)

        const brokerIds = teamBrokers?.map((b: { broker_id: string }) => b.broker_id) || []

        // Get Current KPIs of all brokers in team for this period
        const { data: currentKpis } = await supabase
            .from('kpis')
            .select('broker_id, target_value')
            .in('broker_id', brokerIds)
            .eq('year', year)
            .eq('month', month)

        let totalOtherKpis = 0
        currentKpis?.forEach((k: { broker_id: string; target_value: number | string }) => {
            if (k.broker_id !== broker_id) {
                totalOtherKpis += Number(k.target_value)
            }
        })

        if (totalOtherKpis + target_value > teamLimit) {
            return { error: `Tổng KPI của Team hiện tại là ${teamLimit.toLocaleString()}. Tổng các môi giới đang là ${(totalOtherKpis + target_value).toLocaleString()}, vượt quá giới hạn.` }
        }
    }

    // Validation 2: Sum of Months <= Yearly KPI
    // If updating a Month (1-12)
    if (month > 0) {
        const { data: yearlyKpi } = await supabase
            .from('kpis')
            .select('target_value')
            .eq('broker_id', broker_id)
            .eq('year', year)
            .eq('month', 0)
            .single()

        const yearLimit = Number(yearlyKpi?.target_value || 0)

        const { data: allMonthsKpi } = await supabase
            .from('kpis')
            .select('month, target_value')
            .eq('broker_id', broker_id)
            .eq('year', year)
            .neq('month', 0)

        let sumMonths = target_value
        allMonthsKpi?.forEach((k: { month: number; target_value: number | string }) => {
            if (k.month !== month) {
                sumMonths += Number(k.target_value)
            }
        })

        if (sumMonths > yearLimit && yearLimit > 0) {
            return { error: `Tổng KPI các tháng (${sumMonths.toLocaleString()}) không được vượt quá KPI năm (${yearLimit.toLocaleString()}).` }
        }
    }
    // If updating Year (month = 0)
    else {
        const { data: allMonthsKpi } = await supabase
            .from('kpis')
            .select('target_value')
            .eq('broker_id', broker_id)
            .eq('year', year)
            .neq('month', 0)

        const sumMonths = allMonthsKpi?.reduce((acc: number, k: { target_value: number | string }) => acc + Number(k.target_value), 0) || 0

        if (target_value < sumMonths) {
            return { error: `KPI năm (${target_value.toLocaleString()}) không được nhỏ hơn tổng KPI các tháng đã đặt (${sumMonths.toLocaleString()}).` }
        }
    }

    // Upsert logic
    const { error } = await supabase
        .from('kpis')
        .upsert({
            broker_id,
            year,
            month,
            target_value,
        }, {
            onConflict: 'broker_id, year, month'
        })

    if (error) return { error: error.message }

    // Note: Do NOT call revalidatePath here.
    // The client-side SalesView.fetchData() handles refreshing data
    // without losing the user's current filter/view state.
    return { success: true }
}

export async function getSubjectPerformance(
    broker_id: string,
    type: 'month' | 'year',
    year: number,
    month: number // 0 for year
) {
    const supabase = createServiceClient()

    // 1. Fetch KPI
    const { data: kpi } = await supabase
        .from('kpis')
        .select('target_value')
        .eq('broker_id', broker_id)
        .eq('year', year)
        .eq('month', month)
        .single()

    // 2. Fetch Actual Sales
    let startDate: string
    let endDate: string

    if (month > 0) {
        startDate = `${year}-${String(month).padStart(2, '0')}-01`
        const nextMonth = month === 12 ? 1 : month + 1
        const nextMonthYear = month === 12 ? year + 1 : year
        endDate = `${nextMonthYear}-${String(nextMonth).padStart(2, '0')}-01`
    } else {
        startDate = `${year}-01-01`
        endDate = `${year + 1}-01-01`
    }

    const { data: salesData } = await supabase
        .from('sales_records')
        .select('transaction_value')
        .eq('broker_id', broker_id)
        .gte('report_date', startDate)
        .lt('report_date', endDate)

    // Also check if it's a Team ID (teams don't have broker_id in sales_records directly)
    // Wait, my getSalesKpiPerformance already does the aggregation. 
    // If it's a team, I need to sum over its brokers.

    let actual = 0
    if (salesData && salesData.length > 0) {
        actual = salesData.reduce((acc: number, row: { transaction_value: number | string }) => acc + Number(row.transaction_value), 0)
    } else {
        // Check if it's a team
        const { data: teamBrokers } = await supabase
            .from('employees')
            .select('broker_id')
            .eq('team_code', broker_id)

        if (teamBrokers && teamBrokers.length > 0) {
            const bIds = teamBrokers.map((b: { broker_id: string }) => b.broker_id)
            const { data: teamSales } = await supabase
                .from('sales_records')
                .select('transaction_value')
                .in('broker_id', bIds)
                .gte('report_date', startDate)
                .lt('report_date', endDate)
            actual = teamSales?.reduce((acc: number, row: { transaction_value: number | string }) => acc + Number(row.transaction_value), 0) || 0
        }
    }

    return {
        target: Number(kpi?.target_value || 0),
        actual: actual
    }
}
