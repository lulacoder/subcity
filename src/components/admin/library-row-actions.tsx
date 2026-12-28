import { MoreVerticalIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import type { IconSvgElement } from '@hugeicons/react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export type RowAction = {
  label: string
  icon: IconSvgElement
  onSelect: () => void
  disabled?: boolean
  destructive?: boolean
  // Shows the label beside the icon when there is room for buttons
  showLabel?: boolean
}

// Shows the actions of one row as buttons, or as a single menu on small screens
export function RowActions({
  itemName,
  actions,
}: {
  itemName: string
  actions: RowAction[]
}) {
  return (
    <div className="files-actions">
      <div className="files-actions-buttons">
        {actions.map((action) => (
          <Button
            key={action.label}
            variant={action.showLabel ? 'outline' : 'ghost'}
            size={action.showLabel ? 'sm' : 'icon-sm'}
            className={action.destructive ? 'files-delete-button' : undefined}
            disabled={action.disabled}
            onClick={action.onSelect}
            aria-label={`${action.label}: ${itemName}`}
            title={action.showLabel ? undefined : action.label}
          >
            <HugeiconsIcon
              icon={action.icon}
              size={action.showLabel ? 15 : 17}
            />
            {action.showLabel && action.label}
          </Button>
        ))}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-lg" />}
          className="files-actions-menu"
          aria-label={`Actions for ${itemName}`}
        >
          <HugeiconsIcon
            icon={MoreVerticalIcon}
            className="size-5"
            strokeWidth={2}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {actions.map((action) => (
            <DropdownMenuItem
              key={action.label}
              variant={action.destructive ? 'destructive' : 'default'}
              disabled={action.disabled}
              onClick={action.onSelect}
            >
              <HugeiconsIcon icon={action.icon} size={18} />
              {action.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
