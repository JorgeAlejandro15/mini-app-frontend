import { CURRENCIES } from '../../../lib/money/currency'
import { Field } from '../../../components/ui/Field'
import { SelectField } from '../../../components/ui/SelectField'
import { TextareaField } from '../../../components/ui/TextareaField'
import {
  CATALOG_BUSINESS_NAME_MAX,
  CATALOG_DESCRIPTION_MAX,
} from '../constants'
import type { Catalog, CatalogValidationErrors } from '../types'

export type BusinessField = 'businessName' | 'description' | 'currency' | 'contactWhatsapp'

interface CatalogBusinessFormProps {
  catalog: Catalog
  errors: CatalogValidationErrors
  touched: Set<string>
  onFieldChange: (field: BusinessField, value: string) => void
}

export function CatalogBusinessForm({
  catalog,
  errors,
  touched,
  onFieldChange,
}: CatalogBusinessFormProps) {
  return (
    <div className="flex flex-col gap-4">
      <Field
        label="Nombre del negocio"
        value={catalog.businessName}
        onValueChange={(value) => onFieldChange('businessName', value)}
        requirement="required"
        placeholder="Taller Sur"
        inputMode="text"
        maxLength={CATALOG_BUSINESS_NAME_MAX}
        error={touched.has('businessName') ? errors.businessName : undefined}
      />
      <TextareaField
        label="Descripción"
        value={catalog.description}
        onValueChange={(value) => onFieldChange('description', value)}
        requirement="optional"
        placeholder="Qué vendes o qué servicio ofreces"
        rows={3}
        maxLength={CATALOG_DESCRIPTION_MAX}
        error={touched.has('description') ? errors.description : undefined}
      />
      <SelectField
        label="Moneda"
        value={catalog.currency}
        options={CURRENCIES.map(({ code, label }) => ({ value: code, label }))}
        requirement="required"
        onChange={(value) => onFieldChange('currency', value)}
      />
      <Field
        label="WhatsApp"
        value={catalog.contactWhatsapp}
        onValueChange={(value) => onFieldChange('contactWhatsapp', value)}
        requirement="optional"
        placeholder="+53 555 1234"
        inputMode="text"
        hint="Se mostrará en el catálogo público para que te contacten."
        error={touched.has('contactWhatsapp') ? errors.contactWhatsapp : undefined}
      />
    </div>
  )
}
