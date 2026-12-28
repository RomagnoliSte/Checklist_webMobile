SET NAMES utf8mb4;

UPDATE `checklist` SET `finalidade` = 'ENTRADA' WHERE `finalidade` NOT IN ('ENTRADA', 'SAIDA');

UPDATE `modelo_item_checklist`
SET `tipo_resposta` = 'CONFORME_NAO_CONFORME'
WHERE `tipo_resposta` NOT IN ('SIM_NAO', 'CONFORME_NAO_CONFORME', 'FOTO', 'TEXTO');

UPDATE `item_categoria_checklist`
SET `tipo_resposta` = NULL
WHERE `tipo_resposta` = 'SEM_RESPOSTA';

UPDATE `item_categoria_checklist`
SET `tipo_resposta` = 'CONFORME_NAO_CONFORME'
WHERE `tipo_resposta` IS NOT NULL
  AND `tipo_resposta` NOT IN ('SIM_NAO', 'CONFORME_NAO_CONFORME', 'FOTO', 'TEXTO');

ALTER TABLE `checklist`
  MODIFY COLUMN `finalidade` ENUM('ENTRADA', 'SAIDA') NOT NULL,
  MODIFY COLUMN `situacao` ENUM('RASCUNHO', 'EM_ANDAMENTO', 'AGUARDANDO_CLIENTE', 'CONCLUIDO', 'IMPORTADO', 'CANCELADO') NOT NULL DEFAULT 'EM_ANDAMENTO',
  MODIFY COLUMN `nivel_combustivel` ENUM('RESERVA', '1/4', '1/2', '3/4', 'CHEIO') NULL;

ALTER TABLE `modelo_item_checklist`
  MODIFY COLUMN `tipo_resposta` ENUM('SIM_NAO', 'CONFORME_NAO_CONFORME', 'FOTO', 'TEXTO') NOT NULL DEFAULT 'CONFORME_NAO_CONFORME';

ALTER TABLE `item_categoria_checklist`
  MODIFY COLUMN `tipo_resposta` ENUM('SIM_NAO', 'CONFORME_NAO_CONFORME', 'FOTO', 'TEXTO') NULL DEFAULT NULL;

