'use client'

import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileSpreadsheet, Check, X, Loader2, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { parseSalesExcel, ParseResult, SalesRecord } from '@/lib/excel-parser'
import { saveSalesData, checkNewBrokerIds } from '@/app/(dashboard)/data/actions'
import { NewBrokerModal } from '@/components/data/new-broker-modal'


export function SalesImport() {
    const [file, setFile] = useState<File | null>(null)
    const [previewData, setPreviewData] = useState<ParseResult | null>(null)
    const [isLoading, setIsLoading] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [newBrokerIds, setNewBrokerIds] = useState<string[]>([])
    const [isCheckingBrokers, setIsCheckingBrokers] = useState(false)
    const [showBrokerModal, setShowBrokerModal] = useState(false)

    const checkBrokers = async (records: SalesRecord[]) => {
        setIsCheckingBrokers(true)
        try {
            const brokerIds = records.map(r => r.broker_id)
            const result = await checkNewBrokerIds(brokerIds)
            setNewBrokerIds(result.newBrokerIds || [])
        } catch (error) {
            console.error('Error checking broker IDs:', error)
        } finally {
            setIsCheckingBrokers(false)
        }
    }

    const onDrop = useCallback(async (acceptedFiles: File[]) => {
        const file = acceptedFiles[0]
        if (!file) return

        setFile(file)
        setIsLoading(true)
        setPreviewData(null)
        setNewBrokerIds([])

        try {
            const arrayBuffer = await file.arrayBuffer()
            const result = await parseSalesExcel(arrayBuffer)
            setPreviewData(result)
            if (result.success && result.data) {
                // Check for new broker IDs
                await checkBrokers(result.data)
            } else if (!result.success) {
                console.error(result.error)
            }
        } catch (error) {
            console.error(error)
        } finally {
            setIsLoading(false)
        }
    }, [])

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
            'application/vnd.ms-excel': ['.xls']
        },
        maxFiles: 1
    })

    const handleSave = async () => {
        if (!previewData?.data || previewData.data.length === 0) return

        setIsSaving(true)
        try {
            const result = await saveSalesData(previewData.data)
            if (result.success) {
                // Success
                setFile(null)
                setPreviewData(null)
                // methods.reset() if strictly form
                // Toast success
                alert(`Đã lưu thành công ${result.count} bản ghi!`)
            } else {
                alert('Lỗi: ' + result.error)
            }
        } catch (error) {
            console.error(error)
            alert('Có lỗi xảy ra khi lưu dữ liệu.')
        } finally {
            setIsSaving(false)
        }
    }

    const handleCancel = () => {
        setFile(null)
        setPreviewData(null)
    }

    return (
        <div className="space-y-6">
            {!previewData?.success ? (
                <div
                    {...getRootProps()}
                    className={`border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition-colors
                        ${isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50'}`}
                >
                    <input {...getInputProps()} />
                    <div className="flex flex-col items-center gap-2">
                        <Upload className="h-10 w-10 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">
                            {isDragActive ? "Thả file vào đây..." : "Kéo thả file Excel vào đây, hoặc click để chọn file"}
                        </p>
                        <p className="text-xs text-muted-foreground mt-2">
                            Hỗ trợ .xlsx, .xls
                        </p>
                    </div>
                </div>
            ) : (
                <div className="space-y-6">
                    {/* Stats Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <Card>
                            <CardHeader className="py-4">
                                <CardTitle className="text-sm font-medium text-muted-foreground">Ngày Báo Cáo</CardTitle>
                                <div className="text-2xl font-bold">{previewData.meta?.date}</div>
                            </CardHeader>
                        </Card>
                        <Card>
                            <CardHeader className="py-4">
                                <CardTitle className="text-sm font-medium text-muted-foreground">Số lượng bản ghi</CardTitle>
                                <div className="text-2xl font-bold">{previewData.meta?.recordCount}</div>
                            </CardHeader>
                        </Card>
                        <Card>
                            <CardHeader className="py-4">
                                <CardTitle className="text-sm font-medium text-muted-foreground">Tổng Giá Trị Giao Dịch</CardTitle>
                                <div className="text-2xl font-bold text-blue-600">
                                    {new Intl.NumberFormat('vi-VN').format(previewData.meta?.totalTradingValue || 0)}
                                </div>
                            </CardHeader>
                        </Card>
                        <Card>
                            <CardHeader className="py-4">
                                <CardTitle className="text-sm font-medium text-muted-foreground">Tổng Phí</CardTitle>
                                <div className="text-2xl font-bold text-green-600">
                                    {new Intl.NumberFormat('vi-VN').format(previewData.meta?.totalFee || 0)}
                                </div>
                            </CardHeader>
                        </Card>
                    </div>

                    {/* New Broker IDs Warning */}
                    {newBrokerIds.length > 0 && (
                        <div className="bg-amber-50 border border-amber-300 text-amber-800 px-4 py-4 rounded-lg" role="alert">
                            <div className="flex items-start gap-3">
                                <AlertTriangle className="h-5 w-5 mt-0.5 flex-shrink-0" />
                                <div className="flex-1">
                                    <p className="font-semibold">Phát hiện {newBrokerIds.length} Mã MG mới chưa có trong hệ thống:</p>
                                    <div className="flex flex-wrap gap-2 mt-2">
                                        {newBrokerIds.map(id => (
                                            <span key={id} className="inline-flex items-center px-2.5 py-1 rounded-md text-sm font-medium bg-amber-100 text-amber-900 border border-amber-300">
                                                {id}
                                            </span>
                                        ))}
                                    </div>
                                    <p className="mt-3 text-sm">
                                        Vui lòng bổ sung thông tin các mã MG này trước khi nhập dữ liệu doanh số.
                                    </p>
                                    <Button
                                        size="sm"
                                        className="mt-3"
                                        onClick={() => setShowBrokerModal(true)}
                                    >
                                        Cập nhật
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}

                    {isCheckingBrokers && newBrokerIds.length === 0 && (
                        <div className="flex items-center gap-2 text-muted-foreground text-sm">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Đang kiểm tra mã MG...
                        </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex justify-end gap-3">
                        <Button variant="outline" onClick={handleCancel} disabled={isSaving}>
                            <X className="mr-2 h-4 w-4" /> Hủy bỏ
                        </Button>
                        <Button onClick={handleSave} disabled={isSaving || newBrokerIds.length > 0}>
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                            Xác nhận nhập dữ liệu
                        </Button>
                    </div>

                    {/* Preview Table */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Xem trước dữ liệu ({previewData.data?.length} bản ghi)</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="max-h-[500px] overflow-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Mã MG</TableHead>
                                            <TableHead>Môi Giới</TableHead>
                                            <TableHead>Team</TableHead>
                                            <TableHead className="text-right">Giá Trị Giao Dịch</TableHead>
                                            <TableHead className="text-right">Phí Giao Dịch</TableHead>
                                            <TableHead className="text-right">Phí Margin</TableHead>
                                            <TableHead className="text-right">NAV</TableHead>
                                            <TableHead className="text-right">Dư Nợ</TableHead>
                                            <TableHead className="text-right">Tổng TS</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {previewData.data?.slice(0, 50).map((record, index) => (
                                            <TableRow key={index}>
                                                <TableCell>{record.broker_id}</TableCell>
                                                <TableCell>{record.broker_name}</TableCell>
                                                <TableCell>{record.team_code}</TableCell>
                                                <TableCell className="text-right">{new Intl.NumberFormat('vi-VN').format(record.trading_value)}</TableCell>
                                                <TableCell className="text-right">{new Intl.NumberFormat('vi-VN').format(record.transaction_fee)}</TableCell>
                                                <TableCell className="text-right">{new Intl.NumberFormat('vi-VN').format(record.margin_fee)}</TableCell>
                                                <TableCell className="text-right">{new Intl.NumberFormat('vi-VN').format(record.nav)}</TableCell>
                                                <TableCell className="text-right">{new Intl.NumberFormat('vi-VN').format(record.debt)}</TableCell>
                                                <TableCell className="text-right">{new Intl.NumberFormat('vi-VN').format(record.total_assets)}</TableCell>
                                            </TableRow>
                                        ))}
                                        {previewData.data && previewData.data.length > 50 && (
                                            <TableRow>
                                                <TableCell colSpan={7} className="text-center text-muted-foreground py-4">
                                                    ... và {previewData.data.length - 50} bản ghi khác
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}

            {previewData && !previewData.success && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded relative" role="alert">
                    <strong className="font-bold">Lỗi!</strong>
                    <span className="block sm:inline"> {previewData.error}</span>
                    <span className="absolute top-0 bottom-0 right-0 px-4 py-3" onClick={handleCancel}>
                        <X className="h-6 w-6 text-red-500 cursor-pointer" />
                    </span>
                </div>
            )}

            {isLoading && (
                <div className="flex justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <span className="ml-2 mt-1 text-muted-foreground">Đang xử lý file...</span>
                </div>
            )}

            {/* New Broker Modal */}
            <NewBrokerModal
                open={showBrokerModal}
                onOpenChange={setShowBrokerModal}
                newBrokerIds={newBrokerIds}
                salesRecords={previewData?.data || []}
                onSaved={() => previewData?.data && checkBrokers(previewData.data)}
            />
        </div>
    )
}