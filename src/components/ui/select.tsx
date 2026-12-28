import { ArrowDown01Icon, Tick02Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Select as SelectPrimitive } from '@base-ui/react/select'
import { cn } from 'cn'

type SelectOption<T extends string> = { value: T; label: string }

// Shows a styled dropdown for picking one value from a short list
function Select<T extends string>({
  value,
  options,
  onChange,
  className,
  'aria-label': ariaLabel,
}: {
  value: T
  options: SelectOption<T>[]
  onChange: (value: T) => void
  className?: string
  'aria-label': string
}) {
  return (
    <SelectPrimitive.Root
      items={options}
      value={value}
      // The value is only null when a select can be cleared, which this cannot
      onValueChange={(next) => {
        if (next !== null) onChange(next)
      }}
    >
      <SelectPrimitive.Trigger
        data-slot="select-trigger"
        aria-label={ariaLabel}
        className={cn(
          'group/select flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-input/80 bg-background/60 pr-3 pl-3.5 text-left text-sm font-medium text-foreground shadow-2xs transition-colors outline-none select-none hover:border-input hover:bg-muted/70 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 data-popup-open:border-ring data-popup-open:bg-background',
          className,
        )}
      >
        <SelectPrimitive.Value className="truncate" />
        <SelectPrimitive.Icon className="shrink-0 text-muted-foreground transition-transform duration-150 group-data-popup-open/select:rotate-180 motion-reduce:transition-none">
          <HugeiconsIcon icon={ArrowDown01Icon} size={16} strokeWidth={2} />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner
          className="z-50 outline-none"
          sideOffset={6}
          align="end"
          alignItemWithTrigger={false}
        >
          <SelectPrimitive.Popup
            data-slot="select-content"
            className="max-h-(--available-height) min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto rounded-xl border border-border/80 bg-popover p-1.5 text-popover-foreground shadow-xl transition-[scale,opacity] duration-100 outline-none data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0 motion-reduce:transition-none"
          >
            <SelectPrimitive.List>
              {options.map((option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  data-slot="select-item"
                  className="flex min-h-9 cursor-pointer items-center justify-between gap-6 rounded-lg px-2.5 text-sm outline-none select-none data-highlighted:bg-muted data-selected:font-semibold data-selected:text-primary pointer-coarse:min-h-11"
                >
                  <SelectPrimitive.ItemText>
                    {option.label}
                  </SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator>
                    <HugeiconsIcon
                      icon={Tick02Icon}
                      size={16}
                      strokeWidth={2}
                    />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.List>
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}

export { Select }
export type { SelectOption }
