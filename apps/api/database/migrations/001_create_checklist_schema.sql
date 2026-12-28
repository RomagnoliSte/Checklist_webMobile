SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `licenca_modulo_checklist` (
  `cod_cicom` int NOT NULL,
  `oficina_nome` varchar(150) NOT NULL,
  `modulo_checklist_ativo` char(1) NOT NULL DEFAULT 'N',
  `possui_autoserv` char(1) NOT NULL DEFAULT 'N',
  `possui_mecauto` char(1) NOT NULL DEFAULT 'S',
  `atualizado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP) ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`cod_cicom`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Controle de licenciamento para acesso ao módulo Checklist Veicular.';

CREATE TABLE IF NOT EXISTS `modelo_checklist` (
  `cod_cicom` int NOT NULL,
  `cod_modelo_checklist` int NOT NULL AUTO_INCREMENT,
  `nome` varchar(120) NOT NULL,
  `descricao` varchar(500) NULL,
  `tipo_veiculo` ENUM('CARRO', 'MOTO', 'CAMINHAO', 'UTILITARIO', 'OUTRO') NOT NULL DEFAULT 'CARRO',
  `tipo_checklist` ENUM('COMPLETO', 'APENAS_FOTOS') NOT NULL DEFAULT 'COMPLETO',
  `criado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  `atualizado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP) ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`cod_cicom`, `cod_modelo_checklist`),
  UNIQUE KEY `uq_modelo_checklist_auto` (`cod_modelo_checklist`),
  INDEX `modelo_checklist_index_0` (`cod_cicom`, `nome`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Template/modelo de checklist configurado pela oficina.';

CREATE TABLE IF NOT EXISTS `modelo_categoria_checklist` (
  `cod_cicom` int NOT NULL,
  `cod_modelo_categoria` int NOT NULL AUTO_INCREMENT,
  `cod_modelo_checklist` int NOT NULL,
  `titulo` varchar(120) NOT NULL,
  `ordem` int NOT NULL DEFAULT 0,
  `criado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  `atualizado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP) ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`cod_cicom`, `cod_modelo_categoria`),
  UNIQUE KEY `uq_modelo_categoria_auto` (`cod_modelo_categoria`),
  INDEX `modelo_categoria_checklist_index_1` (`cod_cicom`, `cod_modelo_checklist`, `ordem`),
  CONSTRAINT `fk_mod_cat_modelo`
    FOREIGN KEY (`cod_cicom`, `cod_modelo_checklist`)
    REFERENCES `modelo_checklist` (`cod_cicom`, `cod_modelo_checklist`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Categorias pertencentes a um modelo de checklist.';

CREATE TABLE IF NOT EXISTS `modelo_item_checklist` (
  `cod_cicom` int NOT NULL,
  `cod_modelo_item` int NOT NULL AUTO_INCREMENT,
  `cod_modelo_categoria` int NOT NULL,
  `descricao` varchar(255) NOT NULL,
  `tipo_resposta` ENUM('SIM_NAO', 'CONFORME_NAO_CONFORME', 'TEXTO', 'NUMERO', 'MULTIPLA_ESCOLHA', 'SEM_RESPOSTA', 'FOTO') NOT NULL DEFAULT 'SIM_NAO',
  `foto_obrigatoria` char(1) NOT NULL DEFAULT 'S',
  `ordem` int NOT NULL DEFAULT 0,
  `criado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  `atualizado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP) ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`cod_cicom`, `cod_modelo_item`),
  UNIQUE KEY `uq_modelo_item_auto` (`cod_modelo_item`),
  INDEX `modelo_item_checklist_index_2` (`cod_cicom`, `cod_modelo_categoria`, `ordem`),
  CONSTRAINT `fk_mod_item_categoria`
    FOREIGN KEY (`cod_cicom`, `cod_modelo_categoria`)
    REFERENCES `modelo_categoria_checklist` (`cod_cicom`, `cod_modelo_categoria`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Itens configurados em cada categoria do modelo de checklist.';

CREATE TABLE IF NOT EXISTS `checklist` (
  `cod_cicom` int NOT NULL,
  `cod_checklist` bigint NOT NULL AUTO_INCREMENT,
  `cod_modelo_checklist` int NOT NULL,
  `cod_checklist_origem` bigint NULL COMMENT 'Referência opcional de origem/réplica',
  `cod_cliente` int NOT NULL,
  `cod_veiculo_cliente` int NOT NULL COMMENT 'Vínculo mínimo obrigatório',
  `tipo_checklist` ENUM('COMPLETO', 'APENAS_FOTOS') NOT NULL DEFAULT 'COMPLETO' COMMENT '',
  `situacao` ENUM('RASCUNHO', 'EM_ANDAMENTO', 'AGUARDANDO_CLIENTE', 'CONCLUIDO', 'IMPORTADO', 'CANCELADO') NOT NULL DEFAULT 'RASCUNHO',
  `cod_os` int NULL COMMENT 'Opcional na criação; preenchido ao vincular/importar OS',
  `cod_orcamento` int NULL COMMENT 'Preenchido ao vincular/importar Orçamento',
  `km_atual` int NULL,
  `nivel_combustivel` decimal(5,2) NULL,
  `cod_profissional` int NULL,
  `observacao` text NULL,
  `finalidade` ENUM('ENTRADA', 'SAIDA', 'FUNILARIA') NOT NULL,
  `data_conclusao` datetime NULL,
  `token_acesso_hash` varchar(255) NULL COMMENT 'Hash SHA-256 do token público',
  `expira_acesso_em` datetime NULL COMMENT 'Data/hora limite do link público',
  `criado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  `atualizado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP) ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`cod_cicom`, `cod_checklist`),
  UNIQUE KEY `uq_checklist_auto` (`cod_checklist`),
  INDEX `checklist_index_3` (`cod_cicom`, `cod_modelo_checklist`),
  INDEX `checklist_index_4` (`cod_cicom`, `cod_cliente`, `cod_veiculo_cliente`),
  INDEX `checklist_index_5` (`cod_cicom`, `situacao`, `criado_em`),
  INDEX `checklist_index_6` (`cod_cicom`, `cod_os`),
  INDEX `checklist_index_token` (`token_acesso_hash`),
  INDEX `checklist_index_retencao` (`criado_em`, `situacao`, `cod_os`, `cod_orcamento`),
  CONSTRAINT `fk_checklist_modelo`
    FOREIGN KEY (`cod_cicom`, `cod_modelo_checklist`)
    REFERENCES `modelo_checklist` (`cod_cicom`, `cod_modelo_checklist`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Execução de um checklist vinculada a cliente e veículo.';

CREATE TABLE IF NOT EXISTS `categoria_checklist` (
  `cod_cicom` int NOT NULL,
  `cod_categoria_checklist` int NOT NULL AUTO_INCREMENT,
  `cod_modelo_categoria` int NULL,
  `cod_checklist` bigint NOT NULL,
  `titulo` varchar(120) NOT NULL,
  `ordem` int NOT NULL DEFAULT 0,
  `criado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  `atualizado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP) ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`cod_cicom`, `cod_categoria_checklist`),
  UNIQUE KEY `uq_categoria_checklist_auto` (`cod_categoria_checklist`),
  INDEX `categoria_checklist_index_7` (`cod_cicom`, `cod_checklist`),
  INDEX `categoria_checklist_index_8` (`cod_cicom`, `cod_modelo_categoria`),
  CONSTRAINT `fk_cat_checklist`
    FOREIGN KEY (`cod_cicom`, `cod_checklist`)
    REFERENCES `checklist` (`cod_cicom`, `cod_checklist`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_cat_modelo_categoria`
    FOREIGN KEY (`cod_cicom`, `cod_modelo_categoria`)
    REFERENCES `modelo_categoria_checklist` (`cod_cicom`, `cod_modelo_categoria`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Categoria do modelo utilizada na execução.';

CREATE TABLE IF NOT EXISTS `item_categoria_checklist` (
  `cod_cicom` int NOT NULL,
  `cod_item_categoria` int NOT NULL AUTO_INCREMENT,
  `cod_modelo_item` int NULL,
  `cod_categoria_checklist` int NOT NULL,
  `descricao` varchar(255) NOT NULL,
  `tipo_resposta` ENUM('SIM_NAO', 'CONFORME_NAO_CONFORME', 'TEXTO', 'NUMERO', 'MULTIPLA_ESCOLHA', 'SEM_RESPOSTA', 'FOTO') NOT NULL DEFAULT 'SIM_NAO',
  `resposta` varchar(1000) NULL,
  `foto_obrigatoria` char(1) NOT NULL DEFAULT 'S',
  `ordem` int NOT NULL DEFAULT 0,
  `observacao` text NULL,
  `criado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  `atualizado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP) ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`cod_cicom`, `cod_item_categoria`),
  UNIQUE KEY `uq_item_categoria_auto` (`cod_item_categoria`),
  INDEX `item_categoria_checklist_index_9` (`cod_cicom`, `cod_categoria_checklist`),
  INDEX `item_categoria_checklist_index_10` (`cod_cicom`, `cod_modelo_item`),
  CONSTRAINT `fk_item_categoria`
    FOREIGN KEY (`cod_cicom`, `cod_categoria_checklist`)
    REFERENCES `categoria_checklist` (`cod_cicom`, `cod_categoria_checklist`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_item_modelo_item`
    FOREIGN KEY (`cod_cicom`, `cod_modelo_item`)
    REFERENCES `modelo_item_checklist` (`cod_cicom`, `cod_modelo_item`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Item do modelo respondido durante a execução.';

CREATE TABLE IF NOT EXISTS `foto_checklist` (
  `cod_cicom` int NOT NULL,
  `cod_foto_checklist` bigint NOT NULL AUTO_INCREMENT,
  `cod_checklist` bigint NOT NULL,
  `cod_item_categoria` int NULL COMMENT 'NULL (ou -1 em integrações legadas) indica foto livre/avaria',
  `chave` varchar(500) NOT NULL,
  `extensao` varchar(12) NOT NULL,
  `descricao` varchar(500) NULL,
  `criado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  `atualizado_em` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP) ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`cod_cicom`, `cod_foto_checklist`),
  UNIQUE KEY `uq_foto_checklist_auto` (`cod_foto_checklist`),
  INDEX `foto_checklist_index_11` (`cod_cicom`, `cod_checklist`),
  INDEX `foto_checklist_index_12` (`cod_cicom`, `cod_item_categoria`),
  CONSTRAINT `fk_foto_checklist`
    FOREIGN KEY (`cod_cicom`, `cod_checklist`)
    REFERENCES `checklist` (`cod_cicom`, `cod_checklist`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_foto_item_categoria`
    FOREIGN KEY (`cod_cicom`, `cod_item_categoria`)
    REFERENCES `item_categoria_checklist` (`cod_cicom`, `cod_item_categoria`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Foto livre ou associada a um item da execução.';

SET FOREIGN_KEY_CHECKS = 1;

