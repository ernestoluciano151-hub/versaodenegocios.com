'use client'

import { useState, useMemo } from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ChevronDown, ChevronRight, Shield } from 'lucide-react'

interface Props {
  auditLogs: any[]
}

const ACTION_COLORS: Record<string, string> = {
  CREATE: 'bg-green-500/15 text-green-700 dark:text-green-300',
  UPDATE: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  DELETE: 'bg-red-500/15 text-red-700 dark:text-red-300',
  LOGIN: 'bg-vn-hover text-vn-text',
  LOGOUT: 'bg-vn-hover text-vn-text',
}

function formatDate(d: any) {
  if (!d) return '-'
  return new Date(d).toLocaleString('pt-AO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function SecurityTab({ auditLogs }: Props) {
  const [filter, setFilter] = useState('all')
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [page, setPage] = useState(0)

  const PAGE_SIZE = 20

  const uniqueActions = useMemo(() => {
    const set = new Set(auditLogs.map((l) => l.action))
    return ['all', ...Array.from(set)]
  }, [auditLogs])

  const filtered = useMemo(() => {
    if (filter === 'all') return auditLogs
    return auditLogs.filter((l) => l.action === filter)
  }, [auditLogs, filter])

  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE)

  function toggle(id: string) {
    setExpanded((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="space-y-4">
      <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
        <div className="px-5 py-4 border-b border-vn-border flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-vn-accent" />
            <h2 className="font-semibold text-vn-text">Registos de Auditoria</h2>
            <span className="text-xs text-vn-muted">({filtered.length} registos)</span>
          </div>
          <Select value={filter} onValueChange={(v) => { setFilter(v); setPage(0) }}>
            <SelectTrigger className="w-44 h-8 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              {uniqueActions.map((a) => (
                <SelectItem key={a} value={a}>{a === 'all' ? 'Todas as acções' : a}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-vn-hover">
                <TableHead className="w-8" />
                <TableHead className="text-xs uppercase text-vn-muted">Utilizador</TableHead>
                <TableHead className="text-xs uppercase text-vn-muted">Acção</TableHead>
                <TableHead className="text-xs uppercase text-vn-muted">Entidade</TableHead>
                <TableHead className="text-xs uppercase text-vn-muted">ID</TableHead>
                <TableHead className="text-xs uppercase text-vn-muted">IP</TableHead>
                <TableHead className="text-xs uppercase text-vn-muted">Data/Hora</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paged.map((log) => {
                const isExpanded = expanded.has(log.id)
                const hasData = log.oldData || log.newData
                return (
                  <>
                    <TableRow key={log.id} className="hover:bg-vn-hover">
                      <TableCell className="py-2">
                        {hasData && (
                          <button onClick={() => toggle(log.id)} className="text-vn-muted hover:text-vn-muted">
                            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </button>
                        )}
                      </TableCell>
                      <TableCell className="py-2">
                        <p className="text-sm font-medium text-vn-text">{log.user?.name ?? 'Sistema'}</p>
                        <p className="text-xs text-vn-muted">{log.user?.email}</p>
                      </TableCell>
                      <TableCell className="py-2">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${ACTION_COLORS[log.action] ?? 'bg-vn-hover text-vn-text'}`}>
                          {log.action}
                        </span>
                      </TableCell>
                      <TableCell className="py-2 text-sm text-vn-text">{log.entity}</TableCell>
                      <TableCell className="py-2 text-xs font-mono text-vn-muted">{log.entityId?.slice(0, 8)}...</TableCell>
                      <TableCell className="py-2 text-xs text-vn-muted">{log.ip ?? '-'}</TableCell>
                      <TableCell className="py-2 text-xs text-vn-muted">{formatDate(log.createdAt)}</TableCell>
                    </TableRow>
                    {isExpanded && hasData && (
                      <TableRow key={`${log.id}-expanded`}>
                        <TableCell colSpan={7} className="bg-vn-hover py-3 px-5">
                          <div className="grid grid-cols-2 gap-4 text-xs">
                            {log.oldData && (
                              <div>
                                <p className="font-semibold text-vn-muted mb-1">Antes</p>
                                <pre className="bg-vn-solid border border-vn-border rounded-lg p-3 overflow-auto text-vn-text text-xs max-h-40">{JSON.stringify(log.oldData, null, 2)}</pre>
                              </div>
                            )}
                            {log.newData && (
                              <div>
                                <p className="font-semibold text-vn-muted mb-1">Depois</p>
                                <pre className="bg-vn-solid border border-vn-border rounded-lg p-3 overflow-auto text-vn-text text-xs max-h-40">{JSON.stringify(log.newData, null, 2)}</pre>
                              </div>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </>
                )
              })}
              {paged.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-vn-muted py-10">
                    Nenhum registo encontrado.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-vn-border flex items-center justify-between">
            <p className="text-xs text-vn-muted">Página {page + 1} de {totalPages}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
              <Button size="sm" variant="outline" disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)}>Próxima</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
