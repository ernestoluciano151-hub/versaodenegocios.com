import Image from 'next/image'

/** Logótipo: ícone em vidro e nome. As cores do nome trocam no modo escuro. */
export function Logo({ onDark = false, nameClassName = '' }: { onDark?: boolean; nameClassName?: string }) {
  const vn = onDark ? 'text-orange-500' : 'text-vn-text dark:text-orange-500'
  const commerce = onDark ? 'text-white' : 'text-orange-500 dark:text-white'
  return (
    <span className="inline-flex items-center gap-2">
      <Image src="/logo-vidro.png" alt="" width={36} height={36} className="w-9 h-9 flex-shrink-0" priority={!onDark} />
      <span className={`text-lg font-extrabold tracking-tight whitespace-nowrap ${nameClassName}`}>
        <span className={vn}>VN</span> <span className={commerce}>Commerce</span>
      </span>
    </span>
  )
}
