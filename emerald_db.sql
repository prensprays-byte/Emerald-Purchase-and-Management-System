-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Nov 29, 2026 at 11:11 AM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.0.30

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `emerald_db`
--

-- --------------------------------------------------------

--
-- Table structure for table `appliances`
--

CREATE TABLE `appliances` (
  `id` int(11) NOT NULL,
  `name` varchar(255) NOT NULL,
  `category` varchar(100) NOT NULL,
  `quantity` int(11) NOT NULL DEFAULT 0,
  `price` decimal(10,2) NOT NULL,
  `item_code` varchar(100) DEFAULT NULL,
  `brand` varchar(100) DEFAULT NULL,
  `size` varchar(100) DEFAULT NULL,
  `design` varchar(255) DEFAULT NULL,
  `surface` varchar(100) DEFAULT NULL,
  `texture` varchar(100) DEFAULT NULL,
  `class` varchar(50) DEFAULT NULL,
  `special_specs` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `appliances`
--

INSERT INTO `appliances` (`id`, `name`, `category`, `quantity`, `price`, `item_code`, `brand`, `size`, `design`, `surface`, `texture`, `class`, `special_specs`) VALUES
(73, 'Wood Navi Brown', 'Furniture', 100, 69.00, '12', 'Galleria Ceramica', '40 x', '', '', '', 'A', ''),
(78, 'kk', 'Furniture', 500, 10.00, '', 'ss', '60 x50 cm', '', '', '', '', ''),
(80, 'hhh', 'Furniture', 1200, 100.00, '', '', '50 x 50 cm', '', '', '', '', ''),
(81, 'gg', 'Storage and Organizer', 251, 10.00, '', '2dd', '11 cm', '', '', '', '', ''),
(82, 'sdsdad', 'Appliance', 1000, 10.00, '', 'wadawd', '22 cm', '', '', '', '', ''),
(83, 'sdadwas', 'Appliance', 200, 20.00, '', '22', '10 cm', '', '', '', '', '');

-- --------------------------------------------------------

--
-- Table structure for table `incident_reports`
--

CREATE TABLE `incident_reports` (
  `id` int(11) NOT NULL,
  `title` varchar(255) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `reported_by` varchar(100) DEFAULT NULL,
  `status` varchar(60) NOT NULL DEFAULT 'Open',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `incident_reports`
--

INSERT INTO `incident_reports` (`id`, `title`, `description`, `reported_by`, `status`, `created_at`) VALUES
(21, 'Wood Navi Brown', '[AUDIT ANOMALY - Restock Quantity Discrepancy] [Ref: Order #41] Ordered: 100, Received: 99. ', 'staff1 (Audit)', 'Resolved', '2026-11-27 10:21:37'),
(22, 'gg', '[AUDIT ANOMALY - Restock Quantity Discrepancy] [Ref: Order #43] Ordered: 100, Received: 0. ', 'staff1 (Audit)', 'Resolved', '2026-11-27 10:22:23'),
(23, 'gg', '[AUDIT ANOMALY - Restock Quantity Discrepancy] [Ref: Order #44] Ordered: 100, Received: 0. ', 'staff1 (Audit)', 'Resolved', '2026-11-27 13:15:13'),
(24, 'gg', '[AUDIT ANOMALY - Restock Quantity Discrepancy] [Ref: Order #44] Ordered: 100, Received: 0. ', 'staff1 (Audit)', 'Resolved', '2026-11-27 13:25:46');

-- --------------------------------------------------------

--
-- Table structure for table `orders`
--

CREATE TABLE `orders` (
  `id` int(11) NOT NULL,
  `appliance_id` int(11) DEFAULT NULL,
  `appliance_name` varchar(255) DEFAULT NULL,
  `quantity` int(11) DEFAULT NULL,
  `total_price` decimal(10,2) DEFAULT NULL,
  `status` varchar(60) NOT NULL DEFAULT 'Pending Restock',
  `created_by` varchar(100) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `received_quantity` int(11) DEFAULT 0,
  `received_by_wh` varchar(100) DEFAULT NULL,
  `shipped_by` varchar(100) DEFAULT NULL,
  `received_by_admin_user` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `orders`
--

INSERT INTO `orders` (`id`, `appliance_id`, `appliance_name`, `quantity`, `total_price`, `status`, `created_by`, `created_at`, `received_quantity`, `received_by_wh`, `shipped_by`, `received_by_admin_user`) VALUES
(41, 73, 'Wood Navi Brown', 100, 6900.00, 'Received by Admin', 'staff1', '2026-11-27 10:19:20', 100, 'bang', 'bang', 'king'),
(42, 73, 'Wood Navi Brown', 100, 6900.00, 'Declined by Admin', 'staff1', '2026-11-27 10:19:30', 0, NULL, NULL, NULL),
(43, 81, 'gg', 100, 1000.00, 'Received by Admin', 'staff1', '2026-11-27 10:22:06', 100, 'bang', 'bang', 'king'),
(44, 81, 'gg', 100, 1000.00, 'Received by Admin', 'staff1', '2026-11-27 13:12:31', 100, 'bang', 'bang', 'king'),
(45, 81, 'gg', 1, 10.00, 'Received by Admin', 'staff1', '2026-11-27 13:13:38', 1, 'bang', 'bang', 'king');

-- --------------------------------------------------------

--
-- Table structure for table `purchases`
--

CREATE TABLE `purchases` (
  `id` int(11) NOT NULL,
  `appliance_id` int(11) NOT NULL,
  `appliance_name` varchar(255) NOT NULL,
  `quantity` int(11) NOT NULL,
  `total_price` decimal(10,2) NOT NULL,
  `status` enum('pending','packaging','shipped') DEFAULT 'pending',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `purchased_by` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `purchases`
--

INSERT INTO `purchases` (`id`, `appliance_id`, `appliance_name`, `quantity`, `total_price`, `status`, `created_at`, `purchased_by`) VALUES
(26, 73, 'Wood Navi Brown', 100, 6900.00, 'pending', '2026-11-27 10:19:06', 'regner'),
(27, 81, 'gg', 350, 3500.00, 'pending', '2026-11-27 10:21:57', 'regner'),
(28, 73, 'Wood Navi Brown', 50, 3450.00, 'pending', '2026-11-27 13:38:49', 'regner');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` int(11) NOT NULL,
  `username` varchar(100) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` varchar(50) DEFAULT 'admin'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `username`, `password`, `role`) VALUES
(1, 'admin', 'emerald123', 'staff'),
(2, 'king', 'kingking', 'admin'),
(3, 'staff1', 'staff123', 'audit'),
(4, 'regner', '123456', 'staff'),
(5, 'bang', 'bangbang', 'warehouse'),
(7, 'regner1', '12345', 'staff'),
(12, 'me2', 'me3', 'staff');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `appliances`
--
ALTER TABLE `appliances`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `incident_reports`
--
ALTER TABLE `incident_reports`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `orders`
--
ALTER TABLE `orders`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `purchases`
--
ALTER TABLE `purchases`
  ADD PRIMARY KEY (`id`),
  ADD KEY `appliance_id` (`appliance_id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `username` (`username`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `appliances`
--
ALTER TABLE `appliances`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=84;

--
-- AUTO_INCREMENT for table `incident_reports`
--
ALTER TABLE `incident_reports`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=25;

--
-- AUTO_INCREMENT for table `orders`
--
ALTER TABLE `orders`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=46;

--
-- AUTO_INCREMENT for table `purchases`
--
ALTER TABLE `purchases`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=29;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=13;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `purchases`
--
ALTER TABLE `purchases`
  ADD CONSTRAINT `purchases_ibfk_1` FOREIGN KEY (`appliance_id`) REFERENCES `appliances` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
