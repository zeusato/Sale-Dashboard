
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { TrendingUp, TrendingDown, DollarSign, Receipt, Users } from 'lucide-react'
import { getDashboardStats, getTeamSalesData, getTopBrokers } from './actions'
import TeamSalesChart from '@/components/dashboard/team-sales-chart'
import TopBrokersChart from '@/components/dashboard/top-brokers-chart'

function formatNumber(value: number): string {
    if (value >= 1_000_000_000) {
        return (value / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + ' Tỷ'
    }
    if (value >= 1_000_000) {
        return (value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + ' Tr'
    }
    return value.toLocaleString('vi-VN')
}

function ChangeIndicator({ value }: { value: number | null }) {
    if (value === null) return <span className="text-xs text-muted-foreground">Không có dữ liệu trước đó</span>
    const isPositive = value >= 0
    return (
        <p className={`text-xs flex items-center gap-1 ${isPositive ? 'text-emerald-600' : 'text-red-500'}`}>
            {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {isPositive ? '+' : ''}{value.toFixed(1)}% so với kỳ trước
        </p>
    )
}

export default async function DashboardPage() {
    const [stats, teamData, topBrokersData] = await Promise.all([
        getDashboardStats(),
        getTeamSalesData(),
        getTopBrokers(),
    ])
    const now = new Date()
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth() + 1

    const monthNames = ['', 'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
        'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12']

    return (
        <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                {/* Card 1: Tổng doanh số năm */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Doanh Số Năm {currentYear}</CardTitle>
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatNumber(stats.yearlySales)}</div>
                        <ChangeIndicator value={stats.yearlySalesChange} />
                    </CardContent>
                </Card>

                {/* Card 2: Tổng phí năm */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Phí GD Năm {currentYear}</CardTitle>
                        <Receipt className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatNumber(stats.yearlyFees)}</div>
                        <ChangeIndicator value={stats.yearlyFeesChange} />
                    </CardContent>
                </Card>

                {/* Card 3: Tổng doanh số tháng */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Doanh Số {monthNames[currentMonth]}</CardTitle>
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatNumber(stats.monthlySales)}</div>
                        <ChangeIndicator value={stats.monthlySalesChange} />
                    </CardContent>
                </Card>

                {/* Card 4: Tổng phí tháng */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Phí GD {monthNames[currentMonth]}</CardTitle>
                        <Receipt className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatNumber(stats.monthlyFees)}</div>
                        <ChangeIndicator value={stats.monthlyFeesChange} />
                    </CardContent>
                </Card>

                {/* Card 5: Tổng nhân viên */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Nhân Viên</CardTitle>
                        <Users className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.mgCount + stats.ctvCount}</div>
                        <p className="text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">{stats.mgCount}</span> MG
                            {' / '}
                            <span className="font-medium text-foreground">{stats.ctvCount}</span> CTV
                        </p>
                    </CardContent>
                </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <TeamSalesChart initialData={teamData} type="sales" title="Doanh Số Theo Team" />
                <TeamSalesChart initialData={teamData} type="fees" title="Phí Giao Dịch Theo Team" />
            </div>

            <div className="grid grid-cols-1">
                <TopBrokersChart initialData={topBrokersData} />
            </div>
        </div>
    )
}
