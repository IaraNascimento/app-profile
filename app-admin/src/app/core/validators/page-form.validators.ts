import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Obrigatório, mas também rejeita valores contendo apenas espaços. */
export const requiredTrimmed: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value = control.value;

  if (typeof value === 'string' ? value.trim() : value) {
    return null;
  }

  return { required: true };
};

/** Aplica a expressão apenas a valores não vazios (após trim). */
function matches(regex: RegExp, errorKey: string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = String(control.value ?? '').trim();

    if (!value || regex.test(value)) {
      return null;
    }

    return { [errorKey]: true };
  };
}

// Letras minúsculas, números e hífens, sem hífen no início/fim.
export const slug = matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug');

export const email = matches(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'email');

export const linkedInUrl = matches(
  /^https?:\/\/([\w-]+\.)?linkedin\.com\/\S+$/i,
  'linkedIn',
);

// Aceita "@usuario", "usuario" ou a URL do perfil.
export const instagram = matches(
  /^(?:@?|(?:https?:\/\/)?(?:www\.)?instagram\.com\/)[A-Za-z0-9._]{1,30}\/?$/i,
  'instagram',
);

/** Telefone com DDD: 10 a 13 dígitos, aceitando +, espaços, parênteses e hífens. */
export const phone: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value = String(control.value ?? '').trim();

  if (!value) {
    return null;
  }

  const digits = value.replace(/\D/g, '');

  const validFormat = /^\+?[\d\s()-]+$/.test(value);

  if (validFormat && digits.length >= 10 && digits.length <= 13) {
    return null;
  }

  return { phone: true };
};
