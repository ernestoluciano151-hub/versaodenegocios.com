import Image from 'next/image'
import Link from 'next/link'
import { BookOpen, FileText } from 'lucide-react'
import type { DigitalCardData } from '@/lib/courses/catalog'
import { count, durationLabel, productHref } from '@/lib/courses/rules'
import { formatCurrency } from '@/lib/utils'

/** Capa larga. Sem imagem fica o símbolo do tipo de produto. */
export function Cover({ image, course, sizes, className = '', first }: { image: string | null; course: boolean; sizes: string; className?: string; first?: boolean }) {
  const Icon = course ? BookOpen : FileText
  return (
    <span className={`relative flex items-center justify-center aspect-video overflow-hidden bg-orange-500/15 ${className}`}>
      {image ? <Image src={image} alt="" fill sizes={sizes} preload={first} className="object-cover" /> : <Icon className="w-10 h-10 text-vn-accent" aria-hidden />}
    </span>
  )
}

export function CourseCard({ item }: { item: DigitalCardData }) {
  const course = item.kind === 'course'
  return (
    <article className="vn-card relative flex flex-col overflow-hidden transition-shadow hover:shadow-lg">
      <Cover image={item.image} course={course} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <p className="flex flex-wrap gap-1.5 text-xs font-semibold">
          <span className="rounded-full bg-orange-500/15 text-vn-accent px-2.5 py-0.5">{item.topic}</span>
          {item.level && <span className="rounded-full bg-vn-hover text-vn-text px-2.5 py-0.5">{item.level}</span>}
        </p>
        <h3 className="mt-3 text-lg font-bold leading-snug text-vn-text break-words">
          <Link href={productHref(item.kind, item.slug)} className="after:absolute after:inset-0 after:rounded-3xl">{item.name}</Link>
        </h3>
        <p className="mt-1 text-sm text-vn-muted">{item.author}</p>
        <p className="mt-1 text-sm text-vn-muted">
          {course ? [count(item.lessons, 'aula', 'aulas'), durationLabel(item.seconds)].filter(Boolean).join(', ') : `${count(item.files, 'ficheiro', 'ficheiros')} para descarregar`}
        </p>
        <p className="mt-auto pt-4 flex flex-wrap items-baseline gap-x-2">
          <strong className="text-lg text-vn-text">{formatCurrency(item.salePrice ?? item.price)}</strong>
          {item.salePrice !== null && <span className="text-sm text-vn-muted line-through">{formatCurrency(item.price)}</span>}
        </p>
      </div>
    </article>
  )
}

export function CourseGrid({ items }: { items: DigitalCardData[] }) {
  return <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">{items.map((item) => <li key={item.id} className="flex [&>article]:w-full"><CourseCard item={item} /></li>)}</ul>
}
