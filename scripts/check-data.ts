
import * as XLSX from 'xlsx'
import path from 'path'
import fs from 'fs'

const FILE_PATH = path.resolve(__dirname, '../MG039-LMG-Danhsachremiser (tính đến 10.02).xls')

function check() {
    if (!fs.existsSync(FILE_PATH)) {
        console.error('File not found!')
        return
    }

    const workbook = XLSX.readFile(FILE_PATH)
    const sheetName = workbook.SheetNames[0]
    const worksheet = workbook.Sheets[sheetName]
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][]

    const employees = new Map<string, any>()
    const managers = new Set<string>()

    for (let i = 0; i < jsonData.length; i++) {
        const row = jsonData[i]
        if (!row[0] || String(row[0]).includes('Mã user') || String(row[0]).includes('DANH SÁCH')) continue

        const brokerId = String(row[0])
        const managerId = row[3] ? String(row[3]) : null

        employees.set(brokerId, { brokerId, managerId, name: row[2] })
        if (managerId) managers.add(managerId)
    }

    // Find a manager (someone who is in the managers set AND exists as an employee)
    let sampleManager = null
    for (const mgrId of managers) {
        if (employees.has(mgrId)) {
            sampleManager = employees.get(mgrId)
            break
        }
    }

    // Find an employee (someone who is NOT in the managers set)
    let sampleEmployee = null
    for (const [id, emp] of employees) {
        if (!managers.has(id)) {
            sampleEmployee = emp
            break
        }
    }

    console.log('--- SUGGESTED TEST ACCOUNTS ---')
    if (sampleManager) {
        console.log(`MANAGER: ${sampleManager.brokerId} (${sampleManager.name})`)
    }
    if (sampleEmployee) {
        console.log(`EMPLOYEE: ${sampleEmployee.brokerId} (${sampleEmployee.name})`)
    }
}

check()
