const encoder = new TextEncoder();

export const passwordFitsBcrypt = (value) => encoder.encode(value || '').length <= 72;
export const passwordBytesMessage = 'La contraseña no puede superar los 72 bytes en UTF-8.';
