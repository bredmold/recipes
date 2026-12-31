import { AbstractControl, ValidationErrors } from '@angular/forms';
import { ErrorStateMatcher } from '@angular/material/core';
import { FormGroupDirective, NgForm } from '@angular/forms';

/**
 * Rejects missing, non-numeric, zero or negative quantities.
 *
 * Unlike `Validators.min`, this also rejects an empty value, which is what a
 * `type="number"` input produces when the user clears it or types a partial number.
 */
export function positiveQuantity(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (typeof value !== 'number' || isNaN(value) || value <= 0) {
    return { positive: true };
  }
  return null;
}
/** Rejects missing, empty or whitespace-only text */
export function notBlank(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (value === null || value === undefined || String(value).trim().length === 0) {
    return { blank: true };
  }
  return null;
}

/**
 * Shows the validation error of any invalid field, even one the user has not
 * edited yet. An invalid ingredient or step already disables saving, so the
 * reason has to be visible right away rather than after the field loses focus.
 */
export const alwaysErrorStateMatcher: ErrorStateMatcher = {
  isErrorState(control: AbstractControl | null, form: FormGroupDirective | NgForm | null): boolean {
    return !!control && control.invalid;
  },
};
