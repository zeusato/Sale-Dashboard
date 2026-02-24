'use client'

import { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { addNewEmployees, NewEmployeeInput } from '@/app/(dashboard)/data/actions'
import { getManagersByTeam } from '@/app/(dashboard)/employees/actions'
import { SalesRecord } from '@/lib/excel-parser'

type BrokerFormData = {
    broker_id: string
    broker_name: string
    team_code: string
    manager_id: string
    start_date: string
    end_date: string
}

type ManagerOption = {
    broker_id: string
    full_name: string
}

type Props = {
    open: boolean
    onOpenChange: (open: boolean) => void
    newBrokerIds: string[]
    salesRecords: SalesRecord[]
    onSaved: () => void
}

export function NewBrokerModal({ open, onOpenChange, newBrokerIds, salesRecords, onSaved }: Props) {
    const [formData, setFormData] = useState<BrokerFormData[]>([])
    const [managersMap, setManagersMap] = useState<Record<string, ManagerOption[]>>({})
    const [loadingManagers, setLoadingManagers] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)

    // Initialize form data from sales records when modal opens
    useEffect(() => {
        if (open && newBrokerIds.length > 0) {
            const initialData = newBrokerIds.map(id => {
                const record = salesRecords.find(r => r.broker_id === id)
                return {
                    broker_id: id,
                    broker_name: record?.broker_name || '',
                    team_code: record?.team_code || '',
                    manager_id: '',
                    start_date: '',
                    end_date: '',
                }
            })
            setFormData(initialData)
            setError(null)

            // Fetch managers for each unique team
            const teams = [...new Set(initialData.map(d => d.team_code).filter(Boolean))]
            fetchManagers(teams)
        }
    }, [open, newBrokerIds, salesRecords])

    const fetchManagers = async (teams: string[]) => {
        setLoadingManagers(true)
        try {
            const results: Record<string, ManagerOption[]> = {}
            await Promise.all(
                teams.map(async (team) => {
                    const managers = await getManagersByTeam(team)
                    results[team] = managers
                })
            )
            setManagersMap(results)
        } catch (err) {
            console.error('Error fetching managers:', err)
        } finally {
            setLoadingManagers(false)
        }
    }

    const updateField = (index: number, field: keyof BrokerFormData, value: string) => {
        setFormData(prev => {
            const updated = [...prev]
            updated[index] = { ...updated[index], [field]: value }
            return updated
        })
    }

    const allValid = formData.every(d => d.manager_id !== '')

    const handleSave = async () => {
        if (!allValid) return

        setIsSaving(true)
        setError(null)

        try {
            const employees: NewEmployeeInput[] = formData.map(d => ({
                broker_id: d.broker_id,
                full_name: d.broker_name,
                team_code: d.team_code,
                manager_id: d.manager_id.split(' - ')[0].trim(), // Only save the code, not the name
                start_date: d.start_date || null,
                end_date: d.end_date || null,
            }))

            console.log('[NewBrokerModal] Saving employees:', JSON.stringify(employees))

            const result = await addNewEmployees(employees)

            if (result.success) {
                onOpenChange(false)
                onSaved()
            } else {
                setError(result.error || 'Đã xảy ra lỗi')
            }
        } catch (err) {
            console.error(err)
            setError('Đã xảy ra lỗi khi lưu')
        } finally {
            setIsSaving(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Thêm Mã MG Mới</DialogTitle>
                    <DialogDescription>
                        Bổ sung thông tin cho {newBrokerIds.length} mã MG mới trước khi nhập dữ liệu doanh số.
                    </DialogDescription>
                </DialogHeader>

                {loadingManagers ? (
                    <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground">
                        <Loader2 className="h-5 w-5 animate-spin" />
                        Đang tải danh sách quản lý...
                    </div>
                ) : (
                    <div className="space-y-4">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-[100px]">Mã MG</TableHead>
                                    <TableHead className="w-[150px]">Tên Môi Giới</TableHead>
                                    <TableHead className="w-[90px]">Team</TableHead>
                                    <TableHead className="w-[200px]">Manager <span className="text-red-500">*</span></TableHead>
                                    <TableHead className="w-[130px]">Ngày BĐ</TableHead>
                                    <TableHead className="w-[130px]">Ngày KT</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {formData.map((row, index) => (
                                    <TableRow key={row.broker_id}>
                                        <TableCell className="font-medium">{row.broker_id}</TableCell>
                                        <TableCell className="text-sm">{row.broker_name}</TableCell>
                                        <TableCell className="text-sm">{row.team_code}</TableCell>
                                        <TableCell>
                                            <Select
                                                value={row.manager_id}
                                                onValueChange={(val) => updateField(index, 'manager_id', val)}
                                            >
                                                <SelectTrigger className={`w-full ${!row.manager_id ? 'border-red-300' : ''}`}>
                                                    <SelectValue placeholder="Chọn Manager" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {(managersMap[row.team_code] || []).length === 0 ? (
                                                        <SelectItem value="__none" disabled>
                                                            Không có MG trong team
                                                        </SelectItem>
                                                    ) : (
                                                        (managersMap[row.team_code] || []).map(m => (
                                                            <SelectItem key={m.broker_id} value={m.broker_id}>
                                                                {m.broker_id} - {m.full_name}
                                                            </SelectItem>
                                                        ))
                                                    )}
                                                </SelectContent>
                                            </Select>
                                        </TableCell>
                                        <TableCell>
                                            <Input
                                                type="date"
                                                value={row.start_date}
                                                onChange={(e) => updateField(index, 'start_date', e.target.value)}
                                                className="w-full"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Input
                                                type="date"
                                                value={row.end_date}
                                                onChange={(e) => updateField(index, 'end_date', e.target.value)}
                                                className="w-full"
                                            />
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                )}

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded text-sm">
                        {error}
                    </div>
                )}

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
                        Hủy
                    </Button>
                    <Button onClick={handleSave} disabled={!allValid || isSaving}>
                        {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Lưu {formData.length} nhân viên mới
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
