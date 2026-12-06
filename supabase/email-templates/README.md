# Modelos de e-mail (Supabase Auth)

Onde colar: Supabase → Authentication → Emails → **Templates**. Em cada aba, troque o **Subject** e cole o HTML do arquivo no campo **Message body (source)**. Salve.

| Aba no Supabase | Assunto (Subject) | Arquivo |
|---|---|---|
| Confirm signup | Confirme seu e-mail no ProntoProfe | `confirmacao-cadastro.html` |
| Reset password | Crie uma nova senha no ProntoProfe | `recuperacao-senha.html` |
| Change email address | Confirme seu novo e-mail no ProntoProfe | `troca-email.html` |
| Magic link | Seu link de acesso ao ProntoProfe | `link-magico.html` |
| Invite user | Você foi convidado para o ProntoProfe | `convite.html` |

- Variáveis do Supabase usadas: `{{ .ConfirmationURL }}` e, na troca de e-mail, `{{ .NewEmail }}`. Não altere essas partes.
- O logo vem de `https://pronto-profe-nu.vercel.app/icon-192.png`; ao trocar de domínio, atualize esse endereço nos arquivos.
- O ProntoProfe usa hoje: confirmação de cadastro, recuperação de senha e troca de e-mail. Link mágico e convite ficam prontos para uso futuro.
