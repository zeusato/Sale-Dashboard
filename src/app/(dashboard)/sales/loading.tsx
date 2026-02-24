import { Skeleton } from "@/components/ui/skeleton"

export default function SalesLoading() {
    return (
        <div className="container mx-auto py-6 space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <Skeleton className="h-8 w-64 mb-2" />
                    <Skeleton className="h-4 w-48" />
                </div>
                <Skeleton className="h-14 w-[350px] rounded-xl" />
            </div>

            <div className="space-y-6">
                {/* Chart Skeleton */}
                <div className="border rounded-xl p-4 bg-white/50 backdrop-blur-sm shadow-sm opacity-50">
                    <div className="flex justify-between items-center mb-6">
                        <Skeleton className="h-6 w-48" />
                        <Skeleton className="h-9 w-32" />
                    </div>
                    <Skeleton className="h-[300px] w-full" />
                </div>

                {/* Table Skeleton */}
                <div className="border rounded-xl p-4 bg-white/50 backdrop-blur-sm shadow-sm opacity-50">
                    <div className="flex justify-between items-center mb-4">
                        <Skeleton className="h-6 w-48" />
                        <Skeleton className="h-10 w-64" />
                    </div>
                    <div className="space-y-4">
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-16 w-full" />
                        <Skeleton className="h-16 w-full" />
                        <Skeleton className="h-16 w-full" />
                    </div>
                </div>
            </div>
        </div>
    )
}
