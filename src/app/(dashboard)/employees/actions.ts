
'use server'

import { createClient, createClientFromCookies } from '@/lib/supabase/server'
import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache'
import { cookies } from 'next/headers'

export type EmployeeImportData = {
    broker_id: string
    full_name: string
    branch_code?: number | null
    manager_id?: string | null
    team_code?: string | null
    start_date?: string | null // YYYY-MM-DD
    end_date?: string | null // YYYY-MM-DD
}

export async function importEmployees(data: EmployeeImportData[]) {
    const supabase = await createClient()

    // Verify Admin Role
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Unauthorized' }

    // Check if user is admin (optional, for now open functionality or check profile)
    // const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
    // if (profile?.role !== 'admin') return { error: 'Forbidden' }

    if (!data || data.length === 0) return { error: 'No data provided' }

    // Batch insert/upsert
    const { error } = await supabase
        .from('employees')
        .upsert(data, { onConflict: 'broker_id' })

    if (error) {
        console.error('Import Error:', error)
        return { error: 'Import failed: ' + error.message }
    }

    revalidatePath('/employees')
    revalidateTag('employees-list', 'default')
    return { success: true, count: data.length }
}

export type EmployeeFilters = {
    search?: string
    branch?: string
    team?: string
    sortBy?: 'full_name' | 'end_date'
    sortOrder?: 'asc' | 'desc'
}

export async function getEmployees(filters?: EmployeeFilters) {
    const cookieStore = await cookies()
    const cookieArray = cookieStore.getAll()

    // Create a stable cache key that includes user/session related identifiers if RLS is used.
    // However, including the entire cookie array in key might be too much (session changes often).
    // Ideal is to extract user ID. But to extract user ID we need a client.
    // Let's assume for now we want to cache per "session" mostly or use a stable identifier.
    // If we use 'employees-list' tag, revalidating it clears it for everyone?
    // unstable_cache keys are global.
    // If different users see different data, we MUST include user ID in key.

    // Let's quickly get user ID (uncached) to use as key
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const userId = user?.id || 'anon'

    return unstable_cache(
        async (cCookies: any[], cFilters?: EmployeeFilters) => {
            return await fetchEmployeesFromDB(cCookies, cFilters)
        },
        ['employees-list', userId, JSON.stringify(filters)], // Cache per user + filters
        {
            tags: ['employees-list', `user-${userId}`],
            revalidate: 3600
        }
    )(cookieArray, filters)
}

async function fetchEmployeesFromDB(cookieArray: any[], filters?: EmployeeFilters) {
    const supabase = await createClientFromCookies(cookieArray)
    let query = supabase.from('employees').select('*')
    // ...

    if (filters?.search) {
        const s = filters.search
        // Group OR conditions so they don't override AND conditions
        query = query.or(`full_name.ilike.%${s}%,broker_id.ilike.%${s}%,team_code.ilike.%${s}%`)
    }

    if (filters?.branch && filters.branch !== 'all') {
        query = query.eq('branch_code', Number(filters.branch))
    }

    if (filters?.team && filters.team !== 'all') {
        query = query.eq('team_code', filters.team)
    }

    if (filters?.sortBy) {
        query = query.order(filters.sortBy, { ascending: filters.sortOrder === 'asc' })
    }

    // Default sort override if not specified
    if (!filters?.sortBy) {
        // We will sort in JS because of complex "MG first then RE" logic + Roles
        // But to do that we need to fetch all matching rows first?
        // For pagination we should usually do it in DB. 
        // "MG" < "RE" alphabetically, so 'broker_id' ASC works for the group. 
        query = query.order('broker_id', { ascending: true })
    }

    const { data, error } = await query

    if (error) {
        console.error(error)
        return []
    }

    if (!data || data.length === 0) return []

    // Fetch Roles Data
    // We need to know:
    // 1. Teams where sorting employee is a leader
    // 2. Brokerage Centers where sorting employee is a director
    // 3. Branches where sorting employee is a director

    // Also fetch metadata for display:
    // 4. Branch Names for all employees in list
    // 5. Team Names for all employees in list
    // 6. Manager Names for all manager_ids in list

    const branchCodes = [...new Set(data.map((e: any) => e.branch_code).filter(Boolean))]
    const teamCodes = [...new Set(data.map((e: any) => e.team_code).filter(Boolean))]
    const managerIds = [...new Set(data.map((e: any) => e.manager_id).filter(Boolean))]

    const [teamsRes, centersRes, branchesRes, branchNamesRes, teamNamesRes, managersRes] = await Promise.all([
        supabase.from('teams').select('leader_id'),
        supabase.from('brokerage_centers').select('director_id'),
        supabase.from('branches').select('director_id'),
        // Metadata fetches
        supabase.from('branches').select('branch_code, branch_name').in('branch_code', branchCodes),
        supabase.from('teams').select('team_code, team_name').in('team_code', teamCodes),
        supabase.from('employees').select('broker_id, full_name').in('broker_id', managerIds)
    ])

    const teamLeaderIds = new Set(teamsRes.data?.map(t => t.leader_id).filter(Boolean))
    const centerDirectorIds = new Set(centersRes.data?.map(c => c.director_id).filter(Boolean))
    const branchDirectorIds = new Set(branchesRes.data?.map(b => b.director_id).filter(Boolean))

    const branchMap = new Map(branchNamesRes.data?.map(b => [b.branch_code, b.branch_name]))
    const teamMap = new Map(teamNamesRes.data?.map(t => [t.team_code, t.team_name]))
    const managerMap = new Map(managersRes.data?.map(m => [m.broker_id, m.full_name]))

    // Process Data with Roles & Metadata
    const processedData = data.map((emp: any) => {
        let role = ''
        if (emp.broker_id?.startsWith('MG')) role = 'Môi giới'
        if (emp.broker_id?.startsWith('RE')) role = 'Cộng tác viên'

        // Overrides based on hierarchy
        if (teamLeaderIds.has(emp.broker_id)) role = 'Trưởng phòng'
        if (centerDirectorIds.has(emp.broker_id)) role = 'Giám đốc Trung tâm'
        if (branchDirectorIds.has(emp.broker_id)) role = 'Giám đốc Chi nhánh'

        return {
            ...emp,
            role,
            branch_name: emp.branch_code ? branchMap.get(emp.branch_code) : emp.branch_code,
            team_name: emp.team_code ? teamMap.get(emp.team_code) : emp.team_code,
            manager_name: emp.manager_id ? managerMap.get(emp.manager_id) : ''
        }
    })

    // Custom Sorting (if default sort)
    // Rule: "MG" codes first, "RE" codes second.
    // Within groups, maybe sort by Name or ID? Let's use Name.
    if (!filters?.sortBy) {
        processedData.sort((a: any, b: any) => {
            const isAMg = a.broker_id.startsWith('MG')
            const isBMg = b.broker_id.startsWith('MG')

            if (isAMg && !isBMg) return -1
            if (!isAMg && isBMg) return 1

            // If same group, sort by fullname
            return a.full_name.localeCompare(b.full_name)
        })
    }

    return processedData
}

export async function getSampleFilterData() {
    const supabase = await createClient()

    // Get branches
    const { data: branches } = await supabase.from('branches').select('branch_code, branch_name').order('branch_code')

    // Get teams
    const { data: teams } = await supabase.from('teams').select('team_code, team_name, branch_code').order('team_code')

    return {
        branches: branches || [],
        teams: teams || []
    }
}

export async function updateEmployee(broker_id: string, data: Partial<EmployeeImportData>) {
    const supabase = await createClient()

    // Verify Admin Role (TODO: Strict check)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Unauthorized' }

    const { error } = await supabase
        .from('employees')
        .update(data)
        .eq('broker_id', broker_id)

    if (error) {
        console.error('Update Error:', error)
        return { error: 'Update failed: ' + error.message }
    }

    revalidatePath('/employees')
    revalidateTag('employees-list', 'default')
    return { success: true }
}

export type EmployeeSuggestion = {
    broker_id: string
    full_name: string
    team_code: string | null
    branch_code: number | null
    branch_name?: string
    team_name?: string
}

export async function getEmployeeSuggestions(query: string, branch?: string, team?: string): Promise<EmployeeSuggestion[]> {
    if (!query || query.length < 2) return []

    const supabase = await createClient()

    let dbQuery = supabase
        .from('employees')
        .select(`
            broker_id, 
            full_name, 
            team_code, 
            branch_code
        `)
        .or(`full_name.ilike.%${query}%,broker_id.ilike.%${query}%`)
        .limit(5)

    // Apply Contextual Filters
    if (branch && branch !== 'all') {
        dbQuery = dbQuery.eq('branch_code', Number(branch))
    }
    if (team && team !== 'all') {
        dbQuery = dbQuery.eq('team_code', team)
    }

    const { data: employees, error } = await dbQuery

    if (error) {
        console.error('Suggestion Error:', error)
        return []
    }

    if (!employees || employees.length === 0) return []

    // Fetch Branch and Team names manually to avoid FK constraint dependency
    const branchCodes = [...new Set(employees.map(e => e.branch_code).filter(Boolean))] as number[]
    const teamCodes = [...new Set(employees.map(e => e.team_code).filter(Boolean))] as string[]

    const [branchesRes, teamsRes] = await Promise.all([
        branchCodes.length > 0 ? supabase.from('branches').select('branch_code, branch_name').in('branch_code', branchCodes) : { data: [] },
        teamCodes.length > 0 ? supabase.from('teams').select('team_code, team_name').in('team_code', teamCodes) : { data: [] }
    ])

    const branchMap = new Map(branchesRes.data?.map(b => [b.branch_code, b.branch_name]))
    const teamMap = new Map(teamsRes.data?.map(t => [t.team_code, t.team_name]))

    return employees.map(e => ({
        ...e,
        branch_name: e.branch_code ? branchMap.get(e.branch_code) : undefined,
        team_name: e.team_code ? teamMap.get(e.team_code) : undefined
    }))
}

export async function getManagersByTeam(team_code: string) {
    const supabase = await createClient()

    // Fetch employees in the team who are potential managers (MGxxx)
    // The user specifically asked for "các mã MGxxx có trong team đó"
    const { data, error } = await supabase
        .from('employees')
        .select('broker_id, full_name')
        .eq('team_code', team_code)
        .ilike('broker_id', 'MG%')
        .order('broker_id')

    if (error) {
        console.error('Error fetching managers:', error)
        return []
    }

    return data || []
}
