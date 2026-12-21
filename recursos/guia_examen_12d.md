# Guía de examen — Entre Créditos

## Explicación breve

1. Entre Créditos es un club privado de cine. Las películas reúnen las conversaciones y las reseñas son el contenido principal.
2. Web I usaba Angular, PHP y MySQL. Web II conserva el concepto y migra la interfaz a React y la API a Express con Sequelize.
3. React organiza pantallas en páginas, layouts y componentes reutilizables. React Router decide qué pantalla mostrar y los guards controlan el acceso de la interfaz.
4. AuthContext conserva la sesión, consulta el usuario actual y coordina el cierre de sesión. Axios envía el JWT en las solicitudes protegidas.
5. Express recibe las solicitudes. Las rutas conectan cada endpoint con sus middlewares y controladores. Los controladores validan y ejecutan las operaciones.
6. Sequelize representa las tablas y relaciones mediante modelos y consulta MySQL. Las claves foráneas y restricciones únicas protegen la integridad.
7. La autenticación identifica al usuario mediante el JWT. La autorización comprueba su rol y, cuando corresponde, la propiedad del recurso. Express consulta el estado y la versión de sesión actuales.
8. Las contraseñas se almacenan como hashes bcrypt. Cambiar o restablecer la contraseña e inactivar una cuenta incrementa la versión de sesión. El restablecimiento obliga a definir una contraseña nueva.
9. React Hook Form y Yup gestionan los formularios. Express valida nuevamente los datos y rechaza operaciones sin permisos.
10. Un miembro crea una reseña por película. Compartirla recomienda esa reseña a otro miembro. La visibilidad general del Club se conserva.
11. Si una película se inactiva, sus reseñas quedan archivadas para su autor. No se editan ni comparten mientras la película está inactiva. Reactivarla recupera su disponibilidad.
12. Para mostrar las pruebas, seguir los comandos del README. Las pruebas de navegador usan datos simulados y requieren Chrome o Edge. La integración de 12C se realizó con MariaDB aislado.

## Recorrido manual propuesto

Preparar un entorno aislado con datos sintéticos, un administrador y dos miembros normales. Usar una película y un género de prueba, más imágenes válidas e inválidas. Reservar las operaciones de escritura para ese entorno.

1. Abrir la landing y recorrer sus enlaces. Revisar login y registro en escritorio y móvil.
2. Registrar un miembro sintético. Comprobar email duplicado, login correcto e incorrecto, recuperación de ruta privada y F5.
3. Entrar al Club. Buscar una película, filtrar por género y abrir el detalle.
4. Crear una reseña de prueba. Revisar el autor y la puntuación. Editar desde Mis reseñas y desde el detalle para comprobar el regreso al origen.
5. Compartir con el segundo miembro. Revisar Compartidas conmigo y confirmar que la reseña sigue visible en el Club.
6. Abrir Perfil. Probar nombre, avatar válido, selección inválida y descarte. Cambiar la contraseña de la cuenta sintética.
7. Entrar como administrador. Revisar Dashboard y gestionar el género y la película de prueba. Comprobar restricciones de duplicados y de género en uso.
8. Inactivar la película de prueba. Revisar la reseña archivada, su control de lectura y la ausencia en listados generales y compartidas. Reactivar la película y comprobar la recuperación.
9. Revisar permisos de usuario, restablecimiento administrativo y cambio obligatorio con una cuenta sintética. Confirmar que una sesión anterior pierde validez.
10. Revisar navegación, drawer, modales y detalle a 393, 768 y 1366 px. Cerrar sesión y comprobar que las rutas privadas requieren login.

La navegación pública, el tamaño de pantalla y la lectura pueden revisarse sin modificar registros. Los pasos de registro, edición, compartición, inactivación, eliminación y restablecimiento requieren el entorno de prueba. Al terminar, retirar solo los recursos sintéticos de ese entorno según el procedimiento acordado.

## Nota interna de entrega

Los dos SQL históricos de `database/` contienen correos y hashes bcrypt. Coinciden con Web I y hay referencias parciales a demostración. La procedencia de todos los registros sigue sin demostrarse. Revisar su origen y autorización antes de distribuir el repositorio.

Para preparar una demostración segura, definir un esquema revisado, generar registros enteramente sintéticos y verificar sus relaciones y permisos en una instancia aislada. Revisar también el historial publicado y acordar con los responsables cualquier saneamiento o rotación de credenciales que corresponda. Estas acciones requieren autorización. Los archivos históricos y el historial se conservaron durante 12D.
