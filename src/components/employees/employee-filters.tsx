
'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import React, { useCallback, useEffect, useState } from 'react'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import { EmployeeSearch } from './employee-search'

type Branch = {
    branch_code: number
    branch_name: string
}

type Team = {
    team_code: string
    team_name: string
    branch_code: number
}

type Props = {
    branches: Branch[]
    teams: Team[]
}

export function EmployeeFilters({ branches, teams }: Props) {
    const router = useRouter()
    const searchParams = useSearchParams()

    // Initialize state from URL params
    const [branch, setBranch] = useState(searchParams.get('branch') || 'all')
    const [team, setTeam] = useState(searchParams.get('team') || 'all')

    // Create query string
    const createQueryString = useCallback(
        (name: string, value: string) => {
            const params = new URLSearchParams(searchParams.toString())
            if (value && value !== 'all') {
                params.set(name, value)
            } else {
                params.delete(name)
            }
            // If branch changes, reset team if it doesn't belong to new branch (handled in handler)
            return params.toString()
        },
        [searchParams]
    )

    // Sync state with URL params when they change
    useEffect(() => {
        setBranch(searchParams.get('branch') || 'all')
        setTeam(searchParams.get('team') || 'all')
    }, [searchParams])

    // Filter teams based on selected branch
    const filteredTeams = branch === 'all'
        ? teams
        : teams.filter(t => t.branch_code === Number(branch))

    const handleBranchChange = (value: string) => {
        setBranch(value)
        setTeam('all') // Reset team when branch changes

        const params = new URLSearchParams(searchParams.toString())
        if (value && value !== 'all') {
            params.set('branch', value)
        } else {
            params.delete('branch')
        }
        params.delete('team') // Always reset team param

        params.delete('team') // Always reset team param

        router.push('?' + params.toString(), { scroll: false })
    }

    const handleTeamChange = (value: string) => {
        setTeam(value)
        router.push('?' + createQueryString('team', value), { scroll: false })
    }

    return (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <EmployeeSearch />

            <Select value={branch} onValueChange={handleBranchChange}>
                <SelectTrigger className="w-[200px]">
                    <SelectValue placeholder="Chọn Chi Nhánh" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">Tất cả CN</SelectItem>
                    {branches.map((b) => (
                        <SelectItem key={b.branch_code} value={String(b.branch_code)}>
                            {b.branch_name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>

            <Select value={team} onValueChange={handleTeamChange}>
                <SelectTrigger className="w-[200px]">
                    <SelectValue placeholder="Chọn Team" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">Tất cả Team</SelectItem>
                    {filteredTeams.map((t) => (
                        <SelectItem key={t.team_code} value={t.team_code}>
                            {t.team_name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    )
}
