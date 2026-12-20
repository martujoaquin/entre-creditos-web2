import api from './api';

export async function getProfile() {
  const { data } = await api.get('/perfil');
  return data;
}

export async function saveProfile(name, avatar) {
  const body = new FormData();
  body.append('nombre_completo', name);
  if (avatar) body.append('avatar', avatar);
  const { data } = await api.patch('/perfil', body);
  return data.usuario;
}

export async function changeProfilePassword(values) {
  const { data } = await api.patch('/perfil/password', {
    password_actual: values.actual,
    password_nueva: values.nueva,
    confirm_password: values.confirmacion
  });
  return data;
}

export async function setRequiredPassword(values) {
  const { data } = await api.patch('/perfil/password', {
    password_nueva: values.nueva,
    confirm_password: values.confirmacion
  });
  return data;
}
