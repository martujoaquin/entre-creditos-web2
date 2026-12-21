-- Entre Créditos. Estructura para una base vacía seleccionada.
SET NAMES utf8mb4;

CREATE TABLE `generos` (
  `id_genero` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `nombre` varchar(80) NOT NULL,
  PRIMARY KEY (`id_genero`),
  UNIQUE KEY `uq_generos_nombre` (`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `usuarios` (
  `id_usuario` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `nombre_completo` varchar(100) NOT NULL,
  `email` varchar(150) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `es_admin` tinyint(1) NOT NULL DEFAULT 0,
  `avatar` varchar(255) NOT NULL DEFAULT 'uploads/avatars/default-avatar.png',
  `activo` tinyint(1) NOT NULL DEFAULT 1,
  `fecha_registro` datetime NOT NULL DEFAULT current_timestamp(),
  `debe_cambiar_password` tinyint(1) NOT NULL DEFAULT 0,
  `version_sesion` int(10) unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY (`id_usuario`),
  UNIQUE KEY `uq_usuarios_email` (`email`),
  CONSTRAINT `chk_usuarios_es_admin` CHECK (`es_admin` in (0,1)),
  CONSTRAINT `chk_usuarios_activo` CHECK (`activo` in (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `peliculas` (
  `id_pelicula` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `titulo` varchar(150) NOT NULL,
  `director` varchar(120) NOT NULL,
  `anio` year(4) NOT NULL,
  `sinopsis` text NOT NULL,
  `imagen` varchar(255) NOT NULL,
  `id_genero` int(10) unsigned NOT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id_pelicula`),
  UNIQUE KEY `uq_peliculas_titulo_anio` (`titulo`,`anio`),
  KEY `fk_peliculas_genero` (`id_genero`),
  CONSTRAINT `fk_peliculas_genero` FOREIGN KEY (`id_genero`) REFERENCES `generos` (`id_genero`) ON UPDATE CASCADE,
  CONSTRAINT `chk_peliculas_activo` CHECK (`activo` in (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `resenas` (
  `id_resena` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `id_usuario` int(10) unsigned NOT NULL,
  `id_pelicula` int(10) unsigned NOT NULL,
  `frase_destacada` varchar(220) DEFAULT NULL,
  `contenido` text NOT NULL,
  `puntuacion` tinyint(3) unsigned NOT NULL,
  `fecha_creacion` datetime NOT NULL DEFAULT current_timestamp(),
  `fecha_modificacion` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  PRIMARY KEY (`id_resena`),
  UNIQUE KEY `uq_resenas_usuario_pelicula` (`id_usuario`,`id_pelicula`),
  KEY `fk_resenas_pelicula` (`id_pelicula`),
  CONSTRAINT `fk_resenas_pelicula` FOREIGN KEY (`id_pelicula`) REFERENCES `peliculas` (`id_pelicula`) ON UPDATE CASCADE,
  CONSTRAINT `fk_resenas_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON UPDATE CASCADE,
  CONSTRAINT `chk_resenas_puntuacion` CHECK (`puntuacion` between 1 and 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `resenas_compartidas` (
  `id_compartida` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `id_resena` int(10) unsigned NOT NULL,
  `id_usuario_remitente` int(10) unsigned NOT NULL,
  `id_usuario_destino` int(10) unsigned NOT NULL,
  `fecha_compartida` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id_compartida`),
  UNIQUE KEY `uq_resenas_compartidas` (`id_resena`,`id_usuario_remitente`,`id_usuario_destino`),
  KEY `fk_compartidas_remitente` (`id_usuario_remitente`),
  KEY `idx_compartidas_destino` (`id_usuario_destino`),
  CONSTRAINT `fk_compartidas_destino` FOREIGN KEY (`id_usuario_destino`) REFERENCES `usuarios` (`id_usuario`) ON UPDATE CASCADE,
  CONSTRAINT `fk_compartidas_remitente` FOREIGN KEY (`id_usuario_remitente`) REFERENCES `usuarios` (`id_usuario`) ON UPDATE CASCADE,
  CONSTRAINT `fk_compartidas_resena` FOREIGN KEY (`id_resena`) REFERENCES `resenas` (`id_resena`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_compartidas_usuarios_distintos` CHECK (`id_usuario_remitente` <> `id_usuario_destino`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
