const multer = require('multer');
const path = require('path');

const tiposPermitidos = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp'
};

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, callback) => {
        const extension = path.extname(file.originalname).toLowerCase().replace('.', '');
        const extensionEsperada = tiposPermitidos[file.mimetype];

        const extensionValida = extensionEsperada === 'jpg'
            ? extension === 'jpg' || extension === 'jpeg'
            : extension === extensionEsperada;

        if (!extensionEsperada || !extensionValida) {
            return callback(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'imagen'));
        }

        return callback(null, true);
    }
});

function matchesImage(file) {
    const b = file?.buffer;
    if (!b) return false;
    if (file.mimetype === 'image/jpeg') return b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    if (file.mimetype === 'image/png') return b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    return file.mimetype === 'image/webp' && b.length >= 12
        && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
}

module.exports = { upload, tiposPermitidos, matchesImage };
