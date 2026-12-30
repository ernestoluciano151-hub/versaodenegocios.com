'use client'

import { useState } from 'react'
import { Check, ChevronDown, Copy, Landmark } from 'lucide-react'

export interface BankAccount {
  id: string
  bankName: string
  accountHolder: string
  iban?: string | null
  nib?: string | null
  accountNumber?: string | null
  swift?: string | null
  notes?: string | null
}

/** Contas para transferência. Cada banco abre e mostra os dados, com botão de copiar. */
export function BankAccounts({ accounts }: { accounts: BankAccount[] }) {
  const [copied, setCopied] = useState('')

  async function copy(value: string, id: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(id)
      setTimeout(() => setCopied(''), 2000)
    } catch {
      // o cliente pode sempre seleccionar o texto à mão
    }
  }

  return (
    <div className="space-y-2">
      {accounts.map((account, i) => (
        <details key={account.id} open={i === 0} name="banco" className="group rounded-2xl border border-vn-border bg-vn-solid">
          <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 font-semibold text-vn-text [&::-webkit-details-marker]:hidden">
            <Landmark className="w-5 h-5 text-vn-accent" aria-hidden />
            {account.bankName}
            <ChevronDown className="ml-auto w-4 h-4 text-vn-muted transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <dl className="px-4 pb-3 divide-y divide-vn-border border-t border-vn-border">
            {(
              [
                ['Titular', account.accountHolder],
                ['IBAN', account.iban],
                ['NIB', account.nib],
                ['Número da conta', account.accountNumber],
                ['SWIFT', account.swift],
              ] as const
            )
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <dt className="text-xs text-vn-muted">{label}</dt>
                    <dd className="text-sm font-semibold text-vn-text break-all">{value}</dd>
                  </div>
                  <button
                    type="button"
                    onClick={() => copy(value!, account.id + label)}
                    className="flex-shrink-0 inline-flex items-center gap-1.5 rounded-full border border-vn-border px-3 py-1.5 text-xs font-semibold text-vn-text hover:border-orange-500"
                    aria-label={`Copiar ${label}`}
                  >
                    {copied === account.id + label ? <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden /> : <Copy className="w-3.5 h-3.5" aria-hidden />}
                    {copied === account.id + label ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
              ))}
          </dl>
          {account.notes && <p className="mx-4 mb-4 rounded-xl bg-vn-hover p-3 text-sm text-vn-text">{account.notes}</p>}
        </details>
      ))}
    </div>
  )
}
