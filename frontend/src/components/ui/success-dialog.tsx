import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { CheckCircle2 } from 'lucide-react'

export type SuccessDialogDetail = {
  label: string
  value: string
  mono?: boolean
}

interface SuccessDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  message?: string
  details?: SuccessDialogDetail[]
  ganacheHint?: boolean
  ganacheText?: string
}

export function SuccessDialog({
  open,
  onOpenChange,
  title,
  message,
  details = [],
  ganacheHint = true,
  ganacheText
}: SuccessDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} contentClassName="max-w-2xl">
      <DialogContent>
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-6 w-6 text-green-600 mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="text-lg font-semibold text-gray-900">{title}</div>
            {message ? <div className="text-sm text-gray-600 mt-1">{message}</div> : null}
          </div>
        </div>

        {details.length > 0 ? (
          <div className="mt-4 w-full space-y-2">
            {details.map((d) => (
              <div key={d.label} className="grid grid-cols-[120px,1fr] gap-3 items-start">
                <div className="text-sm font-medium text-gray-700">{d.label}</div>
                <div
                  className={
                    'text-sm text-gray-900 ' +
                    (d.mono
                      ? 'font-mono bg-gray-50 px-2 py-1 rounded overflow-x-auto whitespace-nowrap'
                      : 'break-words')
                  }
                >
                  {d.value}
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {ganacheHint ? (
          <div className="mt-4 text-xs text-gray-500">
            {ganacheText ?? 'For more details view in Ganache.'}
          </div>
        ) : null}

        <div className="mt-5 flex justify-center">
          <Button type="button" onClick={() => onOpenChange(false)} className="min-w-24">
            OK
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
