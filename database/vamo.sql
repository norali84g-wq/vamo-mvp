CREATE DATABASE IF NOT EXISTS vamo_mvp
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE vamo_mvp;

CREATE TABLE IF NOT EXISTS usuarios (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(60) CHARACTER SET ascii NOT NULL,
  rol ENUM('usuario', 'admin') NOT NULL DEFAULT 'usuario'
);

CREATE TABLE IF NOT EXISTS puntos (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  tipo ENUM('rampa', 'ascensor', 'escalera', 'vereda', 'obstáculo') NOT NULL,
  condicion ENUM('buena', 'regular', 'mala', 'desconocida') NOT NULL,
  direccion VARCHAR(255) NOT NULL,
  fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estado ENUM('pendiente', 'validado') NOT NULL DEFAULT 'pendiente'
);

-- Las dos cuentas de prueba usan VamoDemo2026! con hashes bcrypt distintos.
INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES
  ('Administración VAMO', 'admin@vamo.test', '$2y$10$fy9waCk43XEhWTYmX2iXJevf7TceCmkKlLVWbe1V4jE13Bfn4y086', 'admin'),
  ('Usuario de prueba', 'usuario@vamo.test', '$2y$10$he2xejrG7NsLCUfO2bZ/ieH/hxZkMbi0GdQuc.XRYg8/Bqmc7gVNy', 'usuario')
ON DUPLICATE KEY UPDATE id = id;

-- Puntos simulados. Los IDs fijos permiten importar otra vez sin duplicarlos.
INSERT INTO puntos (id, nombre, tipo, condicion, direccion, estado) VALUES
  (1, 'Rampa de la plaza', 'rampa', 'buena', 'Plaza de ejemplo, acceso norte', 'validado'),
  (2, 'Rampa del centro cultural', 'rampa', 'regular', 'Centro cultural de ejemplo, entrada principal', 'pendiente'),
  (3, 'Ascensor de la biblioteca', 'ascensor', 'desconocida', 'Biblioteca de ejemplo, planta baja', 'pendiente'),
  (4, 'Escalera de la estación', 'escalera', 'buena', 'Estación de ejemplo, acceso lateral', 'validado'),
  (5, 'Vereda de la esquina', 'vereda', 'mala', 'Esquina de ejemplo, frente a la plaza', 'pendiente'),
  (6, 'Obstáculo en el paso', 'obstáculo', 'regular', 'Paseo de ejemplo, sector oeste', 'pendiente')
ON DUPLICATE KEY UPDATE id = id;
