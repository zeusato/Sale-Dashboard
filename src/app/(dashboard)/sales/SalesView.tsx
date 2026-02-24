'use client'

import { useState, useEffect } from 'react'
import { SaleKpiPerformance, getSalesKpiPerformance } from './actions'
import { SalesTable } from './SalesTable'
import { KpiCatchUpChart } from '@/components/dashboard/kpi-catchup-chart'
import { EditKPIModal } from './EditKPIModal'
import { Button } from '@/components/ui/button'
import { Calendar, Layers } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export default function SalesView({
    initialData,
    serverYear,
    serverMonth
}: {
    initialData: SaleKpiPerformance[],
    serverYear: number,
    serverMonth: number
}) {
    const [isMounted, setIsMounted] = useState(false)
    const [data, setData] = useState<SaleKpiPerformance[]>(initialData)
    const [periodType, setPeriodType] = useState<'month' | 'year'>('month')
    const [year, setYear] = useState(serverYear)
    const [month, setMonth] = useState(serverMonth)
    const [loading, setLoading] = useState(false)
    const [editingItem, setEditingItem] = useState<SaleKpiPerformance | null>(null)

    // Load from localStorage after mount
    useEffect(() => {
        const savedPeriod = localStorage.getItem('sales_periodType') as 'month' | 'year'
        const savedYear = localStorage.getItem('sales_year')
        const savedMonth = localStorage.getItem('sales_month')

        if (savedPeriod) setPeriodType(savedPeriod)
        if (savedYear) setYear(parseInt(savedYear))
        if (savedMonth) setMonth(parseInt(savedMonth))

        setIsMounted(true)
    }, [])

    // Persist filter changes to localStorage
    useEffect(() => {
        if (!isMounted) return
        localStorage.setItem('sales_periodType', periodType)
        localStorage.setItem('sales_year', year.toString())
        localStorage.setItem('sales_month', month.toString())
    }, [periodType, year, month, isMounted])

    const fetchData = async () => {
        setLoading(true)
        try {
            const result = await getSalesKpiPerformance(periodType, year, month)
            setData(result)
        } catch (e) {
            console.error(e)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchData()
    }, [periodType, year, month])

    const years = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i)
    const months = Array.from({ length: 12 }, (_, i) => i + 1)

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold">Quản lý Doanh số & KPI</h1>
                    <p className="text-muted-foreground text-sm">Theo dõi và thiết lập kế hoạch kinh doanh</p>
                </div>

                {isMounted ? (
                    <div className="flex items-center gap-3 bg-white p-2 rounded-xl border shadow-sm animate-in fade-in duration-500">
                        {/* Period Switch */}
                        <div className="flex bg-secondary/50 p-1 rounded-lg border">
                            <Button
                                variant={periodType === 'month' ? 'default' : 'ghost'}
                                size="sm"
                                className="h-8 px-3 text-xs"
                                onClick={() => setPeriodType('month')}
                            >
                                <Calendar className="h-3.5 w-3.5 mr-1.5" />
                                Tháng
                            </Button>
                            <Button
                                variant={periodType === 'year' ? 'default' : 'ghost'}
                                size="sm"
                                className="h-8 px-3 text-xs"
                                onClick={() => setPeriodType('year')}
                            >
                                <Layers className="h-3.5 w-3.5 mr-1.5" />
                                Năm
                            </Button>
                        </div>

                        {/* Filters */}
                        <div className="flex items-center gap-2">
                            <Select value={year.toString()} onValueChange={(v) => setYear(parseInt(v))}>
                                <SelectTrigger className="w-[100px] h-9 text-xs">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {years.map(y => (
                                        <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            {periodType === 'month' && (
                                <Select value={month.toString()} onValueChange={(v) => setMonth(parseInt(v))}>
                                    <SelectTrigger className="w-[100px] h-9 text-xs">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {months.map(m => (
                                            <SelectItem key={m} value={m.toString()}>Tháng {m}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="h-[46px] w-[350px]" /> /* Placeholder to avoid layout shift */
                )}
            </div>

            {loading ? (
                <div className="h-[400px] flex items-center justify-center border rounded-lg bg-gray-50/50">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
            ) : (
                <div className="space-y-6">
                    <KpiCatchUpChart data={data} />
                    <SalesTable data={data} onEdit={setEditingItem} />
                </div>
            )}

            <EditKPIModal
                item={editingItem}
                isOpen={!!editingItem}
                onClose={() => { setEditingItem(null); fetchData(); }}
                initialYear={year}
                initialMonth={periodType === 'month' ? month : 0}
            />
        </div>
    )
}
