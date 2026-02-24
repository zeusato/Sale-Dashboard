'use client'

import React from 'react'

import { useState } from 'react'
import { ChevronDown, ChevronRight, Edit2 } from 'lucide-react'
import { SaleKpiPerformance } from './actions'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Props = {
    data: SaleKpiPerformance[]
    onEdit: (item: SaleKpiPerformance) => void
}

export function SalesTable({ data, onEdit }: Props) {
    const [expandedTeams, setExpandedTeams] = useState<Set<string>>(new Set())

    const toggleTeam = (teamId: string) => {
        const next = new Set(expandedTeams)
        if (next.has(teamId)) next.delete(teamId)
        else next.add(teamId)
        setExpandedTeams(next)
    }

    const teams = data.filter(item => item.type === 'TEAM')
    const brokers = data.filter(item => item.type === 'BROKER')

    // Grouping by branch
    const branchGroups: Record<string, SaleKpiPerformance[]> = {}
    teams.forEach(t => {
        const branch = t.branch_name || 'Khác'
        if (!branchGroups[branch]) branchGroups[branch] = []
        branchGroups[branch].push(t)
    })

    // Sort branches by total sales
    const sortedBranches = Object.entries(branchGroups).sort((a, b) => {
        const aSum = a[1].reduce((acc, curr) => acc + curr.actual, 0)
        const bSum = b[1].reduce((acc, curr) => acc + curr.actual, 0)
        return bSum - aSum
    })

    return (
        <div className="w-full border rounded-lg bg-white overflow-hidden shadow-sm">
            <table className="w-full text-sm text-left border-collapse">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b">
                    <tr>
                        <th className="px-4 py-3 w-16 text-center">STT</th>
                        <th className="px-4 py-3">Team / Môi giới</th>
                        <th className="px-4 py-3 w-[200px]">Tiến độ</th>
                        <th className="px-4 py-3 text-right">DS Cá nhân</th>
                        <th className="px-4 py-3 text-right">DS CTV</th>
                        <th className="px-4 py-3 text-right">Tổng DS</th>
                        <th className="px-4 py-3 text-right">Kế hoạch</th>
                        <th className="px-4 py-3 text-right">Còn lại</th>
                        <th className="px-4 py-3 text-center">Thao tác</th>
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {sortedBranches.map(([branchName, branchTeams], bIdx) => {
                        const totalActual = branchTeams.reduce((acc, curr) => acc + curr.actual, 0)
                        const totalTarget = branchTeams.reduce((acc, curr) => acc + curr.target, 0)
                        const totalRemaining = branchTeams.reduce((acc, curr) => acc + Math.max(0, curr.target - curr.actual), 0)

                        return (
                            <React.Fragment key={`branch-${branchName}`}>
                                <tr key={`branch-${branchName}`} className="bg-slate-50 font-bold text-slate-700 border-t-2 border-slate-200">
                                    <td className="px-4 py-3"></td>
                                    <td colSpan={4} className="px-4 py-3 tracking-wider text-xs">
                                        <div className="flex items-center gap-2">
                                            <div className="w-1.5 h-4 bg-primary rounded-full" />
                                            {branchName.toUpperCase()}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        {totalActual.toLocaleString()}
                                    </td>
                                    <td className="px-4 py-3 text-right text-gray-400 font-medium">
                                        {totalTarget.toLocaleString()}
                                    </td>
                                    <td className="px-4 py-3 text-right text-blue-600">
                                        {totalRemaining.toLocaleString()}
                                    </td>
                                    <td className="px-4 py-3"></td>
                                </tr>
                                {branchTeams.sort((a, b) => b.actual - a.actual).map((team, tIdx) => (
                                    <TeamRow
                                        key={team.id}
                                        team={team}
                                        index={tIdx + 1}
                                        expanded={expandedTeams.has(team.id)}
                                        onToggle={() => toggleTeam(team.id)}
                                        onEdit={() => onEdit(team)}
                                        brokers={brokers.filter(b => b.parent_id === team.id)}
                                        onEditBroker={onEdit}
                                    />
                                ))}
                            </React.Fragment>
                        )
                    })}
                </tbody>
            </table>
        </div>
    )
}

function TeamRow({ team, index, expanded, onToggle, onEdit, brokers, onEditBroker }: {
    team: SaleKpiPerformance,
    index: number,
    expanded: boolean,
    onToggle: () => void,
    onEdit: () => void,
    brokers: SaleKpiPerformance[],
    onEditBroker: (b: SaleKpiPerformance) => void
}) {
    return (
        <>
            <tr className="hover:bg-gray-50 group cursor-pointer" onClick={onToggle}>
                <td className="px-4 py-4 text-center font-medium">{index}</td>
                <td className="px-4 py-3">
                    <div className="flex items-center gap-2 font-bold text-gray-900">
                        {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        {team.name} ({team.id})
                    </div>
                </td>
                <td className="px-4 py-3">
                    <ProgressBar actual={team.actual} target={team.target} />
                </td>
                <td className="px-4 py-3 text-right font-medium">
                    {(team.personal_sales ?? team.actual).toLocaleString()}
                </td>
                <td className="px-4 py-3 text-right text-orange-600">
                    {(team.ctv_sales ?? 0).toLocaleString()}
                </td>
                <td className="px-4 py-3 text-right font-bold">
                    {team.actual.toLocaleString()}
                </td>
                <td className="px-4 py-3 text-right text-gray-500">
                    {team.target.toLocaleString()}
                </td>
                <td className="px-4 py-3 text-right font-medium text-blue-600">
                    {Math.max(0, team.target - team.actual).toLocaleString()}
                </td>
                <td className="px-4 py-3 text-center">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => { e.stopPropagation(); onEdit(); }}
                        className="transition-opacity"
                    >
                        <Edit2 className="h-4 w-4" />
                    </Button>
                </td>
            </tr>
            {expanded && brokers.map((broker, bIdx) => (
                <tr key={broker.id} className="bg-gray-50/50 hover:bg-gray-100 group">
                    <td className="px-4 py-3"></td>
                    <td className="px-4 py-3 pl-12 text-gray-600">
                        <span className="text-xs font-mono bg-gray-200 px-1 rounded mr-2">MG</span>
                        {broker.name} ({broker.id})
                    </td>
                    <td className="px-4 py-3">
                        <ProgressBar actual={broker.actual} target={broker.target} />
                    </td>
                    <td className="px-4 py-3 text-right">{(broker.personal_sales ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right text-orange-600">{(broker.ctv_sales ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-bold">{broker.actual.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right text-muted-foreground">{broker.target.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right">{Math.max(0, broker.target - broker.actual).toLocaleString()}</td>
                    <td className="px-4 py-3 text-center">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onEditBroker(broker)}
                            className="transition-opacity"
                        >
                            <Edit2 className="h-4 w-4 text-gray-400" />
                        </Button>
                    </td>
                </tr>
            ))}
        </>
    )
}

function ProgressBar({ actual, target, className }: { actual: number, target: number, className?: string }) {
    if (actual === 0 && target === 0) return (
        <div className={cn("w-full h-8 bg-gray-100 rounded relative overflow-hidden flex items-center justify-center text-[10px] text-gray-400", className)}>
            Chưa có KH/TH
        </div>
    )

    const max = Math.max(actual, target)
    const actualWidth = (actual / max) * 100
    const targetWidth = (target / max) * 100
    const percent = target > 0 ? (actual / target) * 100 : 0

    return (
        <div className={cn("w-full h-8 bg-gray-100 rounded relative overflow-hidden border border-gray-200", className)}>
            {/* Target Bar (Plan) */}
            <div
                className="absolute top-0 left-0 h-full bg-blue-100 border-r border-blue-300"
                style={{ width: `${targetWidth}%` }}
            />
            {/* Actual Bar (Reality) */}
            <div
                className={cn(
                    "absolute top-1 left-0 h-6 transition-all duration-500 rounded-r shadow-sm",
                    percent >= 100 ? "bg-emerald-500" : "bg-blue-500"
                )}
                style={{ width: `${actualWidth}%` }}
            />
            {/* Label */}
            <div className="absolute inset-0 flex items-center justify-center font-bold text-[11px] mixture-blend-difference drop-shadow-sm text-white">
                {percent.toFixed(1)}%
            </div>
        </div>
    )
}
