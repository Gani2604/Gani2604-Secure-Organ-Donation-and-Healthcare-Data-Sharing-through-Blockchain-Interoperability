import * as React from "react"
import { cn } from "@/lib/utils"

export interface SelectProps {
  value?: string
  onValueChange?: (value: string) => void
  children: React.ReactNode
  className?: string
  defaultValue?: string
}

export function Select({ value, onValueChange, children, className, defaultValue }: SelectProps) {
  const [isOpen, setIsOpen] = React.useState(false)
  const [selectedValue, setSelectedValue] = React.useState(value || defaultValue || '')
  const selectRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (value !== undefined) {
      setSelectedValue(value)
    }
  }, [value])

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (selectRef.current && !selectRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleValueChange = (newValue: string) => {
    setSelectedValue(newValue)
    onValueChange?.(newValue)
    setIsOpen(false)
  }

  // Extract trigger, content, and items from children
  let triggerContent: React.ReactNode = null
  let content: React.ReactNode = null
  let items: { value: string; label: React.ReactNode }[] = []

  React.Children.forEach(children, child => {
    if (React.isValidElement(child)) {
      if (child.type === SelectTrigger) {
        // Extract SelectValue placeholder from trigger's children
        React.Children.forEach(child.props.children, triggerChild => {
          if (React.isValidElement(triggerChild) && triggerChild.type === SelectValue) {
            triggerContent = (triggerChild.props as any).placeholder
          }
        })
      } else if (child.type === SelectContent) {
        content = child
        // Extract items to find selected label
        React.Children.forEach(child.props.children, contentChild => {
          if (React.isValidElement(contentChild) && contentChild.type === SelectItem) {
            items.push({
              value: (contentChild.props as any).value,
              label: (contentChild.props as any).children
            })
          }
        })
      }
    }
  })

  // Find the selected item label
  const selectedItem = items.find(item => item.value === selectedValue)
  const displayValue = selectedItem?.label || triggerContent

  return (
    <div ref={selectRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex h-10 w-full items-center justify-between rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="text-gray-700">{displayValue}</span>
        <span className="ml-2 text-gray-400">▼</span>
      </button>
      {isOpen && content && (
        <div className="absolute z-50 mt-1 w-full rounded-md border border-gray-300 bg-white shadow-lg max-h-60 overflow-auto">
          {React.cloneElement(content as React.ReactElement<any>, { 
            onValueChange: handleValueChange,
            selectedValue 
          })}
        </div>
      )}
    </div>
  )
}

interface SelectTriggerProps {
  children: React.ReactNode
  className?: string
}

export function SelectTrigger({ children, className }: SelectTriggerProps) {
  return (
    <button
      type="button"
      className={cn(
        "flex h-10 w-full items-center justify-between rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
    >
      {children}
      <span className="ml-2 text-gray-400">▼</span>
    </button>
  )
}

interface SelectValueProps {
  placeholder?: string
  children?: React.ReactNode
}

export function SelectValue({ placeholder }: SelectValueProps) {
  // This component is just a placeholder for the value display
  // The actual value display is handled by the parent Select component
  return <span className="text-gray-700">{placeholder || 'Select...'}</span>
}

interface SelectContentProps {
  children: React.ReactNode
  onValueChange?: (value: string) => void
  selectedValue?: string
}

export function SelectContent({ children, onValueChange, selectedValue }: SelectContentProps) {
  return (
    <div className="max-h-60 overflow-auto p-1">
      {React.Children.map(children, child => {
        if (React.isValidElement(child)) {
          return React.cloneElement(child as React.ReactElement<any>, { 
            onValueChange,
            isSelected: child.props.value === selectedValue 
          })
        }
        return child
      })}
    </div>
  )
}

interface SelectItemProps {
  value: string
  children: React.ReactNode
  onValueChange?: (value: string) => void
  isSelected?: boolean
}

export function SelectItem({ value, children, onValueChange, isSelected }: SelectItemProps) {
  return (
    <div
      onClick={() => onValueChange?.(value)}
      className={cn(
        "relative flex w-full cursor-pointer select-none items-center rounded-sm py-2 px-3 text-sm outline-none hover:bg-blue-50 focus:bg-blue-50",
        isSelected && "bg-blue-100 font-medium"
      )}
    >
      {children}
      {isSelected && (
        <span className="ml-auto text-blue-600">✓</span>
      )}
    </div>
  )
}
