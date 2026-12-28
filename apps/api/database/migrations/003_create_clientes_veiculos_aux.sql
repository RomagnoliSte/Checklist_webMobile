SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `cliente_checklist` (
  `cod_cicom` int NOT NULL,
  `cod_cliente` int NOT NULL AUTO_INCREMENT,
  `nome` varchar(150) NOT NULL,
  `telefone` varchar(30) NULL,
  `criado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  `atualizado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP) ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`cod_cicom`, `cod_cliente`),
  UNIQUE KEY `uq_cliente_checklist_auto` (`cod_cliente`),
  INDEX `idx_cliente_checklist_nome` (`cod_cicom`, `nome`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Cadastro/espelho de clientes para vínculo no módulo Checklist.';

CREATE TABLE IF NOT EXISTS `veiculo_cliente_checklist` (
  `cod_cicom` int NOT NULL,
  `cod_veiculo_cliente` int NOT NULL AUTO_INCREMENT,
  `cod_cliente` int NOT NULL,
  `placa` varchar(12) NOT NULL,
  `marca_modelo` varchar(120) NOT NULL,
  `ano` int NULL,
  `cor` varchar(40) NULL,
  `criado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  `atualizado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP) ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`cod_cicom`, `cod_veiculo_cliente`),
  UNIQUE KEY `uq_veiculo_cliente_auto` (`cod_veiculo_cliente`),
  INDEX `idx_veiculo_cliente_placa` (`cod_cicom`, `placa`),
  CONSTRAINT `fk_veiculo_cliente_ref`
    FOREIGN KEY (`cod_cicom`, `cod_cliente`)
    REFERENCES `cliente_checklist` (`cod_cicom`, `cod_cliente`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Cadastro/espelho de veículos do cliente para vínculo obrigatório.';

INSERT INTO `cliente_checklist` (`cod_cicom`, `cod_cliente`, `nome`, `telefone`)
VALUES
  (482, 1, 'Carlos Eduardo Silva', '(11) 98765-4321'),
  (482, 2, 'Mariana Costa Oliveira', '(11) 98432-1904'),
  (482, 3, 'Roberto Almeida Mendes', '(11) 99123-4567'),
  (482, 4, 'Transportadora Norte Sul', '(11) 3344-9900'),
  (482, 5, 'Fernanda Lima Souza', '(11) 97654-1122'),
  (482, 6, 'Lucas Pereira Santos', '(11) 96543-8877'),
  (482, 7, 'Marcos Vinícius Ferreira', '(11) 98432-1904')
ON DUPLICATE KEY UPDATE
  `nome` = VALUES(`nome`),
  `telefone` = VALUES(`telefone`);

INSERT INTO `veiculo_cliente_checklist`
  (`cod_cicom`, `cod_veiculo_cliente`, `cod_cliente`, `placa`, `marca_modelo`)
VALUES
  (482, 101, 1, 'ABC-1D23', 'Honda Civic'),
  (482, 102, 2, 'BRA-2E19', 'Toyota Corolla'),
  (482, 103, 3, 'QWE-9R45', 'Volkswagen Nivus'),
  (482, 104, 4, 'JKL-4M82', 'Fiat Strada'),
  (482, 105, 5, 'XYZ-7H10', 'Jeep Compass'),
  (482, 106, 6, 'MNO-3P64', 'Hyundai HB20'),
  (482, 107, 2, 'DEF-4567', 'VW Polo'),
  (482, 108, 7, 'FGH-5J89', 'Chevrolet Onix Plus 2024')
ON DUPLICATE KEY UPDATE
  `marca_modelo` = VALUES(`marca_modelo`),
  `placa` = VALUES(`placa`);

