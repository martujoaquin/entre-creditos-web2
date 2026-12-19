const bcrypt = require('bcryptjs');
const { fn, col } = require('sequelize');
const fs = require('fs/promises');
const path = require('path');
const { randomUUID } = require('crypto');
const { Usuario, Resena, Pelicula, Genero, ResenaCompartida } = require('../models');
const { tiposPermitidos } = require('../middleware/peliculaUpload');

const avatarDirectory = path.resolve(__dirname, '../uploads/avatars');
const publicUser = (user) => ({
    id_usuario: user.id_usuario,
    nombre_completo: user.nombre_completo,
    email: user.email,
    avatar: user.avatar,
    fecha_registro: user.fecha_registro
});
const fail = (res, status, mensaje) => res.status(status).json({ success: false, mensaje });
const normalizeName = (value) => value.replace(/\s+/gu, ' ').trim();
const validName = (value) => value.length >= 5 && value.length <= 100
    && /^[\p{L}\s'-]+$/u.test(value) && value.split(' ').length >= 2
    && value.split(' ').every((part) => /\p{L}{2,}/u.test(part));
const validPassword = (value) => value.length >= 8 && /[A-Z]/.test(value)
    && /[0-9]/.test(value) && /[^A-Za-z0-9]/.test(value);

function matchesImage(file) {
    const b = file.buffer;
    if (file.mimetype === 'image/jpeg') return b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    if (file.mimetype === 'image/png') return b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    return file.mimetype === 'image/webp' && b.length >= 12
        && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
}

const obtenerPerfil = async (req, res) => {
    const id = req.user.id_usuario;
    try {
        // Web I excludes reviews of inactive movies and counts each outgoing share.
        const reviews = await Resena.findAll({
            where: { id_usuario: id },
            attributes: ['puntuacion'],
            include: [{ model: Pelicula, as: 'pelicula', required: true, where: { activo: 1 },
                attributes: ['id_genero'], include: [{ model: Genero, as: 'genero', attributes: ['nombre'] }] }],
            raw: true, nest: true
        });
        const shares = await ResenaCompartida.count({ where: { id_usuario_remitente: id } });
        const genres = new Map();
        let sum = 0;
        for (const review of reviews) {
            sum += Number(review.puntuacion);
            const name = review.pelicula?.genero?.nombre;
            const genreId = review.pelicula?.id_genero;
            if (name && genreId != null) {
                const genre = genres.get(genreId) || { name, count: 0 };
                genre.count += 1;
                genres.set(genreId, genre);
            }
        }
        const top = [...genres.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'))[0];
        return res.json({ success: true, usuario: publicUser(req.user), estadisticas: {
            cantidad_resenas: reviews.length,
            promedio_puntuacion: reviews.length ? Math.round(sum / reviews.length * 10) / 10 : null,
            genero_mas_resenado: top?.name || null,
            cantidad_compartidas: shares
        } });
    } catch {
        return fail(res, 500, 'No pudimos cargar tu perfil.');
    }
};

const actualizarPerfil = async (req, res) => {
    const value = req.body?.nombre_completo;
    if (typeof value !== 'string') return fail(res, 400, 'Ingresá un nombre y apellido válidos.');
    const nombre = normalizeName(value);
    if (!validName(nombre)) return fail(res, 400, 'Ingresá un nombre y apellido válidos (5 a 100 caracteres).');
    if (req.file && !matchesImage(req.file)) return fail(res, 400, 'El archivo no es una imagen válida.');
    let writtenPath;
    try {
        const changes = { nombre_completo: nombre };
        if (req.file) {
            const filename = `avatar_${randomUUID()}.${tiposPermitidos[req.file.mimetype]}`;
            await fs.mkdir(avatarDirectory, { recursive: true });
            const destination = path.join(avatarDirectory, filename);
            await fs.writeFile(destination, req.file.buffer, { flag: 'wx' });
            writtenPath = destination;
            changes.avatar = `uploads/avatars/${filename}`;
        }
        const user = await Usuario.findByPk(req.user.id_usuario);
        if (!user) {
            if (writtenPath) await fs.unlink(writtenPath).catch(() => {});
            return fail(res, 404, 'No encontramos tu perfil.');
        }
        await user.update(changes);
        return res.json({ success: true, usuario: publicUser(user) });
    } catch {
        if (writtenPath) await fs.unlink(writtenPath).catch(() => {});
        return fail(res, 500, 'No pudimos guardar los cambios.');
    }
};

const cambiarPassword = async (req, res) => {
    const { password_actual: actual, password_nueva: nueva } = req.body || {};
    if (typeof actual !== 'string' || typeof nueva !== 'string' || !actual || !nueva) {
        return fail(res, 400, 'Completá los campos de contraseña.');
    }
    if (!validPassword(nueva)) return fail(res, 400, 'La nueva contraseña no cumple los requisitos de seguridad.');
    try {
        const user = await Usuario.findByPk(req.user.id_usuario, { attributes: ['id_usuario', 'password_hash'] });
        if (!user) return fail(res, 404, 'No encontramos tu perfil.');
        const hash = user.password_hash.replace(/^\$2y\$/, '$2b$');
        if (!await bcrypt.compare(actual, hash)) return fail(res, 400, 'La contraseña actual es incorrecta.');
        if (await bcrypt.compare(nueva, hash)) return fail(res, 400, 'La nueva contraseña debe ser distinta a la actual.');
        await user.update({ password_hash: await bcrypt.hash(nueva, 12) });
        return res.json({ success: true, mensaje: 'Contraseña actualizada correctamente.' });
    } catch {
        return fail(res, 500, 'No pudimos actualizar la contraseña.');
    }
};

module.exports = { obtenerPerfil, actualizarPerfil, cambiarPassword };
