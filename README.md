# Entre Créditos

**Programación Web II**

El proyecto original corresponde a la Tecnicatura en Programación de Sistemas de UCES.

**Las mejores historias empiezan cuando termina la película.**

Entre Créditos es un club privado para amantes del cine. La película inicia la conversación y la reseña es el contenido principal. El proyecto reúne un catálogo compartido, las miradas de sus miembros y un espacio para recomendar lecturas a otros integrantes.

Compartir una reseña significa recomendarla directamente a otro miembro. La recomendación aparece en «Compartidas conmigo» y conserva la visibilidad general de la reseña dentro del Club.

## Tecnologías

- React construye las pantallas y sus componentes. Vite sirve el frontend y genera la compilación.
- React Router organiza las rutas públicas, privadas y administrativas.
- React Hook Form y Yup gestionan formularios y validaciones. Axios comunica el frontend con la API.
- AuthContext conserva el estado de sesión y coordina el acceso a las rutas.
- Node.js y Express ejecutan la API. Sequelize y `mysql2` conectan los modelos con MySQL o MariaDB.
- `jsonwebtoken` firma y verifica los JWT. `bcryptjs` protege las contraseñas mediante hashes.
- Multer recibe imágenes, y `cors` configura el origen permitido del frontend. `dotenv` carga la configuración local.

## Funcionalidades

### Zona pública

- Landing con presentación institucional y últimas reseñas disponibles.
- Registro de miembros normales e inicio de sesión.

### Club

- Inicio con reseñas y películas.
- Catálogo con filtros por género, búsqueda en el navbar y detalle de película.
- Lectura y creación de reseñas. Cada autor puede editar y eliminar las propias.
- «Mis reseñas», recomendaciones en «Compartidas conmigo» y Perfil.
- Perfil permite actualizar nombre y avatar, cambiar la contraseña y cerrar sesión.

### Administración

- Dashboard con métricas del sistema.
- Alta, edición, activación e inactivación de películas y gestión de géneros.
- Listado y edición de usuarios, cambios de rol y estado, y restablecimiento de contraseña.
- Lectura y eliminación de reseñas según los permisos del servidor.

### Reglas del Club

Las películas y los géneros provienen de la base de datos. La combinación de título y año identifica duplicados de película. Una persona puede publicar una reseña por película. El autor edita su contenido y el backend comprueba los permisos. Los administradores pueden eliminar reseñas según las reglas existentes.

Al inactivar una película, sus reseñas y recomendaciones se conservan. El autor encuentra la reseña archivada en «Mis reseñas». La edición y la compartición quedan bloqueadas mientras la película está inactiva. Al reactivarla se recupera su disponibilidad.

## Requisitos

- Node.js compatible con Vite 7, `^20.19.0 || >=22.12.0`. Se recomienda Node 22.12 o posterior para las pruebas con WebSocket nativo.
- npm y Git.
- MySQL o MariaDB con un esquema compatible. El entorno local de referencia utiliza el puerto 3307.
- Chrome o Edge para las pruebas de navegador. Las pruebas que requieren Chrome se omiten si no se encuentra un ejecutable compatible.

XAMPP puede iniciar MySQL o MariaDB. La aplicación Web II no necesita Apache ni PHP.

## Instalación

Los comandos siguientes usan PowerShell. Desde una carpeta de trabajo, clonar el repositorio

```powershell
git clone https://github.com/martujoaquin/entre-creditos-web2.git
Set-Location entre-creditos-web2
```

Instalar las dependencias con los archivos de bloqueo

```powershell
Set-Location backend
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
Set-Location ../frontend
npm ci
Set-Location ..
```

### Preparar la base de datos

El backend requiere un esquema ya preparado y no crea tablas automáticamente. Confirmar primero el servidor y el puerto con el administrador de la base. Para una instalación nueva, crear una base vacía mediante una cuenta de preparación autorizada. El nombre de referencia es `entre_creditos`. Verificar que no exista una base con ese nombre antes de crearla.

En un servidor nuevo y aislado, la cuenta de preparación puede comprobar el nombre y crear la base si está libre.

```sql
SELECT SCHEMA_NAME FROM INFORMATION_SCHEMA.SCHEMATA WHERE SCHEMA_NAME = 'entre_creditos';
CREATE DATABASE entre_creditos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

El archivo histórico `database/entre_creditos.sql` contiene el esquema, datos de usuarios, instrucciones `DROP TABLE` y selección explícita de base. `database/inserts.sql` agrega datos históricos. Su procedencia completa está pendiente de confirmar. **No importar estos archivos en un servidor con datos que deban conservarse.** No son una inicialización segura por defecto.

Para una instalación distribuible, solicitar un esquema revisado sin datos personales ni hashes y comprobar que coincida con los modelos y las restricciones actuales. El repositorio no incluye todavía un inicializador limpio aprobado. La preparación de ese esquema y de la primera cuenta administradora requiere un procedimiento autorizado. El registro normal crea miembros sin permisos administrativos.

En un entorno completamente aislado y desechable, y solo tras autorizar el uso de los datos históricos, el procedimiento existente consiste en revisar el SQL completo y ejecutarlo con una cuenta de preparación. El archivo selecciona `entre_creditos` por su cuenta. Verificar el servidor y que ese esquema no exista antes de abrir y ejecutar el archivo en MySQL Workbench. Mantener ese entorno separado de cualquier base real. No es necesario ejecutar `inserts.sql` para iniciar el sistema.

### Actualización del esquema del Punto 8

El backend actual requiere `debe_cambiar_password` y `version_sesion` en `usuarios`. Detener el backend, respaldar la base y revisar las columnas

```sql
SELECT DATABASE();
SHOW COLUMNS FROM usuarios WHERE Field IN ('debe_cambiar_password', 'version_sesion');
```

Si faltan ambas columnas en un esquema compatible, revisar y aplicar `database/8b1_restablecimiento.sql` una sola vez con la cuenta de preparación. Si existe alguna, comparar su definición y seguir las instrucciones de `database/8b1_migracion.md`. No ejecutar el ALTER de nuevo sobre una base migrada.

### Configuración

Editar `backend/.env`, creado a partir de `backend/.env.example`. Este archivo privado está excluido de Git. Usar valores propios y no compartirlo.

| Variable | Uso |
| --- | --- |
| `DB_HOST` | Dirección del servidor MySQL/MariaDB |
| `DB_PORT` | Puerto del servidor, por ejemplo 3307 en el entorno local |
| `DB_NAME` | Nombre del esquema, por ejemplo `entre_creditos` |
| `DB_USER` | Cuenta de la aplicación |
| `DB_PASSWORD` | Contraseña de esa cuenta, definida explícitamente |
| `JWT_SECRET` | Secreto largo y aleatorio para firmar JWT |
| `JWT_EXPIRES_IN` | Duración del JWT, por ejemplo `1h` |

Las variables de base son obligatorias. En desarrollo se admite una contraseña vacía si se configura explícitamente en un entorno local controlado. Con `NODE_ENV=production` se rechazan la cuenta root y una contraseña vacía. Mantener `ENABLE_DEV_RESET` desactivada. El endpoint de reinicialización requiere `ENABLE_DEV_RESET=true` y `NODE_ENV=development`, y puede destruir datos.

Para generar un secreto JWT propio, se puede usar `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` y guardar el resultado únicamente en el entorno privado.

El backend escucha en el puerto 3000. El origen CORS permitido está fijado en `backend/index.js` a `http://localhost:5173`. El frontend usa las direcciones de `frontend/src/services/api.js` y `frontend/src/services/clubApi.js`. No hay variables Vite para esos valores. Si cambian los puertos u orígenes, revisar esas tres ubicaciones.

### Privilegios MySQL

Usar una cuenta de preparación separada para crear el esquema y aplicar migraciones. Para la operación habitual, asignar a una cuenta específica de la aplicación los permisos `SELECT`, `INSERT`, `UPDATE` y `DELETE` sobre el esquema de la aplicación. Evitar privilegios globales y cuentas root en entornos compartidos. La creación de cuentas y permisos corresponde al administrador del servidor.

### Iniciar

En una terminal, desde la raíz

```powershell
Set-Location backend
npm run dev
```

También existe `npm start` para iniciar Express sin nodemon.

En otra terminal, desde la raíz

```powershell
Set-Location frontend
npm run dev
```

Abrir `http://localhost:5173`. La API responde en `http://localhost:3000`. Comprobar que el backend informa la conexión a MySQL y que la landing carga sus reseñas. Si Vite elige otro puerto porque el 5173 está ocupado, liberar el puerto o revisar CORS.

## Autenticación y seguridad

Express verifica JWT y consulta el estado, rol y versión de sesión del usuario en cada solicitud protegida. Cambiar o restablecer la contraseña e inactivar una cuenta incrementa `version_sesion`. Los tokens anteriores dejan de ser válidos. El restablecimiento administrativo obliga al usuario a definir una contraseña nueva antes de acceder al Club.

Las contraseñas se almacenan con bcrypt. Las nuevas admiten hasta 72 bytes UTF-8. React Hook Form y Yup validan en la interfaz y Express vuelve a validar los datos. Los permisos administrativos y de autor se comprueban en el backend.

El login limita cinco fallos por combinación de IP y email y treinta por IP durante una ventana de 60 segundos. Los intentos posteriores al límite reciben HTTP 429 con `Retry-After`. Los errores internos no cuentan como contraseñas incorrectas. El control usa memoria del proceso, se reinicia al reiniciar Express y no se comparte entre instancias.

Las imágenes admitidas son JPG, PNG y WebP, hasta 2 MB. Se comprueban extensión, tipo y firma del archivo. Los pósteres se guardan en `backend/uploads/peliculas/` y los avatares en `backend/uploads/avatars/`. La base guarda rutas. Los archivos subidos durante el uso quedan fuera de Git.

## Modelo de datos y respaldos

Las tablas principales son `usuarios`, `generos`, `peliculas`, `resenas` y `resenas_compartidas`. Una película pertenece a un género. Cada reseña relaciona un usuario y una película mediante claves foráneas y una restricción única para esa pareja. Las compartidas relacionan la reseña, el remitente y el destinatario.

En 12C se restauró el respaldo más reciente en una instancia MariaDB temporal e independiente. Se verificaron las cinco tablas, sus claves foráneas y la ausencia de relaciones huérfanas. La base original no recibió escrituras durante esa prueba. Los respaldos privados deben permanecer fuera del repositorio. La restauración requiere un servidor aislado y revisión previa del destino.

## Pruebas

Desde `backend`, con la configuración de entorno preparada

```powershell
node --test tests/*.test.js
```

Desde `frontend`, ejecutar las pruebas secuencialmente

```powershell
Get-ChildItem tests/*.test.mjs | ForEach-Object {
    node --test $_.FullName
    if ($LASTEXITCODE -ne 0) { throw "Falló una prueba" }
}
npm run build
```

Las pruebas automatizadas usan modelos o respuestas simuladas. Las de Chrome requieren un navegador instalado y pueden omitirse si no se encuentra. Se puede definir `CHROME_PATH` con la ruta al ejecutable. El build puede mostrar advertencias no bloqueantes de Vite sobre directivas de React Router y tamaño del paquete.

La integración de 12C se ejecutó por separado con una instancia MariaDB aislada y datos sintéticos. El recorrido de defensa y las verificaciones manuales propuestas se encuentran en [la guía de examen](recursos/guia_examen_12d.md).

## Estructura

```text
backend/       API Express, configuración, rutas, controladores, modelos y middleware
frontend/src/  Páginas, layouts, componentes, contexto, servicios y estilos React
database/      SQL histórico y migración manual del Punto 8
recursos/      Material académico y guía de examen
backend-web1/  Backend PHP histórico de Web I
```

Entre Créditos nació en Programación Web I con Angular, PHP y MySQL. Web II conserva el concepto del Club y migra la interfaz a React y la API a Express con Sequelize.
