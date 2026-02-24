'use client'

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { TopBrokerData, getTopBrokers } from '@/app/(dashboard)/actions'
import { useMemo, useState, useEffect } from 'react'

type Period = 'year' | 'month'

type Props = {
    initialData: TopBrokerData[]
    title?: string
}

const COLORS = [
    '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7',
    '#ec4899', '#f43f5e', '#f97316', '#eab308',
    '#22c55e', '#10b981'
]

function formatCompact(value: number): string {
    if (value >= 1_000_000_000) {
        return (value / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' Tỷ'
    }
    if (value >= 1_000_000) {
        return (value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' Tr'
    }
    return value.toLocaleString('vi-VN')
}

// Custom tooltip
function CustomTooltip({ active, payload, label }: any) {
    if (!active || !payload || !payload.length) return null

    const data = payload[0].payload

    return (
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-3 text-sm z-50">
            <p className="font-semibold mb-2">{data.full_name}</p>
            <div className="space-y-1">
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-sm bg-blue-500" />
                    <span className="text-muted-foreground">Doanh số:</span>
                    <span className="font-medium">{formatCompact(data.sales)}</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-sm bg-emerald-500" />
                    <span className="text-muted-foreground">Phí GD:</span>
                    <span className="font-medium">{formatCompact(data.fees)}</span>
                </div>
                {data.sales > 0 && (
                    <div className="text-xs text-muted-foreground border-t pt-1 mt-1">
                        Tỷ lệ phí/DS: {((data.fees / data.sales) * 100).toFixed(2)}%
                    </div>
                )}
            </div>
        </div>
    )
}

export default function TopBrokersChart({ initialData, title = 'Top 10 Broker Xuất Sắc Nhất' }: Props) {
    const [period, setPeriod] = useState<Period>('year')
    const [data, setData] = useState<TopBrokerData[]>(initialData)
    const [loading, setLoading] = useState(false)
    const [isMounted, setIsMounted] = useState(false)

    useEffect(() => {
        setIsMounted(true)
    }, [])

    useEffect(() => {
        // Skip first fetch as we have initialData for 'year'
        if (period === 'year' && data === initialData) return

        const fetchData = async () => {
            setLoading(true)
            try {
                const newData = await getTopBrokers(period)
                setData(newData)
            } catch (error) {
                console.error('Failed to fetch top brokers data:', error)
            } finally {
                setLoading(false)
            }
        }
        fetchData()
    }, [period])

    const now = new Date()
    const periodLabel = period === 'year'
        ? `Năm ${now.getFullYear()}`
        : `Tháng ${now.getMonth() + 1}/${now.getFullYear()}`

    return (
        <Card className="flex flex-col h-[500px]">
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                <div>
                    <CardTitle className="text-base">{title}</CardTitle>
                    <CardDescription>{periodLabel}</CardDescription>
                </div>
                <div className="flex items-center bg-secondary/50 rounded-lg p-1 border">
                    <button
                        onClick={() => setPeriod('month')}
                        className={`text-xs px-3 py-1.5 rounded-md transition-all ${period === 'month'
                            ? 'bg-background shadow font-medium text-foreground'
                            : 'text-muted-foreground hover:bg-background/50'
                            }`}
                    >
                        Tháng
                    </button>
                    <button
                        onClick={() => setPeriod('year')}
                        className={`text-xs px-3 py-1.5 rounded-md transition-all ${period === 'year'
                            ? 'bg-background shadow font-medium text-foreground'
                            : 'text-muted-foreground hover:bg-background/50'
                            }`}
                    >
                        Năm
                    </button>
                </div>
            </CardHeader>
            <CardContent className="flex-1 min-h-0 pt-4">
                {loading ? (
                    <div className="h-full flex items-center justify-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                    </div>
                ) : !data.length ? (
                    <div className="h-full flex items-center justify-center text-muted-foreground">
                        Chưa có dữ liệu
                    </div>
                ) : !isMounted ? (
                    <div className="h-full flex items-center justify-center text-muted-foreground">
                        Đang chuẩn bị biểu đồ...
                    </div>
                ) : (
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                            data={data}
                            layout="vertical"
                            margin={{ top: 0, right: 30, left: 40, bottom: 0 }}
                            barCategoryGap="15%"
                        >
                            <CartesianGrid strokeDasharray="3 3" horizontal={false} opacity={0.3} />
                            <XAxis
                                type="number"
                                tickFormatter={formatCompact}
                                fontSize={11}
                                axisLine={false}
                                tickLine={false}
                                tickMargin={8}
                            />
                            <YAxis
                                type="category"
                                dataKey="full_name"
                                fontSize={11}
                                width={180}
                                axisLine={false}
                                tick={({ x, y, payload }) => {
                                    const record = data[payload.index]
                                    return (
                                        <g transform={`translate(${x},${y})`}>
                                            <text x={0} y={0} dy={-5} textAnchor="start" fill="#666" fontSize={11}>
                                                <tspan x={-170} dy="0">{record?.full_name}</tspan>
                                                {record?.team_code && (
                                                    <tspan x={-170} dy="12" fontSize={10} fill="#999">({record.team_code})</tspan>
                                                )}
                                            </text>
                                        </g>
                                    )
                                }}
                                tickLine={false}
                                interval={0}
                            />
                            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'transparent' }} />
                            <Bar
                                dataKey="sales"
                                name="Doanh số"
                                radius={[0, 4, 4, 0]}
                                barSize={24}
                                animationDuration={1000}
                            >
                                {data.map((_, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                )}
            </CardContent>
        </Card>
    )
}
