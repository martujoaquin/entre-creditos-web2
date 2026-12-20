# Entre Créditos

**Las mejores historias empiezan cuando termina la película.**

Entre Créditos es un club privado para amantes del cine. La película inicia la conversación y la reseña es el centro del producto. Los miembros exploran el catálogo, escriben reseñas y se las recomiendan a otros miembros.

El sitio tiene una zona pública, un Club para usuarios autenticados y un panel de Administración. Compartir una reseña significa recomendársela directamente a otro miembro. Su visibilidad dentro del Club se mantiene.

## Tecnologías

- **Frontend** — React, Vite, React Router, Axios, React Hook Form, Yup y CSS.
- **Backend** — Node.js, Express, Sequelize, MySQL mediante `mysql2`, JWT y `bcryptjs`.
- **Imágenes** — Multer recibe los archivos y Express sirve las imágenes almacenadas.

## Funcionalidades

- **Zona pública** — Landing con últimas reseñas, registro e inicio de sesión.
- **Club** — Inicio, catálogo con filtros por género, búsqueda en el navbar, detalle de películas y lectura de reseñas. Los miembros pueden crear, editar y eliminar sus reseñas, consultar Mis reseñas, compartirlas y ver Compartidas conmigo.
- **Perfil** — Edición de nombre y avatar, estadísticas de actividad y cambio de contraseña. Los miembros pueden cerrar sesión desde el menú.
- **Administración** — Dashboard, gestión de géneros, alta y edición de películas, activación e inactivación de películas, edición de usuarios y avatares, cambios de rol y estado, lectura y eliminación de reseñas.

Los usuarios se registran desde la aplicación. Películas y usuarios se inactivan sin eliminarlos físicamente. El administrador puede leer y eliminar reseñas ajenas; la edición del contenido corresponde al autor.

## Requisitos

- Node.js y npm. La versión instalada de Vite requiere Node `^20.19.0 || >=22.12.0`.
- MySQL y una instancia local preparada para el proyecto.
- Opcionalmente, MySQL Workbench o phpMyAdmin para revisar el esquema.

XAMPP puede utilizarse para iniciar MySQL. El backend de Web II se ejecuta con Node.js y Express. No necesita Apache ni PHP.

## Preparación local

### Base de datos

Web II utiliza el esquema de Entre Créditos mediante Sequelize. Las tablas principales son `usuarios`, `generos`, `peliculas`, `resenas` y `resenas_compartidas`.

El archivo `database/entre_creditos.sql` contiene la creación del esquema y datos iniciales. **Incluye instrucciones `DROP TABLE` y datos de usuarios.** Revisalo antes de usarlo. Para una instalación nueva, importalo únicamente en una instancia local aislada y vacía donde no exista una base `entre_creditos` que deba conservarse. Si ya tenés datos, respaldalos y no importes el script sobre esa base. `database/inserts.sql` contiene inserciones adicionales y requiere una revisión previa; no es necesario ejecutarlo para iniciar la aplicación.

La conexión se configura en `backend/config/database.js`. Ajustá allí el host, puerto, nombre de base, usuario y contraseña de tu instancia local. El proyecto usa `entre_creditos` y el entorno local de referencia utiliza el puerto `3307`. La conexión todavía está definida en ese archivo; las variables de JWT no configuran MySQL. Evitá publicar credenciales locales.

### Backend

Desde la raíz del repositorio, en una terminal

```bash
cd backend
npm ci
```

En `backend/`, si todavía no tenés un archivo `.env`, copiá la plantilla

```bash
cp .env.example .env
```

Configurá estas variables en `.env`

```dotenv
JWT_SECRET=reemplazar_por_un_secreto_largo_y_aleatorio
JWT_EXPIRES_IN=1h
```

Usá un secreto propio y mantené `.env` fuera de Git. Con MySQL iniciado y la conexión configurada, ejecutá

```bash
npm run dev
```

Express escucha en `http://localhost:3000`. El script `npm start` también inicia el backend sin reinicio automático.

### Frontend

En otra terminal, desde la raíz del repositorio

```bash
cd frontend
npm ci
npm run dev
```

Abrí `http://localhost:5173`. La URL de la API está definida en `frontend/src/services/api.js` y el origen de imágenes en `frontend/src/services/clubApi.js`. Si cambiás la dirección del backend, revisá ambos archivos. Si cambia el origen del frontend, revisá también CORS en `backend/index.js`.

Para generar la compilación del frontend

```bash
npm run build
```

## Autenticación y permisos

El registro crea un usuario común. El inicio de sesión entrega un JWT que el frontend utiliza en las solicitudes protegidas. Express verifica el token y consulta el estado y rol actuales del usuario. Una cuenta inactiva pierde el acceso ante la siguiente solicitud protegida.

Las rutas de Administración requieren permisos de administrador tanto en React como en Express. Si un usuario pierde ese rol, conserva su acceso al Club mientras su cuenta siga activa. El cambio de contraseña se realiza desde Perfil. Las contraseñas nuevas se validan con un máximo de 72 bytes UTF-8 y se almacenan mediante `bcryptjs`.

## Imágenes

Los pósteres se guardan en `backend/uploads/peliculas/` y los avatares subidos en `backend/uploads/avatars/`. MySQL guarda sus rutas y Express sirve `/uploads`. Las cargas admiten JPG, PNG y WebP de hasta 2 MB, con validación del contenido. Hay imágenes predeterminadas para pósteres y avatares. Los archivos subidos durante el uso se mantienen fuera del repositorio.

## Estructura principal

```text
backend/
  config/        Conexión a MySQL
  controllers/   Operaciones de la API
  middleware/    Autenticación, permisos y carga de imágenes
  models/        Modelos y relaciones Sequelize
  routes/        Rutas HTTP
  uploads/       Imágenes almacenadas
  utils/         Utilidades compartidas
frontend/
  public/        Recursos visuales
  src/
    components/  Componentes reutilizables
    context/     Estado de autenticación
    layouts/     Estructuras de navegación
    pages/       Pantallas
    services/    Cliente HTTP y servicios
    styles/      Estilos
database/        SQL del esquema y datos iniciales
backend-web1/     Backend PHP histórico de Web I
```

## Contexto académico

El proyecto nació en Programación Web I con Angular, PHP y MySQL. Esta versión corresponde a la migración de Programación Web II a React y Express, conservando el modelo de datos y la identidad visual del Club. El backend PHP se conserva como referencia histórica.
