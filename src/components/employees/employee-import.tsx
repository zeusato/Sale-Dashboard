
'use client'

import { useState } from 'react'
import ExcelJS from 'exceljs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { importEmployees, EmployeeImportData } from '@/app/(dashboard)/employees/actions'

export function EmployeeImport() {
    const [loading, setLoading] = useState(false)
    const [message, setMessage] = useState('')

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        setLoading(true)
        setMessage('Reading file...')

        try {
            const buffer = await file.arrayBuffer()
            const workbook = new ExcelJS.Workbook()
            await workbook.xlsx.load(buffer)

            const worksheet = workbook.getWorksheet(1) // Get first worksheet
            if (!worksheet) throw new Error('No worksheet found')

            const employees: EmployeeImportData[] = []

            worksheet.eachRow((row, rowNumber) => {
                if (rowNumber === 1) return // Skip header

                // ExcelJS rows are 1-based, cells are 1-based
                // Index mapping:
                // 1: Broker ID
                // 2: Branch
                // 3: Name
                // 4: Manager ID
                // 5: Team
                // 6: Start Date
                // 7: End Date

                const getCellVal = (idx: number) => {
                    const val = row.getCell(idx).value
                    return val ? String(val) : null
                }

                const brokerId = getCellVal(1)
                if (!brokerId) return

                const parseDate = (val: any) => {
                    if (!val) return null
                    const str = String(val)
                    if (str.length === 8 && /^\d+$/.test(str)) {
                        // YYYYMMDD
                        return `${str.slice(0, 4)}-${str.slice(4, 6)}-${str.slice(6, 8)}`
                    }
                    // Handle Excel Date object if applicable
                    if (val instanceof Date) {
                        return val.toISOString().split('T')[0]
                    }
                    return null
                }

                let endDate = parseDate(row.getCell(7).value)
                const rawEndDate = String(row.getCell(7).value)
                if (rawEndDate === '30000101') {
                    endDate = '3000-01-01'
                }

                employees.push({
                    broker_id: brokerId,
                    branch_code: row.getCell(2).value ? Number(row.getCell(2).value) : null,
                    full_name: getCellVal(3) || '',
                    manager_id: getCellVal(4),
                    team_code: getCellVal(5),
                    start_date: parseDate(row.getCell(6).value),
                    end_date: endDate,
                })
            })

            setMessage(`Importing ${employees.length} records...`)
            const result = await importEmployees(employees)

            if (result.error) {
                setMessage(`Error: ${result.error}`)
            } else {
                setMessage(`Successfully imported ${result.count} employees.`)
            }

        } catch (err: any) {
            console.error(err)
            setMessage('Error parsing file: ' + err.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="flex items-center gap-4">
            <Input
                type="file"
                accept=".xlsx, .xls"
                onChange={handleFileUpload}
                disabled={loading}
                className="max-w-xs"
            />
            {loading && <span className="text-sm text-gray-500">Processing...</span>}
            {message && <span className="text-sm font-medium">{message}</span>}
        </div>
    )
}
