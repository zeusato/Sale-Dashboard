
import { getEmployees, getSampleFilterData, EmployeeFilters } from './actions'

import { EmployeeEditDialog } from '@/components/employees/employee-edit-dialog'
import { EmployeeFilters as EmployeeFiltersComponent } from '@/components/employees/employee-filters'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import Link from 'next/link'
import { ArrowUpDown } from 'lucide-react'

export const dynamic = 'force-dynamic'


type Props = {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export default async function EmployeesPage({ searchParams }: Props) {
    const params = await searchParams
    const filters: EmployeeFilters = {
        search: typeof params.search === 'string' ? params.search : undefined,
        branch: typeof params.branch === 'string' ? params.branch : undefined,
        team: typeof params.team === 'string' ? params.team : undefined,
        sortBy: typeof params.sortBy === 'string' ? (params.sortBy as any) : undefined,
        sortOrder: typeof params.sortOrder === 'string' ? (params.sortOrder as any) : undefined,
    }

    const [employees, filterData] = await Promise.all([
        getEmployees(filters),
        getSampleFilterData()
    ])

    const createSortLink = (field: string) => {
        const newOrder = filters.sortBy === field && filters.sortOrder === 'asc' ? 'desc' : 'asc'
        const urlParams = new URLSearchParams()
        if (filters.search) urlParams.set('search', filters.search)
        if (filters.branch) urlParams.set('branch', filters.branch)
        if (filters.team) urlParams.set('team', filters.team)
        urlParams.set('sortBy', field)
        urlParams.set('sortOrder', newOrder)
        return `?${urlParams.toString()}`
    }

    const formatDate = (dateString: string | null) => {
        if (!dateString) return ''
        if (dateString.startsWith('3000')) return 'Không thời hạn'
        return dateString
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold">Quản Lý Nhân Sự</h1>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Bộ Lọc</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {/* <EmployeeImport /> removed as per request */}
                    <EmployeeFiltersComponent branches={filterData.branches} teams={filterData.teams} />
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Danh Sách Nhân Viên ({employees.length})</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Mã</TableHead>
                                <TableHead>
                                    <Link href={createSortLink('full_name')} className="flex items-center gap-1 hover:text-primary">
                                        Họ Tên
                                        <ArrowUpDown className="h-4 w-4" />
                                    </Link>
                                </TableHead>
                                <TableHead>Vai Trò</TableHead>
                                <TableHead>CN</TableHead>
                                <TableHead>Team</TableHead>
                                <TableHead>Quản Lý</TableHead>
                                <TableHead>Ngày Làm</TableHead>
                                <TableHead>
                                    <Link href={createSortLink('end_date')} className="flex items-center gap-1 hover:text-primary">
                                        Ngày Hết Hạn
                                        <ArrowUpDown className="h-4 w-4" />
                                    </Link>
                                </TableHead>
                                <TableHead>Hành Động</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {employees && employees.length > 0 ? (
                                employees.map((emp: any) => (
                                    <TableRow key={emp.broker_id}>
                                        <TableCell className="font-medium">{emp.broker_id}</TableCell>
                                        <TableCell>{emp.full_name}</TableCell>
                                        <TableCell>
                                            <span className={`px-2 py-1 rounded-full text-xs font-semibold
                                                ${emp.role.includes('Giám đốc') ? 'bg-red-100 text-red-800' :
                                                    emp.role.includes('Trưởng phòng') ? 'bg-blue-100 text-blue-800' :
                                                        emp.role.includes('Môi giới') ? 'bg-green-100 text-green-800' :
                                                            'bg-gray-100 text-gray-800'}`}>
                                                {emp.role}
                                            </span>
                                        </TableCell>
                                        <TableCell>{emp.branch_name}</TableCell>
                                        <TableCell>{emp.team_name}</TableCell>
                                        <TableCell>
                                            {emp.manager_name && (
                                                <div className="flex flex-col">
                                                    <span className="font-medium">{emp.manager_name}</span>
                                                    <span className="text-xs text-muted-foreground">{emp.manager_id}</span>
                                                </div>
                                            )}
                                        </TableCell>
                                        <TableCell>{formatDate(emp.start_date)}</TableCell>
                                        <TableCell>
                                            {(() => {
                                                const dateStr = formatDate(emp.end_date)
                                                if (!emp.end_date || emp.end_date.startsWith('3000')) {
                                                    return dateStr
                                                }

                                                const end = new Date(emp.end_date)
                                                // Create a date object for "today" at midnight to compare dates correctly
                                                const today = new Date()
                                                today.setHours(0, 0, 0, 0)

                                                // Calculate difference in days
                                                const diffTime = end.getTime() - today.getTime()
                                                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

                                                let colorClass = ''
                                                if (diffDays < 0) {
                                                    colorClass = 'bg-red-100 text-red-800' // Expired
                                                } else if (diffDays <= 10) {
                                                    colorClass = 'bg-orange-100 text-orange-800' // Expiring soon (< 10 days)
                                                }

                                                if (colorClass) {
                                                    return (
                                                        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${colorClass}`}>
                                                            {dateStr}
                                                        </span>
                                                    )
                                                }
                                                return dateStr
                                            })()}
                                        </TableCell>
                                        <TableCell>
                                            <EmployeeEditDialog employee={emp} />
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow key="empty">
                                    <TableCell colSpan={9} className="text-center h-24">
                                        Chưa có dữ liệu.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    )
}
