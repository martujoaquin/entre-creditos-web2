-- 8B.1: ejecutar manualmente solo después de revisar y respaldar usuarios.
-- No ejecutar si alguna columna ya existe sin revisar su definición.
-- Ver instrucciones de respaldo, comprobación y reversión en 8b1_migracion.md.
ALTER TABLE usuarios
    ADD COLUMN debe_cambiar_password TINYINT(1) NOT NULL DEFAULT 0,
    ADD COLUMN version_sesion INT UNSIGNED NOT NULL DEFAULT 0;
