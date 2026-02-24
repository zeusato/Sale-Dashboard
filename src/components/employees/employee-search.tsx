
'use client'

import * as React from 'react'
import { Check, ChevronsUpDown, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command'
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover'
import { useRouter, useSearchParams } from 'next/navigation'
import { getEmployeeSuggestions, EmployeeSuggestion } from '@/app/(dashboard)/employees/actions'
import { useDebounce } from '../../hooks/use-debounce'

export function EmployeeSearch() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const [open, setOpen] = React.useState(false)
    const [value, setValue] = React.useState(searchParams.get('search') || '')
    const [inputValue, setInputValue] = React.useState(searchParams.get('search') || '')
    const [suggestions, setSuggestions] = React.useState<EmployeeSuggestion[]>([])

    // Debounce input for fetching suggestions
    const debouncedQuery = useDebounce(inputValue, 300)

    React.useEffect(() => {
        async function fetchSuggestions() {
            if (debouncedQuery.length >= 2) {
                const branchMap = searchParams.get('branch')
                const teamMap = searchParams.get('team')
                // Pass current filters to suggestion search
                const results = await getEmployeeSuggestions(debouncedQuery, branchMap || undefined, teamMap || undefined)
                setSuggestions(results)
                if (results.length > 0) {
                    setOpen(true)
                }
            } else {
                setSuggestions([])
                setOpen(false)
            }
        }
        fetchSuggestions()
    }, [debouncedQuery]) // Removed searchParams to prevent potential loops

    const handleSelect = (currentValue: string) => {
        setValue(currentValue)
        setInputValue(currentValue)
        setOpen(false)

        // Update URL
        const params = new URLSearchParams(searchParams.toString())
        params.set('search', currentValue)
        router.push(`?${params.toString()}`, { scroll: false })
    }

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            setOpen(false)
            const params = new URLSearchParams(searchParams.toString())
            params.set('search', inputValue)
            router.push(`?${params.toString()}`, { scroll: false })
        }
    }

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <div className="relative flex-1 cursor-text" onClick={() => setOpen(true)}>
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <input
                        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 pl-9"
                        placeholder="Tìm kiếm nhân viên (Tên, Mã, Team...)"
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                    />
                </div>
            </PopoverTrigger>
            <PopoverContent className="p-0 w-[400px]" align="start">
                <Command>
                    {/* CommandInput hidden because we use the external input trigger, or we can use it inside */}
                    <CommandList>
                        {suggestions.length === 0 && inputValue.length >= 2 ? (
                            <CommandEmpty data-value="empty">Không tìm thấy kết quả.</CommandEmpty>
                        ) : null}

                        {suggestions.length > 0 && (
                            <CommandGroup heading="Gợi ý">
                                {suggestions.map((item) => (
                                    <CommandItem
                                        key={item.broker_id}
                                        value={item.full_name} // Value used for filtering/selection
                                        onSelect={() => handleSelect(item.full_name)}
                                    >
                                        <div className="flex flex-col">
                                            <span className="font-medium">{item.full_name}</span>
                                            <span className="text-xs text-muted-foreground">
                                                {item.broker_id} - {item.team_name || item.team_code} - {item.branch_name ? `${item.branch_name}` : `CN ${item.branch_code}`}
                                            </span>
                                        </div>
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        )}
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    )
}
