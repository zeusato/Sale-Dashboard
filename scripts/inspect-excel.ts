
import * as XLSX from 'xlsx'
import path from 'path'
import fs from 'fs'

const FILE_PATH = path.resolve(__dirname, '../MG039-LMG-Danhsachremiser (tính đến 10.02).xls')

async function inspect() {
    console.log('Reading file:', FILE_PATH)
    if (!fs.existsSync(FILE_PATH)) {
        console.error('File not found!')
        return
    }

    const workbook = XLSX.readFile(FILE_PATH)
    const sheetName = workbook.SheetNames[0]
    console.log('Sheet Name:', sheetName)

    const worksheet = workbook.Sheets[sheetName]
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 })

    console.log('Row Count:', jsonData.length)

    // Print first 5 rows
    jsonData.slice(0, 5).forEach((row, index) => {
        console.log(`Row ${index}:`, JSON.stringify(row))
    })
}

inspect()
