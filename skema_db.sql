DROP TABLE IF EXISTS `riwayat_panen`;
DROP TABLE IF EXISTS `riwayat_klasifikasi`;
DROP TABLE IF EXISTS `users`;

CREATE TABLE `users` (
  `id_user` INT AUTO_INCREMENT PRIMARY KEY,
  `nama_lengkap` VARCHAR(100) NOT NULL,
  `username` VARCHAR(100) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `role` ENUM('admin', 'pedagang') DEFAULT 'pedagang',
  `status_akun` ENUM('aktif', 'nonaktif') DEFAULT 'aktif'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `users` (`nama_lengkap`, `username`, `password`, `role`, `status_akun`) VALUES
('Pedagang Demo', 'pedagang_demo', 'demo123', 'pedagang', 'aktif'),
('Administrator Pasar', 'admin_pasar', 'admin123', 'admin', 'aktif');

CREATE TABLE `riwayat_klasifikasi` (
  `id_riwayat` INT AUTO_INCREMENT PRIMARY KEY,
  `id_user` INT NOT NULL,
  `file_citra` VARCHAR(255) NOT NULL,
  `hasil_klasifikasi` TEXT NOT NULL,
  `estimasi_masa_simpan` VARCHAR(100) NOT NULL,
  `tingkat_kepercayaan` VARCHAR(20) NOT NULL,
  `waktu_deteksi` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_user_riwayat` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;