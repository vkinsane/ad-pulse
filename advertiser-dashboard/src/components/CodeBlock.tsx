import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function useCopy() {
  const [copied, setCopied] = useState(false)
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard can be blocked (insecure context, permissions); the text is still selectable.
    }
  }
  return { copied, copy }
}

function CopyButton({
  text,
  label,
  copied,
  onCopy,
}: {
  text: string
  label: string
  copied: boolean
  onCopy: (text: string) => void
}) {
  const copy = onCopy
  return (
    <Button
      type="button"
      variant="outline"
      size="xs"
      onClick={(event) => {
        event.stopPropagation()
        copy(text)
      }}
      aria-label={copied ? 'Copied' : label}
    >
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {copied ? 'Copied' : 'Copy'}
    </Button>
  )
}

/** Monospace snippet with a copy button. */
export function CodeBlock({ code, label = 'Copy snippet', className }: { code: string; label?: string; className?: string }) {
  const { copied, copy } = useCopy()
  return (
    // The whole snippet copies on click; selecting text with the mouse still works.
    <div
      className={cn('relative cursor-copy rounded-lg border bg-background transition-colors hover:border-foreground/30', className)}
      onClick={() => {
        if (!window.getSelection()?.toString()) copy(code)
      }}
    >
      <div className="absolute top-2 right-2">
        <CopyButton text={code} label={label} copied={copied} onCopy={copy} />
      </div>
      <pre className="overflow-x-auto p-4 pr-24 font-mono text-[13px] leading-relaxed text-foreground">
        <code>{code}</code>
      </pre>
    </div>
  )
}

/** A key shown inline: label, mono value, copy. */
export function KeyField({ label, value }: { label: string; value: string }) {
  const { copied, copy } = useCopy()
  return (
    <div
      className="flex cursor-copy flex-wrap items-center gap-3 rounded-lg border bg-background px-3 py-2 transition-colors hover:border-foreground/30"
      onClick={() => {
        if (!window.getSelection()?.toString()) copy(value)
      }}
    >
      <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{label}</span>
      <code className="min-w-0 flex-1 truncate font-mono text-sm">{value}</code>
      <CopyButton text={value} label={`Copy ${label.toLowerCase()}`} copied={copied} onCopy={copy} />
    </div>
  )
}
