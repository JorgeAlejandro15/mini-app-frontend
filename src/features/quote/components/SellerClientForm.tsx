import { useState } from 'react'
import { UserRound, Users } from 'lucide-react'
import { Disclosure } from '../../../components/ui/Disclosure'
import { Field } from '../../../components/ui/Field'
import type { QuoteClient, QuoteSeller } from '../types'

interface SellerClientFormProps {
  seller: QuoteSeller
  client: QuoteClient
  hasClient: boolean
  sellerError?: string
  onHasClientChange: (value: boolean) => void
  onSellerChange: (field: keyof QuoteSeller, value: string) => void
  onClientChange: (field: keyof QuoteClient, value: string) => void
}

export function SellerClientForm({
  seller,
  client,
  hasClient,
  sellerError,
  onHasClientChange,
  onSellerChange,
  onClientChange,
}: SellerClientFormProps) {
  const [moreOpen, setMoreOpen] = useState(
    Boolean(seller.name || seller.phone || seller.address || seller.email),
  )

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <UserRound size={16} strokeWidth={2} className="text-brand" aria-hidden="true" />
          Quién cotiza
        </div>
        <Field
          label="Nombre del negocio"
          value={seller.businessName}
          onValueChange={(value) => onSellerChange('businessName', value)}
          requirement="required"
          placeholder="Ej. Taller Sur"
          inputMode="text"
          autoComplete="organization"
          error={sellerError}
        />
        <Disclosure title="Más datos del negocio" open={moreOpen} onToggle={setMoreOpen}>
          <Field
            label="Tu nombre"
            value={seller.name}
            onValueChange={(value) => onSellerChange('name', value)}
            inputMode="text"
            autoComplete="name"
          />
          <Field
            label="Teléfono"
            value={seller.phone}
            onValueChange={(value) => onSellerChange('phone', value)}
            inputMode="tel"
            autoComplete="tel"
          />
          <Field
            label="Dirección"
            value={seller.address}
            onValueChange={(value) => onSellerChange('address', value)}
            inputMode="text"
            autoComplete="street-address"
          />
          <Field
            label="Correo"
            value={seller.email}
            onValueChange={(value) => onSellerChange('email', value)}
            inputMode="email"
            autoComplete="email"
          />
        </Disclosure>
      </div>

      <div className="h-px bg-line" />

      <button
        type="button"
        aria-pressed={hasClient}
        onClick={() => onHasClientChange(!hasClient)}
        className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors ${
          hasClient
            ? 'border-brand bg-brand-soft text-brand'
            : 'border-line bg-surface text-muted hover:border-brand/50'
        }`}
      >
        <Users size={17} strokeWidth={2} aria-hidden="true" />
        {hasClient ? 'Ocultar datos del cliente' : 'Añadir cliente (opcional)'}
      </button>

      {hasClient ? (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="Nombre del cliente"
              value={client.name}
              onValueChange={(value) => onClientChange('name', value)}
              inputMode="text"
              autoComplete="name"
            />
            <Field
              label="Empresa"
              value={client.company}
              onValueChange={(value) => onClientChange('company', value)}
              inputMode="text"
              autoComplete="organization"
            />
          </div>
          <Field
            label="Dirección"
            value={client.address}
            onValueChange={(value) => onClientChange('address', value)}
            inputMode="text"
            autoComplete="street-address"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="Teléfono del cliente"
              value={client.phone}
              onValueChange={(value) => onClientChange('phone', value)}
              inputMode="tel"
              autoComplete="tel"
            />
            <Field
              label="Correo"
              value={client.email}
              onValueChange={(value) => onClientChange('email', value)}
              inputMode="email"
              autoComplete="email"
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}
