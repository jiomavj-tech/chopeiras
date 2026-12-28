# Firebase JavaScript SDK compat 10.14.1

Os três bundles estáticos são arquivos **inalterados** do pacote oficial npm `firebase@10.14.1`, publicado por Firebase/Google. Eles já eram carregados pela aplicação via CDN; não há mudança da versão, autorização, configuração do Firebase nem persistência de dados.

- Pacote: https://registry.npmjs.org/firebase/-/firebase-10.14.1.tgz
- Metadados/integridade: https://registry.npmjs.org/firebase/10.14.1
- SHA-512 SRI validada do tarball: `sha512-0KZxU+Ela9rUCULqFsUUOYYkjh7OM1EWdIfG6///MtXd0t2/uUIf0iNV5i0KariMhRQ5jve/OY985nrAXFaZeQ==`
- Licença exata da versão: https://github.com/firebase/firebase-js-sdk/blob/firebase%4010.14.1/LICENSE (SHA-256 065e45b5674f9bf76670496e5472611b3fbd87fbeaf99336725430a9909cb687)
- Documentação oficial: https://firebase.google.com/docs/web/learn-more (SDK local npm e compat distribuído via CDN).

| Arquivo | SHA-256 (npm e CDN idênticos) |
|---|---|
| [firebase-app-compat.js](https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js) | 2ac3f051aa8c357f050c18b6a8d57867f59ed85b61949acf21142139581f5cc4 |
| [firebase-auth-compat.js](https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js) | 444be4c9e8bb4d16d2778177bb35fcad0f7b5b3927a81e6095a4978bad324572 |
| [firebase-firestore-compat.js](https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js) | a0f75faf230ae93e1618625b89d32497fed320eae790227c06aace4fc127d9ae |

Licença oficial Apache-2.0 e avisos de terceiros (incluindo BSD-3-Clause/protobuf) preservados em LICENSE.txt, cujos termos se aplicam a estes arquivos. A licença da aplicação é separada. Não são incluídos mapas de origem, chaves, dados de conta ou tokens. Os bundles contêm somente código público; os serviços externos e dados continuam fora do service worker.

Para conferir em manutenção futura, obtenha o tarball da versão fixada, valide a integridade SHA-512 do registro npm, extraia apenas estes três arquivos e compare seus SHA-256 com a CDN oficial. Não atualizar o SDK silenciosamente.
