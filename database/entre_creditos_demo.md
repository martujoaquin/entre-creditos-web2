# Instalación de la base de demostración

## Equipo actual

Iniciar MySQL desde XAMPP. En `backend/.env`, comprobar `DB_HOST=127.0.0.1`, `DB_PORT=3307` y `DB_NAME=entre_creditos_demo`. La base existente se conserva al reiniciar los servicios. No repetir la importación.

## Equipo nuevo

1. Instalar XAMPP con MySQL/MariaDB y Node.js. Iniciar MySQL y comprobar el puerto.
2. Crear una base vacía llamada `entre_creditos_demo` e importar `database/esquema.sql` en ella. El esquema no contiene cuentas ni datos.
3. Para la demostración, importar después `database/entre_creditos_demo_inserts.sql`, obtenido por un canal privado. Este archivo y las credenciales no vienen al clonar GitHub.
4. Copiar `backend/.env.example` a `backend/.env`. Configurar host, puerto, `DB_NAME=entre_creditos_demo`, usuario y contraseña de MySQL, `JWT_SECRET` privado y `JWT_EXPIRES_IN`. No versionar `.env`.
5. Copiar los afiches del paquete privado autorizado a `frontend/public/afiches/`. Los avatares originales están en `frontend/public/avatars/`. Recuperar también las imágenes de `backend/uploads/peliculas/` y `backend/uploads/avatars/` si se usaron cargas de Administración.
6. Ejecutar `npm ci` en `backend` y en `frontend`. Iniciar cada aplicación en una terminal con `npm run dev`. Abrir `http://localhost:5173` y comprobar el acceso con las credenciales privadas.

En phpMyAdmin, seleccionar la base vacía y usar **Importar** dos veces, en el orden indicado. Como alternativa, desde PowerShell y con XAMPP en `C:\xampp`, ejecutar desde la raíz del proyecto.

```powershell
& 'C:\xampp\mysql\bin\mysql.exe' --host=127.0.0.1 --port=3307 --user=root --password -e "CREATE DATABASE entre_creditos_demo CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
cmd.exe /d /c 'C:\xampp\mysql\bin\mysql.exe --host=127.0.0.1 --port=3307 --user=root --password --default-character-set=utf8mb4 entre_creditos_demo < database\esquema.sql'
cmd.exe /d /c 'C:\xampp\mysql\bin\mysql.exe --host=127.0.0.1 --port=3307 --user=root --password --default-character-set=utf8mb4 entre_creditos_demo < database\entre_creditos_demo_inserts.sql'
```

Ajustar la ruta, el puerto y el usuario a la instalación. `--password` solicita la contraseña de forma interactiva. No importar sobre una base existente con datos.

Los SQL históricos se retiraron de la versión actual. Pueden seguir presentes en commits antiguos y requieren saneamiento autorizado por separado.
