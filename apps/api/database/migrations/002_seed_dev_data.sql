INSERT INTO `licenca_modulo_checklist`
  (`cod_cicom`, `oficina_nome`, `modulo_checklist_ativo`, `possui_autoserv`, `possui_mecauto`)
VALUES
  (482, 'Oficina Automotiva & Funilaria', 'S', 'S', 'S'),
  (999, 'Oficina Sem Licença Checklist', 'N', 'N', 'S')
ON DUPLICATE KEY UPDATE
  `oficina_nome` = VALUES(`oficina_nome`),
  `modulo_checklist_ativo` = VALUES(`modulo_checklist_ativo`);

-- Modelo 1: Vistoria Completa (Entrada / Saída)
INSERT INTO `modelo_checklist`
  (`cod_cicom`, `cod_modelo_checklist`, `nome`, `descricao`, `tipo_veiculo`, `tipo_checklist`)
VALUES
  (482, 1, 'Vistoria Completa — Veículos Leves', 'Inspeção padrão de entrada e saída com 6 ângulos obrigatórios.', 'CARRO', 'COMPLETO'),
  (482, 2, 'Orçamento Rápido — Apenas Fotos (Cliente)', 'Fluxo simplificado de envio de fotos pelo cliente final sem login.', 'CARRO', 'APENAS_FOTOS')
ON DUPLICATE KEY UPDATE `nome` = VALUES(`nome`);

-- Categorias do Modelo 1
INSERT INTO `modelo_categoria_checklist`
  (`cod_cicom`, `cod_modelo_categoria`, `cod_modelo_checklist`, `titulo`, `ordem`)
VALUES
  (482, 1, 1, 'Iluminação', 1),
  (482, 2, 1, 'Interior e Painel', 2),
  (482, 3, 1, 'Pneus e Rodas', 3),
  (482, 4, 1, 'Níveis e Motor', 4),
  (482, 5, 1, 'Fotos Obrigatórias', 5),
  (482, 6, 2, 'Fotos Solicitadas ao Cliente', 1)
ON DUPLICATE KEY UPDATE `titulo` = VALUES(`titulo`);

-- Itens do Modelo 1
INSERT INTO `modelo_item_checklist`
  (`cod_cicom`, `cod_modelo_item`, `cod_modelo_categoria`, `descricao`, `tipo_resposta`, `foto_obrigatoria`, `ordem`)
VALUES
  -- Iluminação
  (482, 1, 1, 'Farol dianteiro esquerdo (baixo/alto)', 'CONFORME_NAO_CONFORME', 'N', 1),
  (482, 2, 1, 'Farol dianteiro direito (lente e foco)', 'CONFORME_NAO_CONFORME', 'N', 2),
  (482, 3, 1, 'Lanternas traseiras e luz de placa', 'CONFORME_NAO_CONFORME', 'N', 3),
  (482, 4, 1, 'Luzes de freio, ré e pisca-alerta', 'CONFORME_NAO_CONFORME', 'N', 4),
  -- Interior e Painel
  (482, 5, 2, 'Luzes de alerta no painel (Injeção / ABS)', 'CONFORME_NAO_CONFORME', 'N', 1),
  (482, 6, 2, 'Ar-condicionado e ventilação interna', 'CONFORME_NAO_CONFORME', 'N', 2),
  (482, 7, 2, 'Teto solar e cortina elétrica', 'CONFORME_NAO_CONFORME', 'N', 3),
  (482, 8, 2, 'Vidros elétricos e travas das portas', 'CONFORME_NAO_CONFORME', 'N', 4),
  -- Pneus e Rodas
  (482, 9, 3, 'Pneus dianteiros (sulco e calibragem)', 'CONFORME_NAO_CONFORME', 'N', 1),
  (482, 10, 3, 'Pneus traseiros e estepe', 'CONFORME_NAO_CONFORME', 'N', 2),
  -- Níveis e Motor
  (482, 11, 4, 'Nível do óleo do motor e vedações', 'CONFORME_NAO_CONFORME', 'N', 1),
  -- Fotos Obrigatórias
  (482, 12, 5, '1. Frente do veículo', 'FOTO', 'S', 1),
  (482, 13, 5, '2. Traseira do veículo', 'FOTO', 'S', 2),
  (482, 14, 5, '3. Lateral esquerda', 'FOTO', 'S', 3),
  (482, 15, 5, '4. Lateral direita', 'FOTO', 'S', 4),
  (482, 16, 5, '5. Painel / Odômetro', 'FOTO', 'S', 5),
  (482, 17, 5, '6. Porta-malas e estepe', 'FOTO', 'S', 6),
  -- Modelo 2: APENAS_FOTOS
  (482, 18, 6, '1. Frente do veículo', 'FOTO', 'S', 1),
  (482, 19, 6, '2. Lateral direita', 'FOTO', 'S', 2),
  (482, 20, 6, '3. Detalhe da avaria/batida', 'FOTO', 'S', 3)
ON DUPLICATE KEY UPDATE `descricao` = VALUES(`descricao`);

