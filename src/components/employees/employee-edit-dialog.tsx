
'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import { updateEmployee, getSampleFilterData, getManagersByTeam } from '@/app/(dashboard)/employees/actions'
import { Pencil } from 'lucide-react'

type Employee = {
    broker_id: string
    full_name: string
    branch_code: number | null
    manager_id: string | null
    team_code: string | null
    start_date: string | null
    end_date: string | null
}

export function EmployeeEditDialog({ employee }: { employee: Employee }) {
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState({
        branch_code: employee.branch_code ? String(employee.branch_code) : '',
        manager_id: employee.manager_id || '',
        team_code: employee.team_code || '',
        start_date: employee.start_date || '',
        end_date: employee.end_date || '',
    })

    const [branches, setBranches] = useState<{ branch_code: number, branch_name: string }[]>([])
    const [teams, setTeams] = useState<{ team_code: string, team_name: string, branch_code: number }[]>([])
    const [managers, setManagers] = useState<{ broker_id: string, full_name: string }[]>([])

    // Fetch initial data
    useEffect(() => {
        if (open) {
            const fetchData = async () => {
                const data = await getSampleFilterData()
                setBranches(data.branches)
                setTeams(data.teams)
            }
            fetchData()
        }
    }, [open])

    // Fetch managers when team changes or dialog opens
    useEffect(() => {
        if (!open) return

        if (formData.team_code) {
            const fetchManagers = async () => {
                const managersData = await getManagersByTeam(formData.team_code)
                setManagers(managersData)
            }
            fetchManagers()
        } else {
            setManagers([])
        }
    }, [open, formData.team_code])


    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value })
    }

    const handleBranchChange = (value: string) => {
        setFormData(prev => ({
            ...prev,
            branch_code: value,
            team_code: '', // Reset team
            manager_id: '' // Reset manager
        }))
    }

    const handleTeamChange = (value: string) => {
        setFormData(prev => ({
            ...prev,
            team_code: value,
            manager_id: '' // Reset manager
        }))
    }

    const handleManagerChange = (value: string) => {
        setFormData(prev => ({
            ...prev,
            manager_id: value
        }))
    }

    const filteredTeams = formData.branch_code
        ? teams.filter(t => t.branch_code === Number(formData.branch_code))
        : teams

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        const payload = {
            branch_code: formData.branch_code ? Number(formData.branch_code) : null,
            manager_id: formData.manager_id || null,
            team_code: formData.team_code || null,
            start_date: formData.start_date || null,
            end_date: formData.end_date || null,
        }

        const result = await updateEmployee(employee.broker_id, payload)
        setLoading(false)

        if (result.error) {
            alert(result.error)
        } else {
            setOpen(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="icon">
                    <Pencil className="h-4 w-4" />
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Edit Employee</DialogTitle>
                    <DialogDescription>
                        {employee.full_name} ({employee.broker_id})
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="branch_code" className="text-right">
                            Branch
                        </Label>
                        <Select value={formData.branch_code} onValueChange={handleBranchChange}>
                            <SelectTrigger className="col-span-3">
                                <SelectValue placeholder="Select Branch" />
                            </SelectTrigger>
                            <SelectContent>
                                {branches.map(b => (
                                    <SelectItem key={b.branch_code} value={String(b.branch_code)}>
                                        {b.branch_name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="team_code" className="text-right">
                            Team
                        </Label>
                        <Select value={formData.team_code} onValueChange={handleTeamChange} disabled={!formData.branch_code}>
                            <SelectTrigger className="col-span-3">
                                <SelectValue placeholder="Select Team" />
                            </SelectTrigger>
                            <SelectContent>
                                {filteredTeams.map(t => (
                                    <SelectItem key={t.team_code} value={t.team_code}>
                                        {t.team_name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="manager_id" className="text-right">
                            Manager
                        </Label>
                        <Select value={formData.manager_id} onValueChange={handleManagerChange} disabled={!formData.team_code}>
                            <SelectTrigger className="col-span-3">
                                <SelectValue placeholder="Select Manager" />
                            </SelectTrigger>
                            <SelectContent>
                                {managers.map(m => (
                                    <SelectItem key={m.broker_id} value={m.broker_id}>
                                        {m.full_name} ({m.broker_id})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="start_date" className="text-right">
                            Start Date
                        </Label>
                        <Input
                            id="start_date"
                            name="start_date"
                            type="date"
                            value={formData.start_date}
                            onChange={handleChange}
                            className="col-span-3"
                        />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="end_date" className="text-right">
                            End Date
                        </Label>
                        <Input
                            id="end_date"
                            name="end_date"
                            type="date"
                            value={formData.end_date}
                            onChange={handleChange}
                            className="col-span-3"
                        />
                    </div>
                    <DialogFooter>
                        <Button type="submit" disabled={loading}>
                            {loading ? 'Saving...' : 'Save changes'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
