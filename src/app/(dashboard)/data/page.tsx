'use client'

import { useState } from 'react'
import { SalesImport } from '@/components/data/sales-import'
import { KPIImport } from '@/components/data/kpi-import'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export default function DataPage() {
    const [activeTab, setActiveTab] = useState<'sales' | 'kpi'>('sales')

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold">Quản Lý Dữ Liệu</h1>
            </div>

            <Card>
                <CardHeader className="pb-3 border-b mb-6">
                    <div className="flex gap-4">
                        <Button
                            variant={activeTab === 'sales' ? 'default' : 'ghost'}
                            onClick={() => setActiveTab('sales')}
                            className="rounded-none border-b-2 border-transparent data-[active=true]:border-primary data-[active=true]:bg-transparent"
                            style={{
                                borderBottomColor: activeTab === 'sales' ? 'var(--primary)' : 'transparent',
                                backgroundColor: 'transparent',
                                color: activeTab === 'sales' ? 'var(--primary)' : 'inherit'
                            }}
                        >
                            Import Doanh Số
                        </Button>
                        <Button
                            variant={activeTab === 'kpi' ? 'default' : 'ghost'}
                            onClick={() => setActiveTab('kpi')}
                            style={{
                                borderBottomColor: activeTab === 'kpi' ? 'var(--primary)' : 'transparent',
                                backgroundColor: 'transparent',
                                color: activeTab === 'kpi' ? 'var(--primary)' : 'inherit'
                            }}
                            className="rounded-none border-b-2 border-transparent hover:bg-transparent"
                        >
                            Import KPI
                        </Button>
                    </div>
                </CardHeader>
                <CardContent>
                    {activeTab === 'sales' ? <SalesImport /> : <KPIImport />}
                </CardContent>
            </Card>
        </div>
    )
}
