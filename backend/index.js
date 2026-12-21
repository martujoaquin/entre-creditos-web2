require('dotenv').config();

const express = require('express');
const sequelize = require('./config/database');
const generoRoutes = require('./routes/generoRoutes');
const peliculaRoutes = require('./routes/peliculaRoutes');
const usuarioRoutes = require('./routes/usuarioRoutes');
const resenaRoutes = require('./routes/resenaRoutes');
const resenaCompartidaRoutes = require('./routes/resenaCompartidaRoutes');
const authRoutes = require('./routes/authRoutes');
const perfilRoutes = require('./routes/perfilRoutes');
const adminRoutes = require('./routes/adminRoutes');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors({
    origin: 'http://localhost:5173',
    exposedHeaders: ['Retry-After']
}));
app.use('/uploads', express.static('uploads'));
app.use('/api/generos', generoRoutes);
app.use('/api/peliculas', peliculaRoutes);
if (process.env.NODE_ENV === 'development' && process.env.ENABLE_DEV_RESET === 'true') {
    app.use('/api/reset', require('./routes/resetRoutes'));
}
app.use('/api/usuarios', usuarioRoutes);
app.use('/api', resenaCompartidaRoutes);
app.use('/api/resenas', resenaRoutes);
app.use('/api/peliculas/:id/resenas', resenaRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/perfil', perfilRoutes);
app.use('/api/admin', adminRoutes);

const PORT = 3000;

app.get('/', (req, res) => {
    res.send('API Entre Créditos funcionando');
});

async function iniciarServidor() {
    try {
        await sequelize.authenticate();
        console.log('Conexión a MySQL exitosa');

        app.listen(PORT, () => {
            console.log(`Servidor corriendo en http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('Error al conectar con MySQL:', error);
    }
}

iniciarServidor();
