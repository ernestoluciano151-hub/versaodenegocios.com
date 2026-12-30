'use client'

import { useState, useEffect } from 'react'
import { Plus, Pencil, Trash2, Building2, Check, X } from 'lucide-react'
import { AdminPage } from '@/components/admin/AdminPage'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface BankAccount {
  id: string; bankName: string; accountHolder: string
  iban?: string; nib?: string; accountNumber?: string; swift?: string; notes?: string
  active: boolean; sortOrder: number
}

const PRESET_BANKS = [
  { bankName: 'BCS', label: 'Banco de Crédito do Sul' },
  { bankName: 'BAI', label: 'Banco Angolano de Investimentos' },
  { bankName: 'BCI', label: 'Banco de Comércio e Indústria' },
  { bankName: 'BFA', label: 'Banco de Fomento Angola' },
  { bankName: 'OUTRO', label: 'Outro Banco' },
]

const empty = { bankName: '', accountHolder: '', iban: '', nib: '', accountNumber: '', swift: '', notes: '' }

export default function CoordenadasBancariasPage() {
  const [accounts, setAccounts] = useState<BankAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<BankAccount | null>(null)
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)

  async function load() {
    setLoading(true)
    const res = await fetch('/api/admin/bank-accounts')
    if (res.ok) setAccounts(await res.json())
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  function openNew() { setEditing(null); setForm(empty); setShowForm(true) }
  function openEdit(a: BankAccount) {
    setEditing(a)
    setForm({ bankName: a.bankName, accountHolder: a.accountHolder, iban: a.iban ?? '', nib: a.nib ?? '', accountNumber: a.accountNumber ?? '', swift: a.swift ?? '', notes: a.notes ?? '' })
    setShowForm(true)
  }

  async function save() {
    setSaving(true)
    const url = editing ? `/api/admin/bank-accounts/${editing.id}` : '/api/admin/bank-accounts'
    const method = editing ? 'PATCH' : 'POST'
    await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
    await load()
    setShowForm(false)
    setSaving(false)
  }

  async function toggle(a: BankAccount) {
    await fetch(`/api/admin/bank-accounts/${a.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ active: !a.active }) })
    await load()
  }

  async function remove(id: string) {
    if (!confirm('Eliminar esta conta bancária?')) return
    await fetch(`/api/admin/bank-accounts/${id}`, { method: 'DELETE' })
    await load()
  }

  return (
    <AdminPage title="Contas bancárias">
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <p className="text-vn-muted">Aparecem no pagamento por transferência e no email da encomenda.</p>
        <Button onClick={openNew}><Plus className="w-4 h-4" /> Juntar conta</Button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-vn-muted">A carregar...</div>
      ) : accounts.length === 0 ? (
        <div className="text-center py-12 bg-vn-solid rounded-3xl border border-vn-border">
          <Building2 className="w-12 h-12 text-vn-muted/40 mx-auto mb-3" />
          <p className="text-vn-muted mb-4">Nenhuma conta bancária configurada.</p>
          <Button onClick={openNew}><Plus className="w-4 h-4" /> Adicionar</Button>
        </div>
      ) : (
        <div className="space-y-3">
          {accounts.map((a) => (
            <div key={a.id} className={`bg-vn-solid rounded-3xl border p-4 flex items-start justify-between gap-4 ${a.active ? 'border-vn-border' : 'border-vn-border opacity-60'}`}>
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 bg-blue-500/15 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-5 h-5 text-blue-700 dark:text-blue-300" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-vn-text">{a.bankName}</p>
                    {!a.active && <span className="text-xs bg-red-500/15 text-red-700 dark:text-red-300 px-2 py-0.5 rounded-full">Inactivo</span>}
                  </div>
                  <p className="text-sm text-vn-muted">Titular: {a.accountHolder}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs text-vn-muted font-mono">
                    {a.iban && <span>IBAN: {a.iban}</span>}
                    {a.nib && <span>NIB: {a.nib}</span>}
                    {a.accountNumber && <span>Conta: {a.accountNumber}</span>}
                    {a.swift && <span>SWIFT: {a.swift}</span>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button onClick={() => toggle(a)} title={a.active ? 'Desactivar' : 'Activar'} className="p-1.5 rounded-lg hover:bg-vn-hover transition-colors">
                  {a.active ? <Check className="w-4 h-4 text-green-700 dark:text-green-300" /> : <X className="w-4 h-4 text-vn-muted" />}
                </button>
                <button onClick={() => openEdit(a)} className="p-1.5 rounded-lg hover:bg-vn-hover transition-colors">
                  <Pencil className="w-4 h-4 text-vn-muted" />
                </button>
                <button onClick={() => remove(a.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 transition-colors">
                  <Trash2 className="w-4 h-4 text-red-400" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowForm(false)} />
          <div className="relative bg-vn-solid rounded-t-2xl sm:rounded-2xl w-full sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-vn-solid">
              <h2 className="font-bold text-vn-text">{editing ? 'Editar Banco' : 'Juntar conta'}</h2>
              <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-vn-hover">
                <X className="w-5 h-5 text-vn-muted" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {!editing && (
                <div>
                  <Label>Preset</Label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {PRESET_BANKS.map((b) => (
                      <button key={b.bankName} type="button"
                        onClick={() => setForm(f => ({ ...f, bankName: b.label }))}
                        className={`px-3 py-1.5 rounded-full border text-sm transition-colors ${form.bankName === b.label ? 'border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300' : 'border-vn-border hover:border-vn-muted/50'}`}
                      >{b.bankName}</button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <Label>Nome do Banco *</Label>
                <Input className="mt-1" value={form.bankName} onChange={e => setForm(f => ({ ...f, bankName: e.target.value }))} placeholder="ex: Banco de Crédito do Sul" />
              </div>
              <div>
                <Label>Titular da Conta *</Label>
                <Input className="mt-1" value={form.accountHolder} onChange={e => setForm(f => ({ ...f, accountHolder: e.target.value }))} placeholder="Nome do titular" />
              </div>
              <div>
                <Label>IBAN</Label>
                <Input className="mt-1 font-mono" value={form.iban} onChange={e => setForm(f => ({ ...f, iban: e.target.value }))} placeholder="AO06 0000 0000 0000 0000 0000 0" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>NIB</Label>
                  <Input className="mt-1 font-mono" value={form.nib} onChange={e => setForm(f => ({ ...f, nib: e.target.value }))} placeholder="0000 0000 0000 0000 0" />
                </div>
                <div>
                  <Label>Nº de Conta</Label>
                  <Input className="mt-1 font-mono" value={form.accountNumber} onChange={e => setForm(f => ({ ...f, accountNumber: e.target.value }))} placeholder="00000000000" />
                </div>
              </div>
              <div>
                <Label>SWIFT / BIC</Label>
                <Input className="mt-1 font-mono" value={form.swift} onChange={e => setForm(f => ({ ...f, swift: e.target.value }))} placeholder="BAIAAOLU" />
              </div>
              <div>
                <Label>Instruções adicionais</Label>
                <Input className="mt-1" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="ex: Indicar número do pedido na referência" />
              </div>
            </div>
            <div className="p-5 border-t flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setShowForm(false)}>Cancelar</Button>
              <Button className="flex-1" loading={saving} onClick={save}>{editing ? 'Guardar' : 'Adicionar'}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
    </AdminPage>
  )
}
