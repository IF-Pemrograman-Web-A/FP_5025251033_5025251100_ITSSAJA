import type { InputHTMLAttributes } from 'react'

interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  id: string
  error?: string
  hint?: string
}

export const inputClass =
  'mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm'

export function FieldMessage({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error) {
    return (
      <p id={`${id}-msg`} role="alert" className="mt-1 text-sm text-red-600">
        {error}
      </p>
    )
  }
  if (hint) {
    return (
      <p id={`${id}-msg`} className="mt-1 text-xs text-gray-500">
        {hint}
      </p>
    )
  }
  return null
}

export default function FormField({ label, id, error, hint, ...input }: FormFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700">
        {label}
      </label>
      <input
        id={id}
        name={id}
        {...input}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-msg` : undefined}
        className={`${inputClass} ${error ? 'border-red-500' : ''}`}
      />
      <FieldMessage id={id} error={error} hint={hint} />
    </div>
  )
}
