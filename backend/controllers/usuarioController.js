const { UniqueConstraintError } = require('sequelize');
const { Usuario } = require('../models');
const fs = require('fs/promises');
const path = require('path');
const { randomUUID, randomBytes } = require('crypto');
const bcrypt = require('bcryptjs');
const { tiposPermitidos, matchesImage } = require('../middleware/peliculaUpload');
const { eliminarImagenSinReferencias } = require('../utils/eliminarImagenSinReferencias');

const avatarDirectory = path.resolve(__dirname, '../uploads/avatars');

const camposPermitidos = ['nombre_completo', 'email', 'es_admin', 'activo'];
const restablecimientos = new Map();
const esperaRestablecimiento = 60_000;

const restablecerPassword = async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const id = Number(req.params.id);
    if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(id) || id > 4294967295) {
        return res.status(404).json({ success: false, mensaje: 'El usuario no existe' });
    }
    if (id === req.user.id_usuario) {
        return res.status(400).json({ success: false, mensaje: 'No podés restablecer tu propia contraseña' });
    }

    const anterior = restablecimientos.get(id);
    if (anterior && anterior > Date.now()) {
        return res.status(429).json({ success: false, mensaje: 'Esperá antes de repetir el restablecimiento' });
    }
    // Reservar antes del primer await también bloquea solicitudes paralelas en este proceso.
    restablecimientos.set(id, Infinity);
    let confirmado = false;
    try {
        const usuario = await Usuario.findByPk(id, { attributes: ['id_usuario', 'version_sesion'] });
        if (!usuario) {
            return res.status(404).json({ success: false, mensaje: 'El usuario no existe' });
        }
        if (usuario.version_sesion >= 4294967295) {
            return res.status(409).json({ success: false, mensaje: 'No se pudo restablecer la sesión' });
        }
        const temporal = 'Aa1!' + randomBytes(18).toString('base64url');
        const hash = await bcrypt.hash(temporal, 12);
        const [actualizados] = await Usuario.update({
            password_hash: hash,
            debe_cambiar_password: 1,
            version_sesion: usuario.version_sesion + 1
        }, { where: { id_usuario: id, version_sesion: usuario.version_sesion } });
        if (actualizados !== 1) {
            return res.status(409).json({ success: false, mensaje: 'La cuenta cambió. Intentá nuevamente.' });
        }
        confirmado = true;
        return res.json({ success: true, password_temporal: temporal });
    } catch {
        return res.status(500).json({ success: false, mensaje: 'No se pudo restablecer la contraseña' });
    } finally {
        if (confirmado) {
            const vence = Date.now() + esperaRestablecimiento;
            restablecimientos.set(id, vence);
            const limpieza = setTimeout(() => {
                if (restablecimientos.get(id) === vence) restablecimientos.delete(id);
            }, esperaRestablecimiento);
            limpieza.unref();
        } else {
            restablecimientos.delete(id);
        }
    }
};

const normalizarEnteroBinario = (valor) => {
    if (valor === 0 || valor === 1) return valor;
    if (valor === '0' || valor === '1') return Number(valor);
    return null;
};

const normalizarNombreCompleto = (valor) => valor.replace(/\s+/gu, ' ').trim();
const nombreValido = (nombre) => nombre.length >= 5 && nombre.length <= 100
    && /^[\p{L}\s'-]+$/u.test(nombre) && nombre.split(' ').length >= 2
    && nombre.split(' ').every((parte) => /\p{L}{2,}/u.test(parte));

const obtenerUsuarios = async (req, res) => {
    try {
        const usuarios = await Usuario.findAll({
            attributes: ['id_usuario', 'nombre_completo', 'email', 'avatar', 'es_admin', 'activo'],
            order: [['nombre_completo', 'ASC']]
        });

        return res.json({
            success: true,
            usuarios
        });
    } catch {
        return res.status(500).json({ mensaje: 'Error al obtener los usuarios' });
    }
};

const actualizarUsuario = async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id < 1) {
        return res.status(404).json({ mensaje: 'El usuario no existe' });
    }

    const body = req.body || {};
    const camposRecibidos = Object.keys(body);
    const camposNoPermitidos = camposRecibidos.filter((campo) => !camposPermitidos.includes(campo));

    if (camposNoPermitidos.length > 0) {
        return res.status(400).json({ mensaje: 'Se recibieron campos no permitidos' });
    }

    if (camposRecibidos.length === 0 && !req.file) {
        return res.status(400).json({ mensaje: 'No se recibieron datos para actualizar' });
    }

    const cambios = {};

    if (Object.prototype.hasOwnProperty.call(body, 'nombre_completo')) {
        if (typeof body.nombre_completo !== 'string') {
            return res.status(400).json({ mensaje: 'El nombre es obligatorio' });
        }

        cambios.nombre_completo = normalizarNombreCompleto(body.nombre_completo);

        if (!nombreValido(cambios.nombre_completo)) {
            return res.status(400).json({ mensaje: 'Ingresá nombre y apellido, con al menos dos letras en cada parte (máximo 100 caracteres)' });
        }
    }

    if (Object.prototype.hasOwnProperty.call(body, 'email')) {
        if (typeof body.email !== 'string') {
            return res.status(400).json({ mensaje: 'El email no es válido' });
        }

        cambios.email = body.email.trim().toLowerCase();
        if (cambios.email.length > 150) {
            return res.status(400).json({ mensaje: 'El email no puede superar los 150 caracteres' });
        }

        if (cambios.email === '' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cambios.email)) {
            return res.status(400).json({ mensaje: 'El email no es válido' });
        }
    }

    for (const campo of ['es_admin', 'activo']) {
        if (Object.prototype.hasOwnProperty.call(body, campo)) {
            cambios[campo] = normalizarEnteroBinario(body[campo]);

            if (cambios[campo] === null) {
                return res.status(400).json({ mensaje: `El campo ${campo} debe ser 0 o 1` });
            }
        }
    }

    if (req.file && !matchesImage(req.file)) {
        return res.status(400).json({ mensaje: 'El archivo no es una imagen válida' });
    }

    let rutaNueva;
    let guardado = false;
    try {
        const usuario = await Usuario.findByPk(id);

        if (!usuario) {
            return res.status(404).json({ mensaje: 'El usuario no existe' });
        }

        if (Object.prototype.hasOwnProperty.call(cambios, 'email')) {
            const usuarioExistente = await Usuario.findOne({
                where: { email: cambios.email }
            });

            if (usuarioExistente && usuarioExistente.id_usuario !== id) {
                return res.status(400).json({ mensaje: 'El email ya está registrado' });
            }
        }

        const administradorActual = Number(req.user?.id_usuario) === id;
        const esAdministradorActual = req.user?.es_admin === 1 || req.user?.es_admin === true;

        if (administradorActual && esAdministradorActual && cambios.es_admin === 0) {
            return res.status(400).json({ mensaje: 'No puede quitarse a sí mismo el rol de administrador' });
        }

        if (administradorActual && esAdministradorActual && cambios.activo === 0) {
            return res.status(400).json({ mensaje: 'No puede desactivar su propia cuenta' });
        }

        if (cambios.activo === 0 && usuario.activo === 0 && Object.keys(cambios).length === 1 && !req.file) {
            return res.json({ success: true, mensaje: 'Usuario actualizado correctamente' });
        }

        if (cambios.activo === 0 && usuario.activo === 1 && usuario.version_sesion >= 4294967295) {
            return res.status(409).json({ mensaje: 'No se pudo invalidar la sesión de la cuenta' });
        }

        if (req.file) {
            const filename = `avatar_${randomUUID()}.${tiposPermitidos[req.file.mimetype]}`;
            await fs.mkdir(avatarDirectory, { recursive: true });
            const destination = path.join(avatarDirectory, filename);
            await fs.writeFile(destination, req.file.buffer, { flag: 'wx' });
            rutaNueva = `uploads/avatars/${filename}`;
            cambios.avatar = rutaNueva;
        }

        const avatarAnterior = usuario.avatar;
        if (cambios.activo === 0) {
            // La condición evita incrementar dos veces o sobrescribir un cambio de sesión concurrente.
            const version = usuario.version_sesion;
            const [actualizados] = await Usuario.update({
                ...cambios,
                ...(usuario.activo === 1 ? { version_sesion: version + 1 } : {})
            }, { where: { id_usuario: id, activo: usuario.activo, version_sesion: version } });
            if (actualizados !== 1) {
                if (Object.keys(cambios).length === 1) {
                    const actual = await Usuario.findByPk(id, { attributes: ['activo'] });
                    if (!actual) return res.status(404).json({ mensaje: 'El usuario no existe' });
                    if (actual.activo === 0) {
                        return res.json({ success: true, mensaje: 'Usuario actualizado correctamente' });
                    }
                }
                if (rutaNueva) await eliminarImagenSinReferencias(rutaNueva);
                return res.status(409).json({ mensaje: 'La cuenta cambió. Intentá nuevamente.' });
            }
        } else {
            await usuario.update(cambios);
        }
        guardado = true;
        if (rutaNueva) await eliminarImagenSinReferencias(avatarAnterior);

        return res.json({
            success: true,
            mensaje: 'Usuario actualizado correctamente'
        });
    } catch (error) {
        if (rutaNueva && !guardado) await eliminarImagenSinReferencias(rutaNueva);
        if (error instanceof UniqueConstraintError) {
            return res.status(400).json({ mensaje: 'El email ya está registrado' });
        }

        return res.status(500).json({ mensaje: 'Error al actualizar el usuario' });
    }
};

module.exports = {
    obtenerUsuarios,
    actualizarUsuario,
    restablecerPassword
};
