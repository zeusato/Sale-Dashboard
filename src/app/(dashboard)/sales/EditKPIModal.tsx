'use client'

import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SaleKpiPerformance, updateKPIAction, getSubjectPerformance } from './actions'
import { toast } from 'sonner'
import { Loader2, Calendar, Layers } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'

type Props = {
    item: SaleKpiPerformance | null
    isOpen: boolean
    onClose: () => void
    initialYear: number
    initialMonth: number // 0 for year
}

export function EditKPIModal({ item, isOpen, onClose, initialYear, initialMonth }: Props) {
    const [selectedYear, setSelectedYear] = useState<number>(initialYear)
    const [selectedMonth, setSelectedMonth] = useState<number>(initialMonth)
    const [periodType, setPeriodType] = useState<'month' | 'year'>(initialMonth === 0 ? 'year' : 'month')

    const [newValue, setNewValue] = useState<string>('')
    const [currentPerformance, setCurrentPerformance] = useState<{ target: number, actual: number } | null>(null)
    const [loading, setLoading] = useState(false)
    const [fetchingDetail, setFetchingDetail] = useState(false)

    // Reset internal state when modal opens or item changes
    useEffect(() => {
        if (item && isOpen) {
            setSelectedYear(initialYear)
            setSelectedMonth(initialMonth)
            setPeriodType(initialMonth === 0 ? 'year' : 'month')
            setNewValue((item.target ?? 0).toString())
        }
    }, [item, isOpen, initialYear, initialMonth])

    // Fetch detail when period changes
    useEffect(() => {
        if (item && isOpen) {
            const fetchDetail = async () => {
                setFetchingDetail(true)
                try {
                    const perf = await getSubjectPerformance(
                        item.id,
                        periodType,
                        selectedYear,
                        periodType === 'year' ? 0 : selectedMonth
                    )
                    setCurrentPerformance(perf)
                    setNewValue((perf.target ?? 0).toString())
                } catch (e) {
                    console.error(e)
                } finally {
                    setFetchingDetail(false)
                }
            }
            fetchDetail()
        }
    }, [item, isOpen, selectedYear, selectedMonth, periodType])

    const handleSave = async () => {
        if (!item) return

        const val = parseInt(newValue)
        if (isNaN(val) || val < 0) {
            toast.error('Vui lòng nhập số nguyên không âm')
            return
        }

        setLoading(true)
        try {
            const result = await updateKPIAction({
                broker_id: item.id,
                year: selectedYear,
                month: periodType === 'year' ? 0 : selectedMonth,
                target_value: val,
                type: item.type,
                parent_id: item.parent_id
            })

            if (result.error) {
                toast.error(result.error)
            } else {
                toast.success('Cập nhật KPI thành công')
                onClose()
            }
        } catch (error) {
            toast.error('Có lỗi xảy ra khi lưu KPI')
        } finally {
            setLoading(false)
        }
    }

    if (!item) return null

    const currentYear = new Date().getFullYear()
    const years = [currentYear, currentYear + 1]
    const months = Array.from({ length: 12 }, (_, i) => i + 1)

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[450px]">
                <DialogHeader>
                    <DialogTitle>Thiết lập Kế hoạch (KPI)</DialogTitle>
                </DialogHeader>
                <div className="grid gap-6 py-4">
                    {/* Subject Info */}
                    <div className="flex items-center justify-between bg-gray-50 p-3 rounded-lg border border-dashed">
                        <div>
                            <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Đối tượng</p>
                            <p className="font-bold text-gray-900">{item.name}</p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Mã</p>
                            <p className="font-mono text-sm bg-white border px-2 py-0.5 rounded">{item.id}</p>
                        </div>
                    </div>

                    {/* Period selection */}
                    <div className="space-y-3">
                        <Label className="text-sm font-semibold">Chọn khoảng thời gian thiết lập</Label>
                        <div className="grid grid-cols-12 gap-3 items-end">
                            <div className="col-span-5 space-y-2">
                                <p className="text-[11px] text-muted-foreground ml-1">Loại hình</p>
                                <div className="flex bg-secondary/30 p-1 rounded-md border h-10">
                                    <Button
                                        variant={periodType === 'month' ? 'secondary' : 'ghost'}
                                        size="sm"
                                        className="flex-1 h-full text-[11px]"
                                        onClick={() => { setPeriodType('month'); if (selectedMonth === 0) setSelectedMonth(new Date().getMonth() + 1); }}
                                    >
                                        <Calendar className="h-3 w-3 mr-1" /> Tháng
                                    </Button>
                                    <Button
                                        variant={periodType === 'year' ? 'secondary' : 'ghost'}
                                        size="sm"
                                        className="flex-1 h-full text-[11px]"
                                        onClick={() => setPeriodType('year')}
                                    >
                                        <Layers className="h-3 w-3 mr-1" /> Năm
                                    </Button>
                                </div>
                            </div>
                            <div className={cn("space-y-2", periodType === 'month' ? "col-span-3" : "col-span-7")}>
                                <p className="text-[11px] text-muted-foreground ml-1">Năm</p>
                                <Select value={(selectedYear ?? currentYear).toString()} onValueChange={(v) => setSelectedYear(parseInt(v))}>
                                    <SelectTrigger className="h-10 text-xs">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {years.map(y => (
                                            <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            {periodType === 'month' && (
                                <div className="col-span-4 space-y-2">
                                    <p className="text-[11px] text-muted-foreground ml-1">Tháng</p>
                                    <Select value={(selectedMonth ?? 0).toString()} onValueChange={(v) => setSelectedMonth(parseInt(v))}>
                                        <SelectTrigger className="h-10 text-xs">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {months.map(m => (
                                                <SelectItem key={m} value={m.toString()}>Tháng {m}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-emerald-50/50 p-3 rounded-lg border border-emerald-100">
                            <p className="text-[10px] text-emerald-600 font-bold uppercase mb-1">Thực hiện hiện tại</p>
                            <div className="text-xl font-bold text-emerald-700">
                                {fetchingDetail ? <Loader2 className="h-5 w-5 animate-spin" /> : (currentPerformance?.actual?.toLocaleString() || '0')}
                            </div>
                        </div>
                        <div className="bg-gray-50 p-3 rounded-lg border">
                            <p className="text-[10px] text-gray-500 font-bold uppercase mb-1">KPI đang áp dụng</p>
                            <div className="text-xl font-bold text-gray-700">
                                {fetchingDetail ? <Loader2 className="h-5 w-5 animate-spin" /> : (currentPerformance?.target?.toLocaleString() || '0')}
                            </div>
                        </div>
                    </div>

                    {/* Target input */}
                    <div className="space-y-2">
                        <Label htmlFor="kpi" className="text-sm font-bold">Chỉ tiêu KPI mới</Label>
                        <div className="relative">
                            <Input
                                id="kpi"
                                type="text"
                                className="h-12 text-lg font-bold pr-10"
                                value={newValue ? Number(newValue.replace(/[^0-9]/g, '')).toLocaleString('vi-VN') : ''}
                                onChange={(e) => {
                                    const rawValue = e.target.value.replace(/[^0-9]/g, '');
                                    setNewValue(rawValue);
                                }}
                                placeholder="Nhập số..."
                            />
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium text-xs">
                                VND
                            </div>
                        </div>
                        <p className="text-[11px] text-muted-foreground italic">
                            * Lưu ý: Tổng KPI các tháng phải nhỏ hơn hoặc bằng KPI năm.
                        </p>
                    </div>
                </div>
                <DialogFooter className="gap-2 sm:gap-0">
                    <Button variant="outline" onClick={onClose} disabled={loading} className="w-full sm:w-auto">Hủy</Button>
                    <Button onClick={handleSave} disabled={loading || fetchingDetail} className="w-full sm:w-auto min-w-[120px]">
                        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Lưu kế hoạch
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
