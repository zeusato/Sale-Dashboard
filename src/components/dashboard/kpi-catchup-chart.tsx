'use client'

import { useState, useMemo, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Flag, Trophy, Users, User, Info } from 'lucide-react'
import { SaleKpiPerformance } from '@/app/(dashboard)/sales/actions'
import { cn } from '@/lib/utils'

type Props = {
    data: SaleKpiPerformance[]
}

export function KpiCatchUpChart({ data }: Props) {
    const [viewMode, setViewMode] = useState<'TEAM' | 'BROKER'>(() => {
        if (typeof window !== 'undefined') {
            return (localStorage.getItem('chart_viewMode') as 'TEAM' | 'BROKER') || 'TEAM'
        }
        return 'TEAM'
    })
    const [selectedTeam, setSelectedTeam] = useState<string>(() => {
        if (typeof window !== 'undefined') {
            return localStorage.getItem('chart_selectedTeam') || ''
        }
        return ''
    })

    // Persist chart options
    useEffect(() => {
        localStorage.setItem('chart_viewMode', viewMode)
        localStorage.setItem('chart_selectedTeam', selectedTeam)
    }, [viewMode, selectedTeam])

    const availableTeams = useMemo(() => {
        return data.filter(d => d.type === 'TEAM')
    }, [data])

    // Filter and calculate percentages
    const chartData = useMemo(() => {
        let items = data.filter(d => d.type === viewMode)

        if (viewMode === 'BROKER') {
            const teamFilter = selectedTeam || availableTeams[0]?.id
            if (teamFilter) {
                items = items.filter(d => d.parent_id === teamFilter)
            } else {
                items = []
            }
        }

        return items.map(item => {
            const percent = item.target > 0 ? (item.actual / item.target) * 100 : 0
            return {
                ...item,
                percent,
                displayPercent: Math.min(percent, 120), // Cap visually at 120% so it doesn't break UI
                isOverachiever: percent >= 100
            }
        }).sort((a, b) => b.percent - a.percent) // Sort highest to lowest for z-index
    }, [data, viewMode, selectedTeam, availableTeams])

    // Find the max percent to define the scale, minimum scale is 100%
    const maxPercent = useMemo(() => {
        const highest = Math.max(...chartData.map(d => d.percent), 0)
        return Math.max(100, Math.ceil(highest / 10) * 10) // Round up to nearest 10, min 100
    }, [chartData])

    // Helper to position items on the track (0 to maxPercent -> 0% to 100% width)
    const getPosition = (percent: number) => {
        return (Math.min(percent, maxPercent) / maxPercent) * 100
    }

    if (!data || data.length === 0) return null

    return (
        <Card className="shadow-sm border-slate-200 relative z-10 overflow-visible">
            <CardHeader className="py-3 bg-slate-50 border-b border-slate-100 flex flex-row items-center justify-between gap-4">
                <div>
                    <CardTitle className="text-lg flex items-center gap-2 text-slate-800">
                        <Trophy className="h-5 w-5 text-amber-500" />
                        Đường đua KPI
                    </CardTitle>
                    <CardDescription>
                        Theo dõi tiến độ hoàn thành chỉ tiêu kinh doanh
                    </CardDescription>
                </div>

                {/* View Toggles & Filters */}
                <div className="flex flex-col sm:flex-row items-end sm:items-center gap-3">
                    {/* Team Selector when in BROKER mode */}
                    {viewMode === 'BROKER' && availableTeams.length > 0 && (
                        <Select
                            value={selectedTeam || availableTeams[0]?.id}
                            onValueChange={setSelectedTeam}
                        >
                            <SelectTrigger className="w-[180px] h-8 text-xs bg-white">
                                <SelectValue placeholder="Chọn Team" />
                            </SelectTrigger>
                            <SelectContent>
                                {availableTeams.map(team => (
                                    <SelectItem key={team.id} value={team.id} className="text-xs">
                                        {team.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}

                    <div className="flex bg-slate-200/50 p-1 rounded-lg border border-slate-200">
                        <Button
                            variant={viewMode === 'TEAM' ? 'default' : 'ghost'}
                            size="sm"
                            className={cn("h-8 px-4 text-xs font-semibold transiton-all", viewMode === 'TEAM' && "shadow-sm")}
                            onClick={() => setViewMode('TEAM')}
                        >
                            <Users className="h-3.5 w-3.5 mr-2" />
                            Team / Chi nhánh
                        </Button>
                        <Button
                            variant={viewMode === 'BROKER' ? 'default' : 'ghost'}
                            size="sm"
                            className={cn("h-8 px-4 text-xs font-semibold transiton-all", viewMode === 'BROKER' && "shadow-sm")}
                            onClick={() => {
                                setViewMode('BROKER')
                                if (!selectedTeam && availableTeams.length > 0) {
                                    setSelectedTeam(availableTeams[0].id)
                                }
                            }}
                        >
                            <User className="h-3.5 w-3.5 mr-2" />
                            Môi giới
                        </Button>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="pt-10 pb-14 px-6 sm:px-10 relative">

                {/* The Track Base */}
                <div className="relative h-12 w-full rounded-full bg-gradient-to-r from-slate-100 via-slate-200 to-slate-100 shadow-inner border border-slate-300">

                    {/* Track Markings (grid lines) */}
                    <div className="absolute inset-0 flex justify-between px-2">
                        {[0, 25, 50, 75, 100].map(mark => {
                            // Scale marks if maxPercent > 100
                            const markValue = (mark / 100) * maxPercent
                            const pos = getPosition(markValue)

                            return (
                                <div key={mark} className="h-full flex flex-col items-center" style={{ left: `${pos}%`, position: 'absolute' }}>
                                    <div className="w-px h-full bg-white/50 z-0"></div>
                                    <span className="absolute -bottom-6 text-[10px] font-bold text-slate-400">
                                        {markValue.toFixed(0)}%
                                    </span>
                                </div>
                            )
                        })}
                    </div>

                    {/* Finish Line (Goal) at 100% */}
                    <div
                        className="absolute h-16 w-1 border-l-2 border-dashed border-emerald-500 z-10 -top-2 flex flex-col items-center"
                        style={{ left: `${getPosition(100)}%` }}
                    >
                        <div className="absolute -top-8 bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded text-[10px] font-bold border border-emerald-200 shadow-sm flex items-center gap-1 whitespace-nowrap">
                            <Flag className="h-3 w-3" />
                            ĐÍCH (100%)
                        </div>
                    </div>

                    {/* Runners (Markers) */}
                    {chartData.map((item, idx) => {
                        // Alternate top/bottom placement to reduce overlapping
                        const isTop = idx % 2 === 0
                        const leftPos = getPosition(item.percent)

                        // Z-index: lower index (higher %) gets higher z-index to stay on top
                        const zIndex = 50 - idx

                        return (
                            <motion.div
                                key={item.id}
                                className="absolute top-0 h-full w-[2px] cursor-pointer group flex items-center justify-center transition-all hover:z-50"
                                style={{
                                    left: `${leftPos}%`,
                                    zIndex
                                }}
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ duration: 0.5, delay: idx * 0.05 }}
                            >
                                {/* The vertical line marker */}
                                <div className={cn(
                                    "w-1 h-[140%] drop-shadow-md rounded-full transition-transform group-hover:scale-y-150",
                                    item.isOverachiever ? "bg-emerald-500" : "bg-blue-600 outline outline-2 outline-white"
                                )} />

                                {/* Avatar / Indicator Bulb */}
                                <div className={cn(
                                    "absolute w-4 h-4 rounded-full border-2 border-white shadow-md flex items-center justify-center text-[8px] font-bold text-white transition-transform group-hover:scale-125 z-20",
                                    item.isOverachiever ? "bg-emerald-500" : "bg-blue-600"
                                )}>
                                    {item.name.charAt(0)}
                                </div>

                                {/* Label Card (Staggered top/bottom) */}
                                <div className={cn(
                                    "absolute flex-col items-center pointer-events-none transition-all duration-200 opacity-70 group-hover:opacity-100 group-hover:z-50 drop-shadow-lg",
                                    isTop ? "bottom-full mb-3" : "top-full mt-3"
                                )}>
                                    {/* Tooltip Arrow */}
                                    <div className={cn(
                                        "w-2 h-2 rotate-45 mx-auto",
                                        item.isOverachiever ? "bg-emerald-600" : "bg-white",
                                        isTop ? "mb-[-4px] translate-y-[2px]" : "mt-[-4px] translate-y-[-2px]"
                                    )} style={{ display: 'none' /* hidden for cleaner look but kept logic if needed */ }}></div>

                                    <div className={cn(
                                        "flex flex-col items-center p-1.5 rounded-md text-xs font-medium whitespace-nowrap min-w-[100px] text-center border shadow-xl relative backdrop-blur-sm",
                                        item.isOverachiever
                                            ? "bg-emerald-600/90 text-white border-emerald-500"
                                            : "bg-white/95 text-slate-800 border-slate-200"
                                    )}>
                                        {/* Connector Line to Label */}
                                        <div className={cn(
                                            "absolute w-px h-3",
                                            item.isOverachiever ? "bg-emerald-500" : "bg-slate-300",
                                            isTop ? "-bottom-3" : "-top-3"
                                        )} />

                                        <span className="font-bold truncate max-w-[120px]">{item.name}</span>
                                        <div className="flex items-center gap-1.5 mt-0.5">
                                            <span className={cn(
                                                "font-black",
                                                item.isOverachiever ? "text-emerald-100" : "text-blue-600"
                                            )}>
                                                {item.percent.toFixed(1)}%
                                            </span>
                                        </div>
                                        {/* Detailed Tooltip on Hover only */}
                                        <div className="hidden group-hover:flex flex-col text-[10px] mt-1 pt-1 border-t w-full opacity-90 border-current/20">
                                            <div className="flex justify-between gap-3">
                                                <span className="opacity-80">Thực hiện:</span>
                                                <span>{(item.actual / 1000000).toLocaleString(undefined, { maximumFractionDigits: 1 })}M</span>
                                            </div>
                                            <div className="flex justify-between gap-3">
                                                <span className="opacity-80">Kế hoạch:</span>
                                                <span>{(item.target / 1000000).toLocaleString(undefined, { maximumFractionDigits: 1 })}M</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        )
                    })}
                </div>

                {chartData.length === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/50 backdrop-blur-[1px] rounded-lg z-50">
                        <div className="flex flex-col items-center text-slate-400 gap-2">
                            <Info className="h-6 w-6" />
                            <span className="text-sm font-medium">Không có dữ liệu tiến độ cho kỳ này</span>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    )
}
