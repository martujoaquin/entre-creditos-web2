import * as yup from 'yup';
import { passwordBytesMessage, passwordFitsBcrypt } from './passwordBytes';

export const passwordRequirements = [
  ['Mínimo 8 caracteres', (v) => v.length >= 8],
  ['Al menos una mayúscula', (v) => /[A-Z]/.test(v)],
  ['Al menos un número', (v) => /[0-9]/.test(v)],
  ['Al menos un símbolo', (v) => /[^A-Za-z0-9]/.test(v)]
];

export const newPasswordSchema = yup.string().required('Ingresá la nueva contraseña.')
  .test('utf8-bytes', passwordBytesMessage, passwordFitsBcrypt)
  .test('secure', 'La nueva contraseña no cumple los requisitos de seguridad.',
    (value) => passwordRequirements.every(([, test]) => test(value || '')));

export const confirmationSchema = yup.string().required('Confirmá la nueva contraseña.')
  .oneOf([yup.ref('nueva')], 'Las contraseñas nuevas no coinciden.');
