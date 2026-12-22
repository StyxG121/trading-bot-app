import type { InputHTMLAttributes } from 'react'
import { cn } from '../../lib/utils.ts'

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'flex h-11 w-full rounded-xl border border-[#3de7ff]/20 bg-black/40 px-3 text-base text-[#e8f4ff] outline-none placeholder:text-[#6d8298] focus-visible:border-[#3de7ff]',
        className,
      )}
      {...props}
    />
  )
}
