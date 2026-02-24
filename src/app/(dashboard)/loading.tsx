import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent, CardHeader } from "@/components/ui/card"

export default function DashboardLoading() {
    return (
        <div className="space-y-6">
            {/* Top Stats Cards Skeleton */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                {Array.from({ length: 5 }).map((_, i) => (
                    <Card key={i}>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <Skeleton className="h-4 w-24" />
                            <Skeleton className="h-4 w-4 rounded-full" />
                        </CardHeader>
                        <CardContent>
                            <Skeleton className="h-8 w-32 mb-1" />
                            <Skeleton className="h-3 w-24" />
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Charts Skeleton Row 1 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {Array.from({ length: 2 }).map((_, i) => (
                    <div key={i} className="border rounded-xl p-4 bg-white/50 backdrop-blur-sm shadow-sm opacity-50">
                        <Skeleton className="h-6 w-48 mb-6" />
                        <Skeleton className="h-[300px] w-full" />
                    </div>
                ))}
            </div>

            {/* Charts Skeleton Row 2 */}
            <div className="grid grid-cols-1">
                <div className="border rounded-xl p-4 bg-white/50 backdrop-blur-sm shadow-sm opacity-50">
                    <Skeleton className="h-6 w-48 mb-6" />
                    <Skeleton className="h-[400px] w-full" />
                </div>
            </div>
        </div>
    )
}
