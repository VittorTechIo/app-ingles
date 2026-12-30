# App de Inglês (PWA para iPhone)

Um app de inglês feito só com HTML, CSS e JavaScript puro. Não tem servidor, login, banco online nem nada pago. Seus dados ficam no próprio iPhone, e o app funciona sem internet depois do primeiro acesso (menos os vídeos).

Ao abrir, ele mostra **"A sessão de hoje"** já montada, com blocos curtos e cronômetro:

| Dia da sua semana | Blocos (cerca de 60 a 70 min) |
|---|---|
| 1 e 4: Aula de gramática | Cartões 10 · Aula 20 · Escrita 15 · Ditado 10 · Speaking 8 · Fechamento 2 |
| 2 e 5: Listening e fala | Cartões 10 · Escrita 12 · Vídeo 20 · Speaking 15 · Oração 8 · Fechamento 2 |
| 3: Revisão e leitura | Cartões 12 · Escrita 15 · 2 histórias de santos 20 · Ditado de oração 10 · Speaking 10 · Fechamento 2 |
| Depois das 5 sessões | Dia livre, com uma sessão leve opcional |

Se você perder um dia, nada é cobrado: o app só continua de onde parou na semana.

---

## 1. O que tem dentro

```
app/
├── index.html            ← a página do app
├── manifest.webmanifest  ← nome e ícone na Tela de Início
├── sw.js                 ← faz o app funcionar offline
├── css/style.css         ← o visual (branco e suave; escuro só se você escolher)
├── js/
│   ├── app.js            ← telas: Hoje, Unidades, Progresso, Mais
│   ├── blocks.js         ← os blocos da sessão
│   ├── art.js            ← ilustrações em vitral (igreja, santos, vela)
│   ├── icons.js          ← ícones Lucide embutidos
│   ├── ui.js, speech.js, youtube.js
│   └── core/             ← a lógica (é o que os testes conferem)
│       ├── srs.js        ← repetição espaçada (SM-2)
│       ├── check.js      ← correção da resposta digitada
│       ├── backup.js     ← exportar / importar backup
│       ├── store.js      ← dados no aparelho (localStorage)
│       ├── content.js    ← leitura e validação do conteúdo
│       ├── plan.js       ← monta a sessão do dia e a semana
│       ├── insights.js   ← nível estimado, ritmo e previsão de B1, B2 e C1
│       ├── ics.js        ← lembretes para o Calendário
│       └── util.js
├── content/              ← TODO o conteúdo de estudo, em JSON
│   ├── index.json        ← lista dos arquivos de conteúdo
│   ├── units.json        ← 8 unidades (6 A2 + 2 B1) e o roteiro até C1
│   ├── cards.json        ← 155 cartões (v1.7.0: saíram 11 que você já acertava; entraram 16 católicos; os seus cartões de erro ficam no aparelho)
│   ├── drills.json       ← 30 exercícios extras de escrita
│   ├── videos.json       ← 8 vídeos com perguntas
│   ├── readings.json     ← 16 histórias de santos (v1.7.0: saíram as 4 já lidas, entraram 12)
│   ├── prayers.json      ← 5 orações em inglês
│   ├── speaking.json     ← 24 perguntas e 22 frases de shadowing
│   └── cando.json        ← frases "can do" para a autoavaliação
├── images/               ← arte sacra (ícones e pinturas em domínio público)
├── icons/                ← ícone do app e licença dos ícones Lucide
├── tests/                ← testes automáticos
└── package.json          ← só para rodar os testes (o app não precisa)
```

---

## 2. Publicar no GitHub Pages (grátis), passo a passo

Você só faz isso uma vez. Tudo pelo site, sem instalar nada.

1. **Crie a conta.** Entre em https://github.com e toque em **Sign up**. Escolha um nome de usuário (ele vai aparecer no endereço do app).
2. **Crie o repositório** (a "pasta" do projeto no GitHub). No canto de cima, toque em **+** → **New repository**.
   - Repository name: `app-ingles`
   - Deixe **Public** marcado (o GitHub Pages grátis só funciona com repositório público; seus dados de estudo NÃO vão para lá, só o código e o conteúdo).
   - Toque em **Create repository**.
3. **Envie os arquivos.** Faça isso num computador, que é mais fácil.
   - Descompacte o arquivo `app-ingles.zip`.
   - Na página do repositório, toque em **uploading an existing file** (ou **Add file → Upload files**).
   - Abra a pasta descompactada e **arraste tudo que está DENTRO dela** (index.html, as pastas css, js, content, icons etc.) para a página. O GitHub mantém as pastas.
   - Embaixo, toque em **Commit changes**.
   - Confira: o `index.html` tem que aparecer logo na primeira lista do repositório, e não dentro de outra pasta.
4. **Ligue o GitHub Pages.** No repositório, vá em **Settings** → no menu da esquerda, **Pages**.
   - Em **Source**, escolha **Deploy from a branch**.
   - Em **Branch**, escolha **main** e a pasta **/ (root)**. Toque em **Save**.
5. **Espere 1 a 3 minutos** e atualize a página. Vai aparecer: *"Your site is live at https://SEU-USUARIO.github.io/app-ingles/"*. Esse é o endereço do seu app.

### Para atualizar o app depois
1. Envie os arquivos novos do mesmo jeito (**Add file → Upload files**, arraste e **Commit changes**). Arquivos com o mesmo nome são substituídos.
2. Sempre que mudar algum arquivo, abra o `sw.js` e aumente a versão na linha `const VERSION = 'v1.4.0';` (por exemplo, para `'v1.4.1'`). É isso que faz o iPhone baixar a versão nova.
3. No iPhone, feche o app e abra de novo (às vezes precisa abrir duas vezes).

---

## 3. Colocar na Tela de Início do iPhone

1. Abra o **Safari** (tem que ser o Safari) e entre no endereço do seu app.
2. Toque no botão **Compartilhar** (o quadrado com a seta para cima).
3. Role e toque em **Adicionar à Tela de Início** → **Adicionar**.
4. Abra o app pelo ícone novo uma vez **com internet**. Depois disso ele funciona offline.

**Dicas para a voz:** em **Ajustes do iPhone → Acessibilidade → Conteúdo Falado → Vozes → Inglês**, baixe uma voz "Aprimorada" (por exemplo, Samantha). Depois escolha a voz em **Mais → Ajustes** dentro do app.

**Sobre o microfone:** o botão "Responder falando" aparece só se o Safari permitir reconhecimento de voz. Se não aparecer ou não funcionar no app da Tela de Início, responda digitando (e falando em voz alta mesmo assim).

---

## 4. Avisos de estudo (lembretes)

Um app grátis e sem servidor não consegue mandar notificações sozinho no iPhone. Por isso o app cria um **evento repetido no seu Calendário**, com alarme, que avisa mesmo com o app fechado.

1. No app: **Mais → Lembretes de estudo**.
2. Já vem marcado **segunda a sexta, às 7h**. Mude se quiser.
3. Toque em **Adicionar ao Calendário** e, no iPhone, em **Adicionar Tudo**.
4. Vem junto um lembrete de **backup aos domingos, 20h** (pode desmarcar).

Se o botão não abrir o Calendário pelo ícone da Tela de Início, abra o endereço do app no Safari normal e faça por lá. Para mudar o horário depois: apague o evento antigo no Calendário (toque no evento → **Apagar Evento** → **Apagar Todos os Eventos Futuros**) e crie de novo.

Além disso, ao abrir o app, a tela **Hoje** mostra um recado calmo: que dia da semana de estudo é hoje e quanto falta para a meta da semana.

---

## 5. Backup (faça toda semana)

O iPhone pode apagar os dados de apps da Tela de Início que ficam semanas sem uso. O backup é um arquivo `.json` com todo o seu progresso.

- **Exportar:** **Mais → Backup → Exportar backup** → escolha **Salvar em Arquivos** → **iCloud Drive**. O nome do arquivo tem a data, por exemplo `backup-app-ingles-2026-12-21.json`.
- **Importar:** **Mais → Backup → Escolher arquivo**. Atenção: isso **substitui** os dados atuais do aparelho.
- A tela Hoje avisa quando o último backup tem 7 dias ou mais.

---

## 6. Importar conteúdo novo (pacotes do professor)

Todo o conteúdo fica em JSON. Para acrescentar mais, você não mexe no código:

1. Peça um pacote novo ao seu professor (o outro chat), mostrando este formato.
2. No app: **Mais → Importar conteúdo**, cole o JSON (ou escolha o arquivo) e toque em **Conferir e importar**.
3. Se algo estiver errado, o app diz qual item e qual campo, em português.

Regras gerais:
- O pacote começa com `"format": "app-ingles-content"`.
- Pode ter qualquer uma destas listas: `units`, `cards`, `drills`, `videos`, `readings`, `prayers`, `speaking`, `cando`.
- Todo item tem um `"id"` único. Um item com um `id` que já existe **substitui** o antigo. Use prefixos para não colidir, como `"prof-2027-01-..."`.
- `tags` são os temas usados na tela Progresso: `past-ed`, `past-irregular`, `past-neg-q`, `third-person`, `going-to`, `will`, `present-perfect`, `prepositions`, `spelling`, `church-vocab`, `work`, `gym`, `music`, `daily-life`, `faith`.
- Respostas podem ser um texto ou uma lista de respostas aceitas: `"answer": ["I'm going to pray", "I am going to pray"]`.

### Exemplo completo de pacote

```json
{
  "format": "app-ingles-content",
  "version": 1,
  "cards": [
    { "id": "prof-c001", "front": "Eu fui à confissão no sábado.", "back": "I went to confession on Saturday.", "tags": ["past-irregular", "church-vocab"] },
    { "id": "prof-c002", "front": "Você já rezou hoje?", "back": ["Have you prayed yet today?", "Have you prayed today?"], "tags": ["present-perfect"], "note": "Dica que aparece depois de responder." }
  ],
  "units": [
    {
      "id": "b1-u09", "level": "B1", "order": 9,
      "title": "Passado contínuo (was/were + -ing)",
      "tags": ["past-continuous"],
      "lesson": {
        "intro": "Explicação curta em português.",
        "points": ["Ponto 1", "Ponto 2"],
        "table": [["Pessoa", "Forma"], ["I / he / she", "was praying"], ["we / you / they", "were praying"]],
        "examples": [{ "en": "I was praying when you called.", "pt": "Eu estava rezando quando você ligou." }],
        "tip": "Dica opcional."
      },
      "exercises": [
        { "type": "fill", "prompt": "I ___ (pray) when you called.", "answer": "was praying", "en": "I was praying when you called.", "pt": "Eu estava rezando quando você ligou.", "tags": ["past-continuous"] },
        { "type": "translate", "pt": "Nós estávamos ensaiando.", "answer": ["We were rehearsing"], "tags": ["past-continuous", "spelling"] },
        { "type": "choice", "prompt": "They ___ singing.", "options": ["was", "were"], "answer": "were", "en": "They were singing.", "pt": "Eles estavam cantando." }
      ]
    }
  ],
  "drills": [
    { "id": "prof-d01", "type": "fill", "prompt": "She ___ (pray) every day.", "answer": "prays", "en": "She prays every day.", "pt": "Ela reza todo dia.", "tags": ["third-person"], "explain": "3ª pessoa ganha -s." }
  ],
  "videos": [
    {
      "id": "prof-v01", "title": "Título do vídeo", "channel": "Ascension Presents",
      "youtubeId": "ID de 11 letras do link", "duration": "6:00", "topic": "tema", "level": "A2",
      "keywords": [{ "en": "mercy", "pt": "misericórdia" }, { "en": "grace", "pt": "graça" }, { "en": "trust", "pt": "confiar" }],
      "questions": [
        { "type": "mc", "q": "What is the video about?", "options": ["Mercy", "Sports", "Food"], "answer": 0 },
        { "type": "short", "q": "Write the word for 'misericórdia'.", "answers": ["mercy"] },
        { "type": "open", "q": "What did you learn?", "model": "I learned that God's mercy is bigger than my sins." }
      ],
      "summaryModel": "Resumo-modelo em uma frase."
    }
  ],
  "readings": [
    { "id": "prof-s01", "kind": "saint", "title": "Saint Rita", "feast": "22 de maio", "level": "A2",
      "text": ["Parágrafo 1.", "Parágrafo 2."],
      "glossary": [{ "en": "widow", "pt": "viúva" }],
      "questions": [{ "type": "mc", "q": "Where was Rita born?", "options": ["Italy", "Spain"], "answer": 0 }] }
  ],
  "prayers": [
    { "id": "prof-p01", "title": "Prayer to Saint Michael", "pt": "Oração a São Miguel", "lines": ["Linha 1,", "linha 2."] }
  ],
  "speaking": [
    { "id": "prof-sq01", "type": "question", "level": "A2", "q": "What did you do today?", "model": "Today I worked, I went to the gym and I prayed.", "pt": "O que você fez hoje?" },
    { "id": "prof-sh01", "type": "shadow", "text": "I went to Mass with my girlfriend.", "pt": "Eu fui à Missa com minha namorada." }
  ],
  "cando": [
    { "id": "prof-cd01", "level": "B1", "text": "Consigo contar uma história com começo, meio e fim." }
  ]
}
```

Campos de cada tipo:

| Lista | Campos obrigatórios | Opcionais |
|---|---|---|
| `cards` | `id`, `front` (português), `back` (inglês: texto ou lista) | `tags`, `note` |
| `units` | `id`, `level` (A2, B1, B2, C1), `order` (número), `title`, `lesson.intro`, `exercises` | `tags`, `lesson.points`, `lesson.table`, `lesson.examples`, `lesson.tip`; `"placeholder": true` para uma unidade "em breve" sem exercícios |
| exercício `fill` | `type`, `prompt` com `___`, `answer` | `en` (frase completa), `pt`, `tags`, `explain` |
| exercício `translate` | `type`, `pt`, `answer` | `tags`, `explain` |
| exercício `choice` | `type`, `prompt`, `options`, `answer` (uma das opções) | `en`, `pt`, `tags` |
| `drills` | iguais aos exercícios, com `id` | |
| `videos` | `id`, `title`, `youtubeId` (pode ser `""`), `questions` | `keywords`, `searchHint`, `topic`, `summaryModel` |
| pergunta `mc` | `q`, `options`, `answer` (número da opção certa, começando em 0) | `explain` |
| pergunta `short` | `q`, `answers` | |
| pergunta `open` | `q`, `model` (resposta-modelo; você mesmo avalia) | |
| `readings` | `id`, `title`, `text` (texto ou lista de parágrafos) | `feast`, `level`, `glossary`, `questions`, `image`, `credit` |
| `prayers` | `id`, `title`, `lines` | `pt`, `image`, `credit` |
| `speaking` | `id`, `type` (`question` com `q` e `model`, ou `shadow` com `text`) | `level`, `pt` |
| `cando` | `id`, `level`, `text` | |

Uma unidade nova entra na ordem pelo `level` e pelo `order`. Para uma unidade "em breve" virar de verdade, importe-a com o mesmo `id` (ex.: `b1-u09`) e com exercícios.

---

## 7. Visual

- **Branco e suave**, com dourado e azul-mariano. Títulos em fonte com serifa (a "New York" do iPhone), cantos bem arredondados e sombras leves.
- **Ícones:** desenhos de linha da coleção Lucide (licença ISC, gratuita; o texto da licença está em `icons/LICENSE-lucide.txt`). Ficam dentro do app, então funcionam offline.
- **Arte sacra em todo o app:** ícones bizantinos e russos e pinturas clássicas, todos em domínio público, baixados do Wikimedia Commons e guardados dentro do app, na pasta `images/`. Funcionam offline e aparecem também na prévia. Cada obra aparece **inteira, sem cortes**, sobre um fundo suave e desfocado feito da própria pintura, com o crédito embaixo.

  | Onde | Obra |
  |---|---|
  | Tela Hoje | *Cristo Pantocrator*, ícone do Mosteiro de Santa Catarina, Sinai (século VI) |
  | Unidades e bloco Aula | Andrei Rublev, *O Salvador* (ícone, c. 1410) |
  | Progresso e bloco Cartões | Andrei Rublev, *A Santíssima Trindade* (ícone, c. 1410) |
  | Mais, bloco Ditado e bloco Oração | *Virgem de Vladimir*, ícone bizantino (século XII) |
  | Ler e rezar e bloco Speaking | *A Anunciação de Ustyug*, ícone (século XII) |
  | Bloco Vídeo | *Cristo Pantocrator* do Sinai |
  | Bloco Escrita | Philippe de Champaigne, *Santo Agostinho* (1645–1650) |
  | Bloco Leitura | Guido Reni, *São José e o Menino Jesus* |
  | Fechamento | Jean-François Millet, *O Ângelus* (1857–1859) |
  | Pai-Nosso / Ave-Maria / Glória / Creio / Ângelus | Pantocrator do Sinai / Virgem de Vladimir / Trindade de Rublev / Salvador de Rublev / *O Ângelus* de Millet |
  | São Francisco | Zurbarán, *Meditação de São Francisco* |
  | Santa Teresinha | arte relacionada: Redouté, *Rosa* (a "chuva de rosas") |
  | Santo Antônio | Murillo, *Santo Antônio de Pádua e o Menino* |
  | São José | Guido Reni, *São José e o Menino Jesus* (c. 1635) |
  | Santo Agostinho | Philippe de Champaigne, *Santo Agostinho* |
  | Santa Cecília | Guido Reni, *Santa Cecília* |
  | Santa Teresa de Calcutá | arte relacionada: Van Gogh, *O Bom Samaritano* (1890) |
  | São Carlo Acutis | arte relacionada: Juan de Juanes, *A Última Ceia* (a Eucaristia) |

  Santa Teresinha, Santa Teresa de Calcutá e São Carlo Acutis viveram há pouco tempo, e as imagens deles ainda têm direitos autorais. Por isso aparecem com uma obra antiga ligada à vida de cada um, marcada como "arte relacionada".
- **Faixas que somem ao digitar:** durante os exercícios, a pintura do bloco se esconde quando o teclado abre, para sobrar espaço.
- **Palavra do dia:** um versículo curto em inglês na tela Hoje, da tradução Douay-Rheims (domínio público), com botão para ouvir.
- **Modo escuro:** desligado. Para usar, vá em **Mais → Ajustes → Tema → Automático**.

### Trocar ou acrescentar uma pintura

O campo `image` de cada leitura aceita um link `https://` de uma imagem ou um arquivo seu dentro do app. Para um arquivo seu (por exemplo, uma pintura de domínio público baixada do Wikimedia Commons):
1. Baixe a imagem em tamanho pequeno (uns 600 px de largura) e salve como `.jpg`, `.png` ou `.webp`.
2. Crie uma pasta `images` no repositório e envie a imagem para lá (ex.: `images/sao-francisco.jpg`).
3. Importe um pacote com a leitura, usando o mesmo `id` e os campos `image` e `credit`:
```json
{ "format": "app-ingles-content", "readings": [ { "id": "s01", "title": "Saint Francis of Assisi", "feast": "4 de outubro", "level": "A2",
  "image": "images/sao-francisco.jpg", "credit": "Giotto, domínio público",
  "text": ["(cole aqui os parágrafos do texto original do arquivo content/readings.json)"] } ] }
```
Como o pacote substitui a leitura inteira, copie junto o texto, o glossário e as perguntas do `content/readings.json`. Para a imagem funcionar offline, acrescente o caminho dela na lista `FILES` do `sw.js` e aumente a `VERSION`.

---

## 8. Vídeos do YouTube

O app só incorpora o vídeo pelo ID (nada é baixado). Os controles de 0.5x / 0.75x / 1x e "voltar 10 s / 30 s" usam o player oficial do YouTube.

Os 8 vídeos já vêm prontos, todos do canal **Ascension Presents**. Você não precisa colar nenhum link. Na versão 1.7.0 saíram os 4 vídeos que você já tinha feito (The Power of Prayer, How to Go to Confession, Are You Hoping for the Right Things?, St. Francis' Secret to Holiness) e entraram 4 novos.

| # | Vídeo | Quem fala | Duração | Nível |
|---|---|---|---|---|
| 4 | Priest Explains How to Actually Apologize | Fr. Mark Mary | 8:46 | B1 |
| 5 | The Shocking Reality of the Eucharist | Fr. Mike Schmitz | 8:26 | B1 |
| 6 | The True Meaning of Advent | Fr. Mike Schmitz | 8:27 | B1 |
| 8 | Memorize These Three Prayers Today | Fr. Mark Mary | 8:47 | A2 |
| 9 | Feeling Hopeless? Watch This. (esperança) | Fr. Mike Schmitz | 6:20 | A2 |
| 10 | How Do People Become Saints? (canonização) | Fr. Mike Schmitz | 7:14 | B1 |
| 11 | Do Catholics Worship Saints? (santos e imagens) | Fr. Mike Schmitz | 6:49 | B1 |
| 12 | Understanding the Theology of the Immaculate Conception | Fr. Mike Schmitz | 6:03 | B1 |

- Antes de cada vídeo aparecem 6 ou 7 palavras-chave com tradução e áudio.
- Depois vêm 7 perguntas feitas a partir do que o padre fala de verdade no vídeo (eu li a transcrição de cada um), mais um resumo em uma frase, comparado com uma resposta-modelo.
- O vídeo 9 começa com um anúncio; o app já abre o vídeo em 0:32. O 12 abre em 0:14.
- Se você tocar em **Abrir no YouTube** e assistir no app do YouTube, o tempo fora do app conta como listening quando você volta (até a duração do vídeo e mais 5 minutos).
- Se o vídeo não tocar dentro do app, use o botão **Abrir no YouTube**.
- Para adicionar mais vídeos depois, crie um pacote com a lista `videos` no mesmo formato de `content/videos.json` e importe em **Mais → Importar conteúdo**.

---

## 9. Seu nível e a previsão (tela Progresso)

No alto da tela Progresso ficam dois cartões:

- **Seu nível e projeção:** o nível estimado (ex.: A2), quanto do caminho até o próximo nível você já fez, as horas estudadas no app e o seu ritmo real em horas por semana. Para cada meta (B1 em jun/2027, B2 em dez/2027, C1 em dez/2028) aparece o mês previsto e se você está **adiantado**, **no prazo** ou **atrasado**; quando está atrasado, o app mostra quantas horas por semana levariam você a chegar no prazo. Embaixo, três cenários (3 h, 4,5 h e 6 h por semana) mostram como as datas mudam.
- **Sinais:** se o seu acerto está subindo, estável ou caindo (últimas 2 semanas contra as 2 anteriores), qual habilidade está recebendo menos tempo do que o plano reserva, qual tema tem o menor acerto, quantas unidades você concluiu e o resultado da autoavaliação do mês.

**Como o cálculo funciona:**
1. Referência de horas acumuladas desde o zero, segundo as "guided learning hours" da Cambridge (aproximadas): A2 ≈ 200 h, B1 ≈ 375 h, B2 ≈ 550 h, C1 ≈ 750 h.
2. Ponto de partida: começo do A2 (200 h). Se você achar que já estava no meio ou no fim do A2, mude em **Onde eu estava quando comecei**, no próprio cartão.
3. Somo as horas que você estudou no app (incluindo o tempo lançado à mão), com um fator de qualidade entre 0,85 e 1,1 conforme o seu acerto nas últimas 4 semanas (com menos de 20 respostas, o fator é 1).
4. A autoavaliação do mês ajusta no máximo 10% da faixa do nível.
5. Ritmo: média real de horas por semana nos últimos 28 dias (ou desde o primeiro dia de estudo). Nas 2 primeiras semanas o ritmo real é misturado com a sua meta semanal: no começo pesa mais a meta e, a cada dia, pesa mais o real; a partir de 14 dias vale só o real. (Até a versão 1.6.0 o app usava só a meta nas 2 primeiras semanas, e a projeção saía otimista demais.)
6. As unidades confirmam o nível: se as horas já indicam B1 mas as unidades A2 não foram concluídas com 80%, o app avisa.

**Histórico de estudo** (mais abaixo na tela Progresso): total de horas desde o primeiro dia, dias com estudo, média por dia estudado, melhor dia, horas por semana (até 8 semanas) e os últimos 14 dias, um por um.

**Onde o histórico fica guardado:** no próprio iPhone, em duas cópias (localStorage e IndexedDB). Se uma for apagada, o app recupera pela outra ao abrir. O app também pede ao iOS para não apagar os dados quando faltar espaço. O tempo é gravado a cada 10 segundos e, além disso, na hora em que você sai do app. Isso não substitui o backup semanal: se o iPhone apagar os dados do app inteiro, só o arquivo de backup salva.

É uma estimativa para orientar o ritmo, não um certificado. Uma prova oficial ou o seu professor dão a palavra final.

---

## 10. Como a correção funciona

- Ignora maiúsculas, espaços a mais, vírgulas e a pontuação do fim.
- O apóstrofo curvo do teclado do iPhone (’) vale igual ao normal.
- Contrações valem igual à forma longa: `I'm` = `I am`, `didn't` = `did not`, `won't` = `will not`.
- **Grafia é cobrada letra por letra**, porque é o seu ponto fraco: `coffe` está errado.
- Quando você erra, a palavra errada fica em vermelho, a certa aparece em verde e embaixo vem o par "você escreveu → o certo".
- Os campos de resposta desligam a correção automática e a letra maiúscula automática do iPhone, para o teclado não corrigir por você.
- Cada erro na escrita guiada, na aula e no ditado vira um cartão novo no seu baralho (sem repetir cartões iguais).

## 11. Repetição espaçada

SM-2 simplificado, com os 4 botões:
- **Errei:** o cartão volta na mesma sessão, 3 cartões depois, e a facilidade dele cai.
- **Difícil:** intervalo um pouco maior que o anterior.
- **Bom:** 1 dia, depois 3 dias, depois o intervalo × facilidade (começa em 2,5).
- **Fácil:** pula mais longe e aumenta a facilidade.
- Máximo de 365 dias. Cada botão mostra o próximo intervalo antes de você tocar.
- Entram até 10 cartões novos por dia (muda em **Mais → Ajustes**).

---

## 12. Testes

Os testes ficam na pasta `tests/` e rodam com Node.js (grátis):

```
cd app
node --test tests/*.test.js
```

Resultado na entrega: **55 testes, 55 passaram, 0 falharam**. Eles conferem:
- **Repetição espaçada:** intervalos de cada botão, "Errei" volta no mesmo dia, facilidade mínima 1,3, máximo de 365 dias, ordem da fila e cartão errado voltando na sessão.
- **Correção digitada:** maiúsculas, pontuação final, apóstrofo do iPhone, contrações, vírgulas, verbo errado (drinked → drank), grafia (coffe → coffee), preposição errada, 3ª pessoa sem -s e respostas alternativas.
- **Backup:** exportar e importar devolve exatamente os mesmos dados, passando pelo armazenamento do aparelho; arquivos errados, de outra versão ou corrompidos dão mensagem clara.
- **Nível e previsão:** ponto de partida, ritmo real e pela meta, fator de qualidade, datas previstas, horas por semana necessárias quando está atrasado, cenários, limite da autoavaliação, tendência de acerto, habilidade e tema mais fracos.
- **Conteúdo e semana:** todos os JSON válidos, 150 cartões com os seus 6, os 8 vídeos com ID e exercícios, o ciclo de 5 dias, perder um dia não pune, sessões de 50 a 70 min, a regra dos 80% e o arquivo de lembretes.

---

## 13. Decisões que eu tomei (sempre a opção mais simples e grátis)

1. **localStorage** em vez de IndexedDB: mais simples e sobra espaço para anos de estudo.
2. **Sem framework:** JavaScript puro em módulos, sem etapa de build. Você edita um arquivo e envia.
3. **SM-2 simplificado** em vez de FSRS: é o algoritmo clássico do Anki e fácil de entender.
4. **A semana segue as sessões feitas, não o dia do calendário.** A semana começa na segunda. A 1ª sessão da semana é aula, a 2ª listening e assim por diante. Depois de 5, os outros dias são livres.
5. **Sessões de ~60 a 70 min** com um bloco de ditado ou de oração para chegar perto das 6 h semanais (5 sessões dão cerca de 5 h 30; o resto vem das revisões extras e do tempo manual).
6. **Sequência de dias:** até 2 dias sem estudar (os dias livres) não quebram a sequência. Conta como dia estudado quem fez pelo menos 1 minuto.
7. **Avisos pelo Calendário (.ics):** é o único jeito grátis e sem servidor de avisar no iPhone com o app fechado. Padrão: segunda a sexta, 7h, como você pediu.
8. **Vírgulas não são cobradas** na correção, e contrações valem igual à forma longa. A grafia das palavras continua sendo cobrada.
9. **Unidades depois do present perfect** (passado contínuo, comparativos, condicionais, voz passiva...) aparecem como "em breve" na tela Unidades, prontas para receber um pacote.
10. **Orações** na versão tradicional em inglês, que é de domínio público. Histórias de santos e perguntas são textos originais.
11. **Medalhas e XP** simples, sem ranking e sem cobrança.
12. **Tema claro como padrão**, porque você pediu um app branco. O modo escuro automático continua disponível em Ajustes.
13. **Arte sacra guardada dentro do app:** 14 imagens (cerca de 2,5 MB no total), redimensionadas para ficar leves no iPhone.

## 14. Limites conhecidos

- O iPhone pode apagar os dados se o app ficar semanas sem uso. Por isso o backup semanal.
- Os vídeos precisam de internet.
- O reconhecimento de voz depende do Safari; se não funcionar, digite.
- Se o mesmo app for usado em dois aparelhos, cada um tem os seus dados. Use o backup para levar de um para o outro.
