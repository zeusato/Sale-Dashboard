import { getSalesKpiPerformance } from './actions'
import SalesView from './SalesView'

export default async function SalesPage() {
    const now = new Date()
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth() + 1

    // Initial data for current month
    const initialData = await getSalesKpiPerformance('month', currentYear, currentMonth)

    return (
        <div className="container mx-auto py-6">
            <SalesView
                initialData={initialData}
                serverYear={currentYear}
                serverMonth={currentMonth}
            />
        </div>
    )
}
