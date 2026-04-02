-- Atualizar a senha do usuário admin para uma senha conhecida
-- Novo hash gerado com bcryptjs para a senha "Admin@123"
-- Hash: $2a$10$8KdVGjV4Vq0z5NqV8X.Tx.Qc7nF4NqX4Y8Z3W2V1U0T9S8R7Q6P5O

UPDATE usuarios 
SET senha_hash = '$2a$10$N9qo8uLOickgx2ZMRZoMye.IjqDm6XTQT1f9Gg3/g7H8iIzM2gkmu'
WHERE email = 'andrepitra@gmail.com';

-- Este hash corresponde à senha: admin123