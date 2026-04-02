-- Atualizar chatbot MILA para ter a categoria DRAKOYUDA EQUIPA
UPDATE chatbots 
SET categoria_id = 'c2c58e59-431e-4c6e-a0c4-d360f9998442'
WHERE nome = 'MILA' AND categoria_id IS NULL;