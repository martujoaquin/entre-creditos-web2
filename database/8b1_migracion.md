# Migración manual 8B.1

La migración local se aplicó correctamente el 20/12/2026. Las cuatro cuentas originales conservaron sus datos. Se completaron las pruebas HTTP y las ocho pruebas manuales en Chrome. El respaldo anterior tuvo una restauración independiente verificada. El más reciente se verificó por integridad y equivalencia con el anterior. Su restauración independiente permanece pendiente por un problema de arranque de la instancia temporal.

No volver a ejecutar el ALTER sobre un esquema ya migrado. El backend nuevo requiere ambas columnas y no aplica SQL automáticamente. Detener el backend durante el cambio.

## Comprobar y respaldar

Confirmar el servidor, puerto y esquema de destino. En el esquema `entre_creditos`, ejecutar:

```sql
SELECT DATABASE();
SHOW CREATE TABLE usuarios;
SHOW COLUMNS FROM usuarios WHERE Field IN ('debe_cambiar_password', 'version_sesion');
```

Verificar que `usuarios` sea InnoDB y revisar los permisos, el esquema y el espacio disponible. Si alguna columna ya existe, comparar tipo, nulabilidad y valor predeterminado antes de continuar. No ejecutar el ALTER completo si existe alguna.

Crear antes un backup fuera del repositorio, en una carpeta privada existente. Por ejemplo, desde PowerShell con `mysqldump` disponible en PATH y ajustando usuario y puerto al servidor confirmado:

```powershell
$backup = Join-Path "C:\BackupsPrivados" ("entre-creditos-pre-8b1-" + [Guid]::NewGuid().ToString("N") + ".sql")
if (Test-Path -LiteralPath $backup) { throw "El backup ya existe" }
mysqldump --host=127.0.0.1 --port=3307 --user=root --password --single-transaction --result-file="$backup" entre_creditos
if ($LASTEXITCODE -ne 0) { throw "Falló el backup" }
```

Comprobar que el archivo existe, no está vacío y puede restaurarse en un entorno separado. Contiene datos sensibles. No subirlo a Git.

## Aplicar una sola vez

Con ambas columnas ausentes, ejecutar `8b1_restablecimiento.sql` conectado al esquema confirmado. Si existe solo una, revisar su definición y preparar únicamente el ADD de la faltante. El ALTER puede bloquear escrituras según la versión de MySQL. Repetir SHOW COLUMNS y comprobar los valores predeterminados y que las cuentas existentes conserven sus datos. Iniciar el backend nuevo solo después de verificar el esquema.

## Revertir antes de usar la función

Detener el backend y volver al código anterior. Solo si todavía no se utilizaron las nuevas funciones y se confirmó que ambas columnas fueron agregadas por esta migración:

```sql
ALTER TABLE usuarios
    DROP COLUMN debe_cambiar_password,
    DROP COLUMN version_sesion;
```

Si ya hubo restablecimientos o cambios de contraseña, esta reversión perdería el estado de invalidación y cambio obligatorio. No aplicarla sin un plan de recuperación y revisión de sesiones. El código anterior no verifica versiones JWT, por lo que deben invalidarse las sesiones antes de volver a servir tráfico si se utilizó la función. Conservar el backup protegido.

## Código y sesiones

Para cancelar antes del despliegue, restaurar los archivos backend modificados a la revisión anterior y retirar los archivos nuevos de 8B.1, conservando cualquier cambio ajeno. No hace falta ejecutar SQL si la migración nunca se aplicó.

Los JWT anteriores sin versión se aceptan como versión 0 mientras la cuenta siga en 0. Cada cambio o restablecimiento incrementa la versión. El cambio de contraseña devuelve un token nuevo que la interfaz de 8B.2 guarda en la sesión.

El bloqueo de restablecimientos dura 60 segundos por cuenta en cada proceso. Se pierde al reiniciar y no se comparte entre instancias. La actualización condicional por versión evita que dos escrituras sobre la misma versión se confirmen. No garantiza el período de espera entre procesos distintos.

## Cancelación después de aplicar la migración

Detener el servicio y respaldar el estado actual. Revisar las cuentas con cambio pendiente y las versiones mayores que cero. Si se usó la función, conservar las columnas mientras se resuelven las cuentas pendientes. El código anterior ignora esas columnas y aceptaría JWT antiguos. Antes de habilitarlo, rotar el secreto JWT e invalidar todas las sesiones. Retirar las columnas solo tras confirmar que ya no se necesitan y que el código anterior está desplegado. Evitar restaurar toda la base sobre datos que hayan cambiado desde el respaldo.
