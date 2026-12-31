import { createReadStream } from 'node:fs'
import { mkdir, open, rename, stat, statfs, unlink } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { logError } from '@/lib/logger'
import { extensionOf } from './rules'

/**
 * Ficheiros que se vendem. Ficam no servidor em FILES_DIR, fora da pasta
 * pública, com o identificador no lugar do nome: só saem por
 * /api/membros/ficheiros, que confirma primeiro quem está a pedir.
 */
const DIR = process.env.FILES_DIR ?? ''
/** Espaço que nunca se ocupa, para a loja e a base de dados não pararem. */
const RESERVE = 10 * 1024 ** 3

export const filesReady = () => DIR !== ''

function pathOf(id: string): string {
  if (!DIR || !/^[a-z0-9]+$/i.test(id)) throw new Error('Ficheiro inválido')
  return path.join(/* turbopackIgnore: true */ DIR, id)
}

export async function hasRoomFor(bytes: number): Promise<boolean> {
  await mkdir(/* turbopackIgnore: true */ DIR, { recursive: true, mode: 0o750 })
  const disk = await statfs(/* turbopackIgnore: true */ DIR)
  return disk.bavail * disk.bsize - bytes > RESERVE
}

const starts = (data: Buffer, ...bytes: number[]) => bytes.every((b, i) => data[i] === b)
const ZIP = (d: Buffer) => starts(d, 0x50, 0x4b)
const OLD_OFFICE = (d: Buffer) => starts(d, 0xd0, 0xcf, 0x11, 0xe0)
const JPG = (d: Buffer) => starts(d, 0xff, 0xd8, 0xff)
const TEXT = (d: Buffer) => !d.includes(0)
const LOOKS: Record<string, (d: Buffer) => boolean> = {
  pdf: (d) => d.includes('%PDF'), zip: ZIP, docx: ZIP, xlsx: ZIP, pptx: ZIP, epub: ZIP, doc: OLD_OFFICE, xls: OLD_OFFICE, ppt: OLD_OFFICE,
  mp3: (d) => d.subarray(0, 3).toString('latin1') === 'ID3' || (d[0] === 0xff && (d[1] & 0xe0) === 0xe0),
  png: (d) => starts(d, 0x89, 0x50, 0x4e, 0x47), jpg: JPG, jpeg: JPG, txt: TEXT, csv: TEXT,
}

/** O conteúdo é mesmo do tipo que o nome diz? */
export const looksLike = (name: string, firstPiece: Buffer) => LOOKS[extensionOf(name)]?.(firstPiece.subarray(0, 1024)) ?? false

const sizeOf = (file: string) => stat(/* turbopackIgnore: true */ file).then((s) => s.size, () => 0)
const writing = new Set<string>()

/**
 * Junta um pedaço ao ficheiro. Devolve quanto já está guardado: se não bater
 * certo com o que o navegador esperava, ele continua a partir daí.
 */
export async function addPiece(id: string, offset: number, piece: Buffer, total: number): Promise<{ stored: number; done: boolean }> {
  const target = pathOf(id)
  const partial = `${target}.parte`
  const stored = await sizeOf(partial)
  if (writing.has(id) || offset !== stored || stored + piece.length > total) return { stored, done: false }
  writing.add(id)
  try {
    const handle = await open(/* turbopackIgnore: true */ partial, 'a', 0o640)
    try { await handle.writeFile(piece) } finally { await handle.close() }
    const now = stored + piece.length
    if (now === total) await rename(partial, target)
    return { stored: now, done: now === total }
  } finally {
    writing.delete(id)
  }
}

export function readFileStream(id: string): ReadableStream {
  return Readable.toWeb(createReadStream(/* turbopackIgnore: true */ pathOf(id))) as ReadableStream
}

export const storedSize = (id: string) => sizeOf(pathOf(id))

export async function deleteStoredFiles(ids: string[]): Promise<void> {
  if (!filesReady()) return
  for (const id of ids) {
    for (const file of [pathOf(id), `${pathOf(id)}.parte`]) {
      await unlink(/* turbopackIgnore: true */ file).catch((err: NodeJS.ErrnoException) => { if (err.code !== 'ENOENT') logError(err, 'courses:file-delete') })
    }
  }
}
