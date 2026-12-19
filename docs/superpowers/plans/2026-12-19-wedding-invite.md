# Весільне веб-запрошення: план реалізації

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Мета:** персональне запрошення з конвертом, формою відповіді й спільним фотоальбомом на GitHub Pages. Дані лежать у Google Таблиці пари.

**Архітектура:** статичний сайт (Vite + TypeScript, без фреймворку) на GitHub Pages звертається до веб-застосунку Apps Script, прив'язаного до таблиці. Поки гість дивиться на конверт, сторінка одним GET за токеном отримує дані гостя. Відповідь іде POST-запитом з `text/plain`. Альбом кладе стиснені в браузері фото в папку на Диску пари.

**Технології:**
- Vite, TypeScript, Vitest + jsdom;
- Google Apps Script (V8) через `@google/clasp` 3;
- GitHub Actions;
- browser-image-compression 2.0.2, justified-layout 4.1.0, PhotoSwipe 5.4.4.

**Спец:** `docs/superpowers/specs/2026-12-19-wedding-invite-design.md`. Макет: `docs/mockup/Main.dc.html` (конверт), `docs/mockup/Invite.dc.html` (сторінка). Розмітку, стилі й анімації переносимо з макета: інлайн-стилі стають класами, `{{…}}` стають значеннями, `sc-if` стає умовою.

**Де:** `/home/dlandiak/projects/wedding-invite`, гілка `main`, комітів ще немає. Push у `dmytro-landiak/wedding-invite` дозволено разом із затвердженням дизайну. `gh` і `clasp` запускати поза пісочницею.

## Global Constraints

- Vite `base: '/wedding-invite/'`. Посилання гостя має вигляд `https://dmytro-landiak.github.io/wedding-invite/?g=<token>`.
- Токен: «8 або більше випадкових символів `[A-Za-z0-9]`», не з імені. Генеруємо 10.
- У репозиторії немає таких даних:
  - даних гостей, адреси таблиці, телефону контактної особи, email;
  - посилання на банку, коду альбому.
  
  Є лише URL веб-застосунку Apps Script (`src/config.ts`). `.clasp.json` лежить у `.gitignore`.
- POST лише з `Content-Type: text/plain;charset=utf-8`.
- Текстові поля відповіді сервер обрізає до 300 символів.
- Мобільний спершу: макет 390 px, на ширших екранах колонка до 440 px.
- Палітра:
  - сторінка: фон `#F7F4EC`, картки `#FFFDF8`;
  - конверт `#66765A`, текст і кнопки `#3E4A33`, підписи `#5F6955`, печатка `#8A4B3A`;
  - дрес-код: `#D9CBB0`, `#A9B596`, `#6B7A4F`, `#A87F57`, `#8FA3A6`.
- Шрифти Google Fonts з кирилицею, `display=swap`: Cormorant Garamond (заголовки й імена), Jost (текст), Marck Script (звертання).
- Доступність:
  - справжні `<button>` і `<label>`;
  - контраст не нижче 4.5:1;
  - кнопки заввишки від 44 px.
- `prefers-reduced-motion: reduce`: без анімацій, лінії одразу намальовані, відлік не цокає щосекунди.
- Фото пари: WebP до 300 КБ, `srcset` 1x і 2x.
- Мова лише українська.
- Альбом:
  - лише зображення, у браузері стиснені до 2048 px по довгому боці (близько 0,5 МБ);
  - на сервер приходить JPEG до 1,5 МБ;
  - ліміти: 500 фото всього й 30 на гостя;
  - без відео.
- Тільки безкоштовне: GitHub Pages, Apps Script.
- Коміти: Conventional Commits.

## Review Focus

1. Текст гостя, що починається з `=`, `+`, `-` чи `@` (наприклад пісня «-Ой у лузі»), лягає в таблицю як текст, а не як формула. Тести в Task 2 і Task 3.
2. Пара змінила рядок гостя вже після його відповіді: прибрала учасника або зняла «житло». Форма не показує зайвого чекбокса, а сервер не записує імен, яких немає в рядку гостя. Тести в Task 2 і Task 8.
3. Месенджер додав до посилання хвіст (`?g=k7Qx9pLm.` чи `?g=k7Qx9pLm&fbclid=…`). Посилання однаково відкриває того самого гостя. Тест у Task 5.
4. Гість двічі натиснув «Підтвердити», або дві відповіді прийшли одночасно. У «Відповідях» лишається один рядок з останньою версією. Тести в Task 3 і Task 8.
5. Значення, які люди вписують руками: «Так», «так » з пробілом, `TRUE`, галочка; заголовки з іншим регістром чи іншим апострофом; порожні рядки посередині. Тест у Task 2.

---

### Task 1: Каркас проєкту й контент

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html` (заглушка), `.gitignore`
- Create: `src/config.ts`, `src/types.ts`, `src/content.ts`, `scripts/check-content.mjs`
- Test: `tests/check-content.test.ts`

**Interfaces:**
- Produces, `src/config.ts`:
  - `API_URL: string` (`''` до Task 10);
  - `SITE_URL = 'https://dmytro-landiak.github.io/wedding-invite/'`;
  - `TIME_ZONE = 'Europe/Kyiv'`;
  - `PLUS_ONE_LABEL = 'Супутник(ця)'`;
  - `DRINKS = ['Біле вино', 'Червоне вино', 'Ігристе', 'Міцне', 'Безалкогольне'] as const`.
- Produces, `src/types.ts`:
  ```ts
  interface Guest { envelopeName: string; salutation: string; name: string; participants: string[];
    plusOne: boolean; kids: boolean; stay: boolean; task: string }
  interface Answer { attending: 'yes' | 'no' | ''; who: string[]; plusOneName: string;
    kidsCount: number | null; kidsAges: string; transfer: 'yes' | 'no' | ''; drinks: string[];
    food: string; songs: [string, string, string]; cottage: 'yes' | 'booked' | 'no' | ''; wishes: string }
  interface Contact { name: string; phone: string; jarUrl: string; albumOpen: string /* 'YYYY-MM-DD' | '' */ }
  interface GuestResponse { guest: Guest; answer: Answer | null; contact: Contact }
  interface Photo { id: string; w: number; h: number; time: string }
  interface Content { couple: { groom: string; bride: string; initials: string }; start: string /* ISO з поясом */;
    dateLabel: string; region: string;
    venue: { name: string; address: string; mapUrl: string; howToGet: string[] };
    program: { icon: 'heart' | 'rings' | 'dinner' | 'music'; title: string; time: string }[];
    dressCode: { intro: string; swatches: { name: string; hex: string }[]; tips: string[] };
    stay: { text: string; price: string; phone: string }; kids: string; gifts: string;
    rsvpDeadline: string; notFound: string; fallbackError: string }
  ```
- Produces, `src/content.ts`: `CONTENT: Content`.
  - Тексти беруться з макета, заглушки лишаються в квадратних дужках, як у макеті.
  - `start: '2027-08-21T15:00:00+03:00'`, поки немає справжньої дати.
  - `notFound`: «Запрошення не знайдено. Перевірте посилання або напишіть тому, хто його надіслав».
  - `fallbackError`: «Не вдалося завантажити запрошення. Перевірте інтернет і спробуйте ще раз або напишіть нам у месенджер.»
- Produces, `scripts/check-content.mjs`: `export function findPlaceholders(text: string): string[]`. Запуск `npm run check:content` перевіряє `src/content.ts`, друкує знайдені заглушки й завершується з кодом 1.

- [ ] **Step 1: Закомітити документи, що вже лежать у `docs/`**

```bash
git add docs && git commit -m "docs: add wedding invite design, plan and mockup"
```

- [ ] **Step 2: Створити каркас**
  - devDependencies: `vite typescript vitest jsdom`.
  - Скрипти:
    - `dev`;
    - `build` = `tsc --noEmit && vite build`;
    - `test` = `vitest run`;
    - `check:content` = `node scripts/check-content.mjs src/content.ts`.
  - `vite.config.ts`: `base: '/wedding-invite/'`, `test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] }`.
  - `tsconfig`: `strict`, `moduleResolution: 'bundler'`.
  - `.gitignore`: `node_modules`, `dist`, `.clasp.json`, `photos-src/`, `album-qr.svg`.

- [ ] **Step 3: Написати тест, що падає**

```ts
test('findPlaceholders lists bracketed stubs', () => {
  expect(findPlaceholders('Дата: [дата], збір о [00:00]')).toEqual(['[дата]', '[00:00]']);
  expect(findPlaceholders('Дмитро & Олена')).toEqual([]);
});
```

- [ ] **Step 4: Запустити** `npx vitest run tests/check-content.test.ts`. Очікувано FAIL: модуля ще немає.
- [ ] **Step 5: Реалізувати `findPlaceholders`** через регулярний вираз `/\[[^\]\n]+\]/g`, разом з CLI-обгорткою.
- [ ] **Step 6: Перевірити.** Запустити `npm test && npm run build`. Очікувано: тести PASS, з'являється `dist/index.html`.
- [ ] **Step 7: Закомітити.** Повідомлення: `chore: scaffold vite project with content config`.

---

### Task 2: Apps Script — схема таблиці й розбір рядків

**Files:**
- Create: `apps-script/appsscript.json`, `apps-script/Sheets.js`, `apps-script/Answers.js`
- Create: `tests/apps-script/harness.ts`
- Test: `tests/apps-script/answers.test.ts`

**Interfaces:**
- Produces, глобальні імена Apps Script:
  - `SHEETS_ = { guests: 'Гості', answers: 'Відповіді', playlist: 'Плейлист', photos: 'Фото', settings: 'Налаштування' }`.
  - `GUEST_HEADERS_ = ['token', 'для конверта', 'звертання', "ім'я", 'учасники', 'діти', 'житло', 'прохання', 'посилання']`.
  - `ANSWER_HEADERS_ = ['token', "ім'я", 'будуть', 'хто прийде', "ім'я супутника", 'кількість дітей', 'вік дітей', 'трансфер', 'напої', 'харчування', 'пісня 1', 'пісня 2', 'пісня 3', 'будиночок', 'побажання', 'оновлено']`.
  - `PHOTO_HEADERS_ = ['час', 'token', "ім'я гостя", 'назва файла', 'id файла', 'w', 'h']`.
  - `SETTINGS_KEYS_`: `contactName` «Контакт: ім'я», `contactPhone` «Контакт: телефон», `notifyEmail` «Email для сповіщень», `jarUrl` «Банка monobank», `albumOpen` «Альбом відкривається», `photoLimitTotal` «Ліміт фото всього», `photoLimitGuest` «Ліміт фото на гостя», `albumCode` «Код альбому».
  - `PLUS_ONE_LABEL_ = 'Супутник(ця)'` і `DRINKS_`: ті самі значення, що в `src/config.ts`.
  - `now_(): Date`. Тести його підміняють.
  - `headerIndex_(headers: any[]): Object<string, number>`. Обрізає пробіли, зводить до нижнього регістру, а `’` і `ʼ` замінює на `'`.
  - `readTable_(sheet): { idx, rows: any[][], rowNumbers: number[] }`. Пропускає повністю порожні рядки.
  - `isYes_(v): boolean`. Значення `true`, «так», `yes`, `true`, `1`, `x`, `✓` дають true; регістр і пробіли не важать.
  - `parseGuestRow_(row, idx): Guest`. `+1` в «учасниках» дає `plusOne: true` і не потрапляє до `participants`.
  - `findGuest_(token): { guest: Guest, row: number } | null`. Якщо токен не відповідає `^[A-Za-z0-9]{8,}$`, повертає `null`.
  - `readSettings_(): { contactName, contactPhone, notifyEmail, jarUrl, albumOpen: string, photoLimitTotal: number, photoLimitGuest: number, albumCode }`. Дату повертає як `'yyyy-MM-dd'` за Києвом. Порожні ліміти означають 500 і 30.
  - `sanitizeAnswer_(raw, guest): Answer | null`:
    - повертає `null`, якщо `attending` не 'yes' і не 'no';
    - у `who` лишає лише учасників гостя (і `PLUS_ONE_LABEL_`, якщо в гостя є +1), у `drinks` лише значення з `DRINKS_`, пісень не більше трьох;
    - текстові поля обрізає до 300 символів;
    - поля про дітей очищає без `guest.kids`, будиночок без `guest.stay`;
    - якщо `attending: 'no'`, очищає все, крім `wishes`.
  - `safeCell_(v: string): string`. Додає `'` спереду, якщо текст починається з `=`, `+`, `-` чи `@`.
  - `answerToRow_(a: Answer, guest: Guest, now: Date): any[]`:
    - порядок полів як в `ANSWER_HEADERS_`, текстові поля проходять через `safeCell_`;
    - так/ні пише як «так» / «ні», будиночок як «так» / «вже забронювали» / «ні»;
    - списки з'єднує через `", "`.
  - `rowToAnswer_(row, idx): Answer`. Зворотне до `answerToRow_`.
- Produces, `tests/apps-script/harness.ts`:
  - `loadGas(opts?: { now?: Date }): Gas`. Завантажує всі `apps-script/*.js` за абеткою в `vm`-контекст із підробками.
  - `Gas = { ctx, ss, mail: {to, subject, body}[], lock: { waits, releases }, props: Map, ui: { menus } }`.
  - `ss.seed(name, rows): FakeSheet`.
  - `FakeSheet` має `data: any[][]`, `formulaWrites: string[]` і `formulas: Map<string, string>`. Його поведінка:
    - рядок із `'` спереду зберігає без нього;
    - рядок, що починається з `=` і записаний через `setValues`, `setValue` чи `appendRow`, потрапляє у `formulaWrites`;
    - `setFormula` пише у `formulas`.
  - `out(textOutput): any` повертає розібраний JSON.
  - Підробки сервісів: `SpreadsheetApp` з `getUi`, `LockService`, `MailApp`, `PropertiesService`, `ContentService`, `Session`. `Utilities` підробляє `getUuid`, `computeDigest`, `base64Decode`, `newBlob` і `formatDate` (київський час, шаблони `yyyy-MM-dd` та `yyyyMMdd-HHmmss`). `DriveApp` додасть Task 11.
- `appsscript.json`:
  ```json
  { "timeZone": "Europe/Kyiv", "runtimeVersion": "V8", "exceptionLogging": "STACKDRIVER",
    "webapp": { "executeAs": "USER_DEPLOYING", "access": "ANYONE_ANONYMOUS" },
    "oauthScopes": ["https://www.googleapis.com/auth/spreadsheets.currentonly",
      "https://www.googleapis.com/auth/script.container.ui", "https://www.googleapis.com/auth/script.send_mail",
      "https://www.googleapis.com/auth/drive"] }
  ```

- [ ] **Step 1: Написати тести, що падають.** Нижче частина з них:

```ts
test('parseGuestRow_ reads human flags and +1', () => {
  const idx = gas.ctx.headerIndex_([' Token ', 'Для конверта', 'звертання', 'ІМ’Я', 'учасники', 'діти', 'житло', 'прохання']);
  expect(gas.ctx.parseGuestRow_(['k7Qx9pLm', 'Влада', 'Любий', 'Влад', 'Влад, +1', 'ні', 'Так ', ''], idx)).toEqual(
    { envelopeName: 'Влада', salutation: 'Любий', name: 'Влад', participants: ['Влад'], plusOne: true, kids: false, stay: true, task: '' });
});
test('isYes_ accepts variants', () => {
  for (const v of ['так', 'Так ', 'TRUE', true, 'yes', '1']) expect(gas.ctx.isYes_(v)).toBe(true);
  for (const v of ['ні', '', false, 'no', null]) expect(gas.ctx.isYes_(v)).toBe(false);
});
test('readTable_ skips blank rows in the middle', /* три рядки, середній порожній → 2 rows, rowNumbers [2, 4] */);
test('sanitizeAnswer_ drops what the guest row does not allow', () => {
  const g = { participants: ['Олег', 'Марія'], plusOne: false, kids: false, stay: false };
  const a = gas.ctx.sanitizeAnswer_({ attending: 'yes', who: ['Олег', 'Чужий', 'Супутник(ця)'], plusOneName: 'X',
    kidsCount: 2, kidsAges: '3', cottage: 'yes', transfer: 'yes', drinks: ['Ігристе', 'Пиво'], food: '',
    songs: ['a', 'b', 'c', 'd'], wishes: 'x'.repeat(400) }, g);
  expect(a.who).toEqual(['Олег']); expect(a.plusOneName).toBe(''); expect(a.kidsCount).toBeNull();
  expect(a.cottage).toBe(''); expect(a.drinks).toEqual(['Ігристе']); expect(a.songs).toEqual(['a', 'b', 'c']);
  expect(a.wishes).toHaveLength(300);
});
test('sanitizeAnswer_ rejects missing attending and clears all but wishes on "no"', ...);
test('answerToRow_ / rowToAnswer_ round-trip', ...);
test('answerToRow_ guards formula-like text', () => {
  const row = gas.ctx.answerToRow_({ ...answer, songs: ['-Ой у лузі', '=HYPERLINK("x")', '@me'] }, guest, now);
  expect(row.slice(10, 13)).toEqual(["'-Ой у лузі", `'=HYPERLINK("x")`, "'@me"]);
});
```

- [ ] **Step 2: Запустити** `npx vitest run tests/apps-script/answers.test.ts`. Очікувано FAIL: функцій ще немає.
- [ ] **Step 3: Реалізувати.** Спершу `harness.ts`, потім `Sheets.js` і `Answers.js` з інтерфейсами вище.
- [ ] **Step 4: Запустити той самий тест.** Очікувано PASS.
- [ ] **Step 5: Закомітити.** Повідомлення: `feat(apps-script): add sheet schema and answer parsing`.

---

### Task 3: Apps Script — API гостя й відповіді

**Files:**
- Create: `apps-script/Api.js`, `apps-script/Notify.js`
- Test: `tests/apps-script/api.test.ts`

**Interfaces:**
- Consumes: усе з Task 2.
- Produces:
  - `doGet(e)`: параметр `e.parameter.g` веде до `handleGuest_`. Гілку `album` додасть Task 11.
  - `doPost(e)`: тіло з `e.postData.contents`, `action: 'answer'` веде до `handleAnswer_`. Нерозібраний JSON чи невідома дія дають `{error: 'bad_request'}`.
  - `json_(obj)`: `ContentService` з типом JSON.
  - `handleGuest_(token)`: повертає `{guest, answer: Answer | null, contact: {name, phone, jarUrl, albumOpen}}` або `{error: 'not_found'}`.
  - `handleAnswer_({g, answer})`:
    - повертає `{ok: true}`, `{error: 'not_found'}` (нічого не пише) або `{error: 'bad_request'}` (якщо `sanitizeAnswer_` повернув `null`);
    - запис іде під `LockService.getScriptLock().waitLock(10000)`, `releaseLock` викликається у `finally`;
    - рядок шукається за токеном і перезаписується, а якщо його немає, додається новий.
  - `notify_(guest, answer, isUpdate)`:
    - якщо email у «Налаштуваннях» заповнено, надсилає лист через `MailApp.sendEmail`;
    - тема: `Відповідь на запрошення: <ім'я> — будуть` чи `… — не зможуть`, з позначкою «(змінено)», якщо відповідь не перша;
    - помилку пошти ковтає, на відповідь гостю вона не впливає.

- [ ] **Step 1: Написати тести, що падають:**
  - `GET unknown, short and empty token → not_found`: варіанти `zzzzzzzz`, `abc`, `''`. Рядок з порожнім токеном теж не знаходиться.
  - `GET known token returns only that guest`: є `guest` і `contact`, `answer` дорівнює `null`, а в JSON-рядку немає імені другого гостя.
  - `POST answer writes one row, second POST overwrites it`. Після двох відповідей з тим самим токеном у «Відповідях» один рядок з даними, з останніми значеннями, і `оновлено` має тип Date.
  - `POST unknown token → not_found and writes nothing`.
  - `POST formula-like song is stored as text`. Після запису `formulaWrites` порожній, а значення в клітинці `=HYPERLINK("x")`.
  - `POST invalid JSON → bad_request`.
  - `lock released when write throws`. Підроблений аркуш кидає помилку, але `lock.releases === lock.waits`.
  - `notify: email set → one mail with name and "будуть"; empty → none; MailApp throws → {ok: true}`.
- [ ] **Step 2: Запустити** `npx vitest run tests/apps-script/api.test.ts`. Очікувано FAIL.
- [ ] **Step 3: Реалізувати `Api.js` і `Notify.js`.**
- [ ] **Step 4: Запустити** той самий тест. Очікувано PASS.
- [ ] **Step 5: Закомітити.** Повідомлення: `feat(apps-script): serve guest data and store answers`.

---

### Task 4: Apps Script — меню «Запрошення»

**Files:**
- Create: `apps-script/Menu.js`
- Test: `tests/apps-script/menu.test.ts`

**Interfaces:**
- Produces:
  - `onOpen()`: меню «Запрошення» з пунктами «Створити посилання» (`generateLinks`) і «Налаштувати» (`setup`).
  - `setup()`. Повторний запуск нічого не дублює.
    - Створює аркуші, яких бракує, із заголовками й закріпленим першим рядком.
    - «Налаштування» отримує колонки «Параметр» і «Значення», у них 8 ключів з `SETTINGS_KEYS_`, ліміти 500 і 30, `Код альбому = makeToken_(8)`.
    - «Плейлист» отримує заголовок «Пісня» в A1, а в A2 через `setFormula` пишеться `PLAYLIST_FORMULA_`.
    - Якщо «Гості» порожні, додає рядок «Тестовий гість» (для конверта «Тестового гостя», звертання «Любий», учасники «Тест, +1», діти «так», житло «так») і викликає `generateLinks()`.
    - Викликає `DriveApp.getRootFolder()` і `MailApp.getRemainingDailyQuota()`, щоб Google одразу спитав згоду на всі дозволи.
  - `generateLinks(): number`:
    - рядкам з іменем і без токена ставить `makeToken_(10)`, унікальний по аркушу;
    - кожному рядку з токеном пише в «посилання» адресу `SITE_URL_ + '?g=' + token`;
    - повертає кількість нових токенів.
  - `makeToken_(len): string`: символи `[A-Za-z0-9]` з байтів `Utilities.computeDigest(SHA_256, Utilities.getUuid())`.
  - `SITE_URL_ = 'https://dmytro-landiak.github.io/wedding-invite/'`.
  - `PLAYLIST_FORMULA_ = '=IFERROR(UNIQUE(FILTER(FLATTEN(\'Відповіді\'!K2:M),FLATTEN(\'Відповіді\'!K2:M)<>"")),"")'`.

- [ ] **Step 1: Написати тести, що падають:**
  - `setup creates five sheets with exact headers`;
  - `setup is idempotent` (рядки не подвоюються);
  - `settings get limits 500/30 and an 8-char album code`;
  - `playlist A2 formula equals PLAYLIST_FORMULA_`;
  - `generateLinks fills only empty tokens of named rows`: усі токени відповідають `/^[A-Za-z0-9]{10}$/`, на 200 рядках немає повторів, наявний токен не змінюється, посилання точне;
  - `onOpen registers both menu items`.
- [ ] **Step 2: Запустити** `npx vitest run tests/apps-script/menu.test.ts`. Очікувано FAIL.
- [ ] **Step 3: Реалізувати `Menu.js`.**
- [ ] **Step 4: Запустити** той самий тест. Очікувано PASS.
- [ ] **Step 5: Закомітити.** Повідомлення: `feat(apps-script): add setup and link generation menu`.

---

### Task 5: Клієнт API

**Files:**
- Create: `src/api.ts`
- Test: `tests/api.test.ts`

**Interfaces:**
- Consumes: `API_URL` і типи з Task 1. Формат відповідей описано в Task 3.
- Produces:
  - `parseToken(search: string): string | null`. Бере параметр `g`, відкидає кінцеві символи поза `[A-Za-z0-9]` і повертає `null`, якщо результат не відповідає `^[A-Za-z0-9]{8,}$`.
  - `type GuestResult = { status: 'ok'; data: GuestResponse } | { status: 'not_found' } | { status: 'error' }`.
  - `fetchGuest(token: string, opts?: { retries?: number; delayMs?: number; timeoutMs?: number }): Promise<GuestResult>`:
    - за замовчуванням 2 повтори, пауза `delayMs` 1000, помножена на номер спроби, тайм-аут 10000 через `AbortController`;
    - `not_found` не повторюється.
  - `submitAnswer(token: string, answer: Answer): Promise<'ok' | 'not_found' | 'error'>`. Спроби такі самі.
  - `postJson<T>(body: object): Promise<T>`: `fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })`.

- [ ] **Step 1: Написати тести, що падають** (`fetch` підміняється через `vi.stubGlobal`):

```ts
test.each([['?g=k7Qx9pLm', 'k7Qx9pLm'], ['?g=k7Qx9pLm.', 'k7Qx9pLm'], ['?g=k7Qx9pLm%20', 'k7Qx9pLm'],
  ['?g=k7Qx9pLm&fbclid=abc', 'k7Qx9pLm'], ['?g=abc', null], ['', null], ['?g=%3Cscript%3E', null]])('parseToken(%s)', (s, t) =>
  expect(parseToken(s)).toBe(t));
test('not_found is not retried', /* fetch викликано 1 раз */);
test('two network failures then ok → ok after 3 calls', /* delayMs: 0 */);
test('three failures → error', ...);
test('submitAnswer posts text/plain JSON', async () => {
  await submitAnswer('k7Qx9pLm', answer);
  const [, init] = fetchMock.mock.calls[0];
  expect(init.headers['Content-Type']).toBe('text/plain;charset=utf-8');
  expect(JSON.parse(init.body)).toEqual({ action: 'answer', g: 'k7Qx9pLm', answer });
});
```

- [ ] **Step 2: Запустити** `npx vitest run tests/api.test.ts`. Очікувано FAIL.
- [ ] **Step 3: Реалізувати `src/api.ts`.**
- [ ] **Step 4: Запустити** той самий тест. Очікувано PASS.
- [ ] **Step 5: Закомітити.** Повідомлення: `feat: add api client with token parsing and retries`.

---

### Task 6: Конверт

**Files:**
- Create: `src/envelope.ts`, `src/styles/base.css`, `src/styles/envelope.css`
- Modify: `index.html` (розмітка конверта з `docs/mockup/Main.dc.html`)
- Test: `tests/envelope.test.ts`

**Interfaces:**
- Produces:
  - `type EnvData = 'loading' | 'ready' | 'not_found' | 'error'`;
  - `type EnvPhase = 'closed' | 'opening' | 'paused' | 'open'`;
  - `interface EnvState { phase: EnvPhase; data: EnvData }`;
  - `type EnvEvent = { type: 'tap' } | { type: 'half' } | { type: 'end' } | { type: 'data'; data: 'ready' | 'not_found' | 'error' }`;
  - `envReducer(s: EnvState, e: EnvEvent): EnvState`;
  - `mountEnvelope(root: HTMLElement, opts: { reducedMotion: boolean; durationMs?: number; onTap?: () => void }): EnvelopeController`, де `durationMs` за замовчуванням 1850;
  - `interface EnvelopeController { showGuest(envelopeName: string): void; showNotFound(text: string): void; showError(text: string): void; opened: Promise<void> }`.
- Поведінка:
  - Подія `half` настає на `durationMs × 0.5`. Після паузи анімація доходить до кінця за решту половини.
  - Класи на `root`: `is-loading` (смужка на місці імені), `is-opening`, `is-paused` (лист напіввисунутий і мерехтить), `is-open`.
  - Підпис на конверті «Для <envelopeName>», печатка «Д&О», підказка «Торкніться, щоб відкрити».
  - Кнопка конверта — `<button aria-label="Відкрити запрошення">`.
  - `onTap` викликається під час торкання, щоб main почав довантажувати фото.

- [ ] **Step 1: Написати тести, що падають.** Таблиця переходів:

```ts
test.each([
  ['closed', 'loading', { type: 'tap' }, 'opening', 'loading'],
  ['closed', 'not_found', { type: 'tap' }, 'closed', 'not_found'],
  ['closed', 'error', { type: 'tap' }, 'closed', 'error'],
  ['opening', 'loading', { type: 'half' }, 'paused', 'loading'],
  ['opening', 'ready', { type: 'half' }, 'opening', 'ready'],
  ['opening', 'loading', { type: 'end' }, 'paused', 'loading'],
  ['paused', 'loading', { type: 'data', data: 'ready' }, 'opening', 'ready'],
  ['paused', 'loading', { type: 'data', data: 'not_found' }, 'closed', 'not_found'],
  ['paused', 'loading', { type: 'data', data: 'error' }, 'closed', 'error'],
  ['opening', 'ready', { type: 'end' }, 'open', 'ready'],
  ['open', 'ready', { type: 'tap' }, 'open', 'ready'],
])('%s/%s + %o → %s/%s', ...);
```

  DOM-тести використовують фальшиві таймери:
  - `showGuest` показує «Для Олега та Марії» і знімає `is-loading`;
  - торкання до приходу даних: після 925 мс з'являється `is-paused`, після `showGuest` анімація йде далі, а `opened` завершується ще через 925 мс;
  - якщо `reducedMotion` увімкнено й дані вже є, `opened` завершується одразу після торкання, без таймерів;
  - `showNotFound` показує текст, торкання нічого не відкриває, а імені на конверті немає.
- [ ] **Step 2: Запустити** `npx vitest run tests/envelope.test.ts`. Очікувано FAIL.
- [ ] **Step 3: Реалізувати.**
  - Reducer і контролер.
  - CSS-класи `.scene`, `.back`, `.letter`, `.front`, `.flap`, `.seal`, `.fade` і правила відкриття перенести з макета в `envelope.css`.
  - `base.css`: CSS-змінні палітри, шрифти, колонка до 440 px.
- [ ] **Step 4: Запустити** той самий тест. Очікувано PASS.
- [ ] **Step 5: Закомітити.** Повідомлення: `feat: add envelope screen with opening animation`.

---

### Task 7: Сторінка запрошення

**Files:**
- Create: `src/invite/render.ts`, `src/invite/time.ts`, `src/invite/ics.ts`, `src/styles/invite.css`
- Create: `scripts/photos.mjs`, `scripts/placeholder-couple.svg`, `public/img/` (згенеровані заглушки)
- Test: `tests/render.test.ts`, `tests/time.test.ts`, `tests/ics.test.ts`

**Interfaces:**
- Consumes: `Content`, `GuestResponse`, `TIME_ZONE`.
- Produces, `time.ts`:
  - `kyivDate(d: Date): string` повертає `'YYYY-MM-DD'`;
  - `countdownParts(target: Date, now: Date): { days; hours; minutes; seconds } | null` (`null`, якщо `now >= target`);
  - `calendarStrip(start: string): { prev: Day; day: Day & { month: string }; next: Day }`, де `Day = { wd: string; d: number }`:
    - дні тижня: `['нд','пн','вт','ср','чт','пт','сб']`;
    - місяці в родовому відмінку;
    - усе за київським часом;
  - `startCountdown(root: HTMLElement, target: Date, reducedMotion: boolean): () => void`:
    - оновлює `[data-cd="d|h|m|s"]` раз на 1000 мс, а з `reducedMotion` раз на 60000 мс;
    - коли `null`, показує «Свято вже почалося!».
- Produces, `ics.ts`:
  - `buildIcs(c: Content): string`:
    - рядки через CRLF, `DTSTART` в UTC;
    - `DTEND` на 8 годин пізніше;
    - `SUMMARY:Весілля Дмитра й Олени`;
    - `LOCATION` з назвою й адресою, де `,`, `;` і `\n` екрановано;
  - `icsHref(c: Content): string` повертає `'data:text/calendar;charset=utf-8,' + encodeURIComponent(…)`.
- Produces, `render.ts`:
  - `esc(s: string): string`;
  - `albumState(albumOpen: string, now: Date): 'soon' | 'open'`;
  - `renderInvite(c: Content, d: GuestResponse, token: string, now: Date): string`:
    - блоки 1–14 зі спеки в тому самому порядку;
    - блоки `[data-block="stay|kids|task"]` є в розмітці лише за прапорцями гостя;
    - кнопка «Поповнити банку» є, лише коли є `jarUrl`;
    - секція 04 містить `<div id="rsvp"></div>`;
    - кнопка «Додати в календар» має `href=icsHref(c)` і `download="vesillia-dmytra-y-oleny.ics"`;
    - футер показує посилання `tel:`, коли є телефон, і підпис «З любов'ю, Дмитро & Олена»;
    - заголовки, абзаци, картки й пункти програми мають клас `rv`, а SVG-лінії атрибут `data-draw`.
  - Фото пари: `<img src srcset="…couple-800.webp 1x, …couple-1600.webp 2x" fetchpriority="high">`, шлях будується через `import.meta.env.BASE_URL`.
- Produces, `scripts/photos.mjs`: `node scripts/photos.mjs <input>` бере вхідний файл через `sharp` (devDependency) і робить:
  - `public/img/couple-800.webp` і `couple-1600.webp` до 300 КБ: якість починається з 80 і знижується на 5, доки файл не влізе;
  - `public/img/og.jpg` розміром 1200×630.

- [ ] **Step 1: Написати тести, що падають:**

```ts
test('countdownParts', () => {
  expect(countdownParts(new Date('2027-08-21T15:00:00+03:00'), new Date('2027-08-20T13:59:30+03:00')))
    .toEqual({ days: 1, hours: 1, minutes: 0, seconds: 30 });
  expect(countdownParts(new Date('2027-08-21T15:00:00+03:00'), new Date('2027-08-21T15:00:00+03:00'))).toBeNull();
});
test('calendarStrip', () => {
  expect(calendarStrip('2027-08-21T15:00:00+03:00')).toEqual(
    { prev: { wd: 'пт', d: 20 }, day: { wd: 'сб', d: 21, month: 'серпня' }, next: { wd: 'нд', d: 22 } });
  expect(calendarStrip('2027-08-31T15:00:00+03:00').next).toEqual({ wd: 'ср', d: 1 });
});
test('kyivDate crosses midnight', () => expect(kyivDate(new Date('2027-08-20T22:30:00Z'))).toBe('2027-08-21'));
test('buildIcs', () => {
  const ics = buildIcs(CONTENT);
  expect(ics).toContain('DTSTART:20270821T120000Z'); expect(ics).toContain('DTEND:20270821T200000Z');
  expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR'); expect(ics).toMatch(/LOCATION:.*\\,/);
});
```

  Тести `render`:
  - є «Любі» й «Олег та Марія»;
  - коли `stay` чи `kids` дорівнює `false`, відповідного `[data-block]` немає, а коли `true`, він є;
  - `task: '<b>x</b>'` виводиться як `&lt;b&gt;x&lt;/b&gt;`;
  - без `jarUrl` немає кнопки банки;
  - якщо `albumOpen` дорівнює `''` або дата ще не настала, є «Альбом відкриється в день весілля»;
  - у день відкриття є посилання `album/?g=k7Qx9pLm` і `album/?g=k7Qx9pLm#add`.
- [ ] **Step 2: Запустити** `npx vitest run tests/render.test.ts tests/time.test.ts tests/ics.test.ts`. Очікувано FAIL.
- [ ] **Step 3: Реалізувати модулі.** Розмітку й стилі секцій перенести з `docs/mockup/Invite.dc.html`, разом з календарем, петлею, програмою-лінією й шатром.
- [ ] **Step 4: Згенерувати заглушки фото.** Встановити `sharp` і запустити `node scripts/photos.mjs scripts/placeholder-couple.svg`, а потім `ls -l public/img`. Очікувано: три файли, обидва WebP до 300 КБ.
- [ ] **Step 5: Запустити** тести з Step 2. Очікувано PASS.
- [ ] **Step 6: Закомітити.** Повідомлення: `feat: render invitation sections, countdown and calendar file`.

---

### Task 8: Форма відповіді

**Files:**
- Create: `src/invite/form.ts`
- Modify: `src/styles/invite.css`
- Test: `tests/form.test.ts`

**Interfaces:**
- Consumes: `Guest`, `Answer`, `Content`, `PLUS_ONE_LABEL`, `DRINKS`.
- Produces:
  - `renderForm(g: Guest, c: Content): string`:
    - імена полів: `attending`, `who`, `plusOneName`, `kidsCount`, `kidsAges`, `transfer`, `drinks`, `food`, `song1`–`song3`, `cottage`, `wishes`;
    - поля дітей є, лише коли `g.kids`; будиночок, лише коли `g.stay`;
    - поля, які потрібні лише за «Так», лежать у `.if-yes`.
  - Підписи такі:
    - «Будете на святі?» з варіантами Так / Ні;
    - «Хто прийде»;
    - «Діти: скільки й вік»;
    - «Потрібен трансфер?» з варіантами Так / «Ні, доберемось самі»;
    - «Що ви п'єте?»;
    - «Особливості в харчуванні»;
    - «Пісні, під які ви точно підете танцювати»;
    - «Плануєте бронювати будиночок?» з варіантами Так / Вже забронювали / Ні;
    - «Побажання або питання до нас»;
    - «Відповідь чекаємо до {c.rsvpDeadline}» і кнопка «Підтвердити».
  - `readForm(form: HTMLFormElement, g: Guest): Answer`.
  - `fillForm(form: HTMLFormElement, a: Answer): void`. Імена, яких немає у формі, пропускає.
  - `validateAnswer(a: Answer): string | null`. Повертає «Оберіть, будь ласка, «Так» чи «Ні»» або «Позначте, хто прийде», коли вибрано «Так», але порожнє `who`.
  - `mountForm(root: HTMLElement, g: Guest, c: Content, initial: Answer | null, submit: (a: Answer) => Promise<'ok' | 'not_found' | 'error'>): void`:
    - під час надсилання кнопка вимкнена й показує «Надсилаємо…»;
    - після `ok` з'являються «Дякуємо!» і кнопка «Змінити відповідь»;
    - після `error` або `not_found` з'являється «Не вдалося надіслати. Спробуйте ще раз за хвилину.», а значення лишаються у формі.

- [ ] **Step 1: Написати тести, що падають:**
  - гість без дітей і житла не має полів `kidsCount` і `cottage`;
  - гість з `+1` має чекбокс `value="Супутник(ця)"` і поле `plusOneName`;
  - напоїв рівно 5, як у `DRINKS`;
  - кожен `input`, `textarea` і `select` має `<label>`: через `for` або як обгортку;
  - `readForm(fillForm(a))` повертає те саме `a`;
  - `fillForm` з `who: ['Олег', 'Видалений']` ставить галочку лише для «Олег» і не падає;
  - «Ні» ставить `hidden` на `.if-yes`, а `readForm` повертає порожні `who`, `drinks` і `songs`;
  - обидва тексти `validateAnswer`;
  - `mountForm`: друге натискання, поки запит іде, не викликає `submit` ще раз, і кнопка показує «Надсилаємо…»;
  - `mountForm`: після `ok` видно «Дякуємо!», а «Змінити відповідь» показує заповнену форму;
  - `mountForm`: після `error` видно повідомлення, а значення у формі ті самі;
  - `initial` заповнює форму одразу.
- [ ] **Step 2: Запустити** `npx vitest run tests/form.test.ts`. Очікувано FAIL.
- [ ] **Step 3: Реалізувати `form.ts`** і стилі з макета.
- [ ] **Step 4: Запустити** той самий тест. Очікувано PASS.
- [ ] **Step 5: Закомітити.** Повідомлення: `feat: add rsvp form with prefill and edit`.

---

### Task 9: Поява секцій і малювання ліній

**Files:**
- Create: `src/reveal.ts`, `src/styles/reveal.css`
- Test: `tests/reveal.test.ts`

**Interfaces:**
- Consumes: класи `rv` та атрибути `data-draw`, які ставить Task 7.
- Produces:
  - `scrollProgress(top: number, height: number, vh: number): number`. Формула: `clamp((0.9·vh − top) / (height + 0.3·vh), 0, 1)`. Дає 0, коли верх елемента на 90 % висоти екрана, і 1, коли низ на 60 %.
  - `initReveal(root: HTMLElement, opts: { reducedMotion: boolean }): () => void`:
    - `.rv` отримує `.rv-in`, коли входить в екран: `IntersectionObserver`, `threshold: 0.15`, `rootMargin: '0px 0px -8% 0px'`. Після цього `unobserve`;
    - кожен `[data-draw]` на scroll і resize через `requestAnimationFrame` ставить своїм `path` `style.strokeDashoffset = 1 − p`, а `.prog-leaf` отримує `offsetDistance = p·100 %`;
    - якщо `CSS.supports('offset-path', "path('M0 0')")` дає false, листочок ховається;
    - `img[loading="lazy"]` після завантаження отримує `.is-loaded`;
    - з `reducedMotion` усі елементи одразу отримують `.rv-in`, лінії мають offset 0, обробники не вішаються.
  - CSS:
    - стилі `.rv` діють лише під `html.js`, щоб без JS текст був видимий;
    - початковий стан `.rv`: `opacity: 0; transform: translateY(28px); filter: blur(6px)`, перехід 0,9 с;
    - `.rv-in` скидає ці властивості;
    - `path` має `stroke-dasharray: 1`.

- [ ] **Step 1: Написати тести, що падають:**

```ts
test('scrollProgress', () => {
  expect(scrollProgress(900, 200, 1000)).toBe(0); expect(scrollProgress(650, 200, 1000)).toBe(0.5);
  expect(scrollProgress(400, 200, 1000)).toBe(1); expect(scrollProgress(1200, 200, 1000)).toBe(0);
  expect(scrollProgress(-500, 200, 1000)).toBe(1);
});
```

  Тести `initReveal`:
  - з підробленим `IntersectionObserver` подія `isIntersecting` додає `.rv-in` і викликає `unobserve`;
  - з `reducedMotion` усі `.rv` мають `.rv-in`, `IntersectionObserver` не створюється, а у `path` `strokeDashoffset` дорівнює `'0'`.
- [ ] **Step 2: Запустити** `npx vitest run tests/reveal.test.ts`. Очікувано FAIL.
- [ ] **Step 3: Реалізувати `reveal.ts` і `reveal.css`.**
- [ ] **Step 4: Запустити** той самий тест. Очікувано PASS.
- [ ] **Step 5: Закомітити.** Повідомлення: `feat: reveal sections and draw lines on scroll`.

---

### Task 10: Збирання сторінки й розгортання

**Files:**
- Create: `src/app.ts`, `src/main.ts`, `.github/workflows/pages.yml`, `README.md`
- Modify: `index.html`, `src/config.ts` (`API_URL`)
- Test: `tests/app.test.ts`

**Interfaces:**
- Consumes: `parseToken`, `fetchGuest`, `submitAnswer` (Task 5); `mountEnvelope` (Task 6); `renderInvite`, `startCountdown` (Task 7); `mountForm` (Task 8); `initReveal` (Task 9).
- Produces:
  - `start(env: { search: string; reducedMotion: boolean; doc: Document }): Promise<void>` в `app.ts`:
    1. Додає клас `js` до `<html>` і монтує конверт.
    2. Без токена викликає `showNotFound`.
    3. Інакше викликає `fetchGuest` і за результатом `showGuest`, `showNotFound` або `showError(CONTENT.fallbackError)`.
    4. Коли дані прийшли, рендерить сторінку в прихований `#app` і монтує форму.
    5. Коли `opened` завершився, показує `#app` і запускає `initReveal` та `startCountdown`.
  - `main.ts` лише викликає `start` з `location.search` і `matchMedia`.
- `index.html`:
  - `<meta name="robots" content="noindex">`;
  - Open Graph: `og:title` «Запрошення на весілля Дмитра й Олени», `og:description` «Дмитро & Олена · {dateLabel} · Тернопільщина», `og:image` `https://dmytro-landiak.github.io/wedding-invite/img/og.jpg`;
  - `preconnect` до Google Fonts.
- `pages.yml`:
  - запускається на push у `main` і через `workflow_dispatch`;
  - збирання: `actions/checkout@v4`, `actions/setup-node@v4` з Node 22 і кешем npm, далі `npm ci`, `npm test`, `npm run build` і `actions/upload-pages-artifact@v3` з `dist`;
  - розгортання: `actions/deploy-pages@v4`, середовище `github-pages`, дозволи `pages: write` та `id-token: write`.

- [ ] **Step 1: Написати тести, що падають:**
  - `start` з `search: ''` показує текст `notFound`, а `#app` порожній;
  - `fetch` повертає `not_found`: те саме;
  - `fetch` повертає дані, увімкнено `reducedMotion`: після кліку на конверт `#app` видимий і містить звертання гостя.
- [ ] **Step 2: Запустити** `npx vitest run tests/app.test.ts`. Очікувано FAIL. Реалізувати й перезапустити: PASS.
- [ ] **Step 3: Перевірити й закомітити.** `npm test && npm run build`, далі коміт `feat: wire invitation page and pages workflow`.
- [ ] **Step 4: Дмитро, кроки 1–2.**
  - Вмикає «Google Apps Script API» на script.google.com/home/usersettings.
  - Запускає `npx @google/clasp@3 login` і входить в особистий Gmail.
- [ ] **Step 5: Створити таблицю й веб-застосунок.**
  - Спершу `npx @google/clasp@3 --help`: команди з тими назвами, які він показує.
  - Створення: `create-script --type sheets --title "Весілля Дмитра й Олени" --rootDir apps-script`.
  - Потім `push --force`, а далі `create-deployment --description v1`.
  - Записати deployment id. Адреса веб-застосунку: `https://script.google.com/macros/s/<id>/exec`, вона йде в `API_URL`.
  - Наступні оновлення: `update-deployment <id>`. Так адреса не міняється.
- [ ] **Step 6: Дмитро, кроки 3–4.**
  - Відкриває таблицю: адресу друкує `clasp`, команду відкриття контейнера показує `--help`.
  - Запускає «Запрошення → Налаштувати» і дає згоду на доступ.
  - Відкриває таблицю для Олени. Це можна зробити й пізніше.
- [ ] **Step 7: Розгорнути сайт.**
  - Увімкнути Pages: `gh api -X POST repos/dmytro-landiak/wedding-invite/pages -f build_type=workflow`.
  - Закомітити `API_URL` з повідомленням `chore: point site to apps script deployment`.
  - Запустити `git push -u origin main`.
  - `gh run watch --exit-status` запустити у фоні. Очікувано: успішне завершення.
- [ ] **Step 8: Перевірити.**
  - `curl -sI https://dmytro-landiak.github.io/wedding-invite/` повертає 200.
  - `curl -sL "$API_URL?g=zzzzzzzz"` повертає `{"error":"not_found"}`.
  - Дмитро відкриває з аркуша «Гості» посилання «Тестового гостя» на телефоні, відкриває конверт і надсилає форму. Потім підтверджує, що рядок з'явився у «Відповідях», а лист прийшов, якщо email заповнено.
- [ ] **Step 9: README для пари українською.**
  - Як додати гостя: що писати в кожній колонці.
  - Як працює «Створити посилання» і як розіслати посилання.
  - Де відповіді, плейлист і налаштування.
  - Чого не перейменовувати: аркуші й заголовки.
  - Як видалити фото з альбому.
  - Для Claude: як оновити скрипт через `update-deployment`.
  
  Закомітити (`docs: add guide for the couple`) і запустити `git push`.

---

### Task 11: Apps Script — фото

**Files:**
- Create: `apps-script/Photos.js`
- Modify: `apps-script/Api.js` (маршрути), `apps-script/Menu.js` (`setup` викликає `ensurePhotoFolder_`), `tests/apps-script/harness.ts` (FakeDrive)
- Test: `tests/apps-script/photos.test.ts`

**Interfaces:**
- Consumes: `readSettings_`, `findGuest_`, `safeCell_`, `now_`, `PHOTO_HEADERS_`.
- Produces:
  - `PHOTO_FOLDER_NAME_ = 'Весілля: фото гостей'`, `MAX_PHOTO_BYTES_ = 1572864`.
  - `ensurePhotoFolder_()`: id папки зберігається у властивостях скрипта під ключем `photoFolderId`. Якщо папки немає або вона в кошику, створює нову.
  - `handlePhoto_({g?, album?, filename, data, w, h})`:
    - повертає `{ok: true, left}` або `{error: 'not_found' | 'closed' | 'limit' | 'too_large' | 'bad_type'}`;
    - перевірки йдуть по черзі: доступ, `closed` (порожня дата відкриття або сьогодні за Києвом раніше за неї), розмір, перші байти `FF D8 FF`, ліміти;
    - доступ дає токен гостя (завантажувач — токен) або точний непорожній код альбому (завантажувач — «QR»);
    - ліміт на гостя діє лише для токена, а QR рахується тільки в загальному ліміті *(моє рішення: у QR немає особи)*;
    - файл на Диску отримує ім'я `yyyyMMdd-HHmmss-<завантажувач>-<4 символи>.jpg` і доступ `ANYONE_WITH_LINK` на перегляд;
    - в аркуш «Фото» додається рядок `[now, завантажувач, ім'я, safeCell_(filename), id, w, h]`;
    - усе виконується під блокуванням;
    - `left` — залишок ліміту гостя для токена або загального ліміту для QR.
  - `handleAlbumList_({g?, album?})`:
    - повертає `{photos: Photo[]}` або `{error: 'not_found' | 'closed'}`;
    - бере рядки «Фото», чиї id ще лежать у папці й не в кошику, нові першими, з `time` у форматі ISO.
  - Маршрути:
    - `doPost` з `action: 'photo'` веде до `handlePhoto_`;
    - `doGet` з `album`: якщо `album === '1'` і є `g`, доступ за токеном; інакше `album` вважається кодом.

- [ ] **Step 1: Написати тести, що падають:**
  - до дати відкриття повертається `closed`, у день відкриття за київським часом приймається;
  - байти PNG дають `bad_type`, 1,6 МБ дають `too_large`;
  - 31-ше фото гостя дає `limit` і нічого не пише;
  - 501-ше фото дає `limit`;
  - QR не впирається в ліміт на гостя;
  - чужий код дає `not_found`, порожній код у налаштуваннях з `album=''` теж дає `not_found`;
  - список не містить файлу, видаленого з папки, і йде від нових до старих;
  - файл відкритий за посиланням;
  - `left` рахується правильно.
- [ ] **Step 2: Запустити** `npx vitest run tests/apps-script/photos.test.ts`. Очікувано FAIL.
- [ ] **Step 3: Реалізувати.** `Photos.js`, маршрути й FakeDrive.
- [ ] **Step 4: Запустити** `npm test`. Очікувано: усі тести PASS.
- [ ] **Step 5: Закомітити й оновити розгортання.**
  - Коміт: `feat(apps-script): accept and list album photos`.
  - Потім `clasp push --force` і `update-deployment <id>`.
  - Дмитро ще раз запускає «Налаштувати», щоб створилася папка.

---

### Task 12: Сторінка альбому: завантаження й галерея

**Files:**
- Create: `album/index.html`, `src/album/main.ts`, `src/album/upload.ts`, `src/album/gallery.ts`, `src/styles/album.css`, `src/types/justified-layout.d.ts`
- Modify: `vite.config.ts` (`build.rollupOptions.input` з `index.html` і `album/index.html`), `src/api.ts`
- Test: `tests/upload.test.ts`, `tests/gallery.test.ts`, доповнити `tests/api.test.ts`

**Interfaces:**
- Consumes: `postJson`, `API_URL`, `Photo`, відповіді з Task 11.
- Install: `npm i browser-image-compression@2.0.2 justified-layout@4.1.0 photoswipe@5.4.4`.
- Produces, `api.ts`:
  - `type AlbumAuth = { g: string } | { album: string }`;
  - `parseAlbumAuth(search: string): AlbumAuth | null`. Параметр `a` дає код, `g` дає токен, обидва у форматі `^[A-Za-z0-9]{8,}$`;
  - `uploadPhoto(auth, p: { filename; data; w; h }): Promise<{ ok: true; left: number } | { error: string }>`, з тілом `{ action: 'photo', ...auth, ...p }`;
  - `listPhotos(auth): Promise<{ photos: Photo[] } | { error: string }>`. Запит GET з `?album=<код>` або `?g=<token>&album=1`.
- Produces, `upload.ts`:
  - `prepareFile(file: File): Promise<{ filename; data; w; h }>`:
    - стиснення через `imageCompression` з параметрами `{ maxWidthOrHeight: 2048, maxSizeMB: 0.5, fileType: 'image/jpeg', initialQuality: 0.85, useWebWorker: true }`;
    - розміри береться з `createImageBitmap`;
    - `data` — base64 без префікса `data:`.
  - `type QueueItem = { name: string; state: 'waiting' | 'sending' | 'done' | 'failed'; message?: string }`.
  - `runQueue(files: File[], deps: { prepare; upload }, onUpdate: (items: QueueItem[]) => void): Promise<QueueItem[]>`:
    - файли йдуть по одному;
    - після `limit` чи `closed` решта файлів позначається невдалою з тим самим повідомленням.
  - `retryFailed(...)` з тими самими параметрами надсилає лише невдалі файли.
  - `progressLabel(items): string`, наприклад «3 з 7».
  - Повідомлення:
    - `limit`: «Ліміт фото вичерпано»;
    - `closed`: «Альбом ще не відкрито»;
    - помилка обробки, `too_large` чи `bad_type`: «Це фото не вдалося обробити»;
    - помилка мережі: «Немає зв'язку, спробуйте ще раз».
- Produces, `gallery.ts`:
  - `thumbUrl(id: string, w: number): string` повертає `https://drive.google.com/thumbnail?id=${id}&sz=w${w}`.
  - `type Box = { top: number; left: number; width: number; height: number }`. Цей тип використовує й Task 13.
  - `layoutPhotos(photos: Photo[], width: number): Box[]` через `justified-layout` з `{ containerWidth: width, targetRowHeight: 180, boxSpacing: 4, containerPadding: 0 }`.
  - `mountGallery(root, photos)`: сітка з `loading="lazy"` і PhotoSwipe, джерело кадру `thumbUrl(id, 1600)` з `w` і `h`.
- `album/main.ts`:
  - без доступу показує «Альбом не знайдено. Перевірте посилання.»;
  - `closed` показує «Альбом відкриється в день весілля»;
  - кнопка «Додати фото» відкриває `<input type="file" accept="image/*" multiple>` без `capture`, щоб були і галерея, і камера;
  - `#add` у адресі одразу показує кнопку завантаження першою.

- [ ] **Step 1: Написати тести, що падають:**
  - `parseAlbumAuth`: `'?a=QrCode12'`, `'?g=k7Qx9pLm'`, `''`;
  - `uploadPhoto` надсилає `text/plain`, і в тілі є `action: 'photo'` та `album`;
  - `runQueue` з трьох файлів, другий падає на `prepare`: результат done / failed / done з повідомленням «Це фото не вдалося обробити», а `progressLabel` по черзі показує «1 з 3», «2 з 3», «3 з 3»;
  - другий файл отримує `{error: 'limit'}`: другий і третій позначено «Ліміт фото вичерпано», а `upload` викликано двічі;
  - `retryFailed` надсилає лише невдалі;
  - `layoutPhotos` дає по рамці на кожне фото, і кожна вміщується: `left + width ≤ 390.5`;
  - `thumbUrl` повертає точний рядок.
- [ ] **Step 2: Запустити** `npx vitest run tests/upload.test.ts tests/gallery.test.ts tests/api.test.ts`. Очікувано FAIL.
- [ ] **Step 3: Реалізувати модулі.**
- [ ] **Step 4: Перевірити.** `npm test && npm run build`. Очікувано: тести PASS, з'являється `dist/album/index.html`.
- [ ] **Step 5: Закомітити й розгорнути.**
  - Коміт: `feat: add shared album upload and gallery`, потім `git push`.
  - Дмитро тимчасово ставить у «Налаштуваннях» сьогоднішню дату відкриття альбому.
  - Він завантажує 2–3 фото з телефона за посиланням тестового гостя, перевіряє галерею й повертає справжню дату відкриття.

---

### Task 13: Колаж, слайдшоу й QR-код

**Files:**
- Create: `src/album/collage.ts`, `src/album/slideshow.ts`, `scripts/album-qr.mjs`
- Modify: `src/album/main.ts`, `src/album/gallery.ts` (режим вибору)
- Test: `tests/collage.test.ts`

**Interfaces:**
- Consumes: `Photo`, `thumbUrl`, `listPhotos`, `CONTENT`.
- Produces:
  - `COLLAGE_SIZE = 2048`.
  - `pickPhotos(photos: Photo[], n: number, rnd = Math.random): Photo[]`: `n` унікальних випадкових фото, або всі, якщо їх менше.
  - `collageBoxes(photos: Photo[]): Box[]`. Алгоритм:
    1. `justified-layout` з шириною 1952 (поля по 48), `boxSpacing: 12`.
    2. `targetRowHeight` починається з 640 і зменшується на 20, доки висота не стане ≤ 1840.
    3. Сітка центрується по вертикалі в смузі 0–1888 і зсувається на 48 по горизонталі.
  - `drawCollage(photos, caption: string, load: (p: Photo) => Promise<CanvasImageSource>): Promise<Blob>`:
    - полотно 2048×2048 з фоном `#F7F4EC`;
    - кожне фото заповнює свою рамку з обрізанням (cover);
    - підпис «Дмитро & Олена · {dateLabel}» шрифтом Cormorant Garamond 64px кольору `#3E4A33` по центру на висоті y = 1990;
    - результат `toBlob('image/jpeg', 0.9)`.
  - `loadDirect(p)`: `<img crossOrigin="anonymous" src=thumbUrl(id, 1024)>`.
  - Галерея:
    - кнопка «Обрати для колажу» вмикає режим, у якому дотик позначає фото, а не відкриває його;
    - «Зробити колаж» бере позначені фото (до 20), а якщо таких немає, `pickPhotos(photos, 16)`;
    - готовий колаж завантажується як `kolazh.jpg`.
  - `mountSlideshow(root, auth, { intervalMs: 5000, refreshMs: 60000 })`:
    - вмикається параметром `&show=1`;
    - перший дотик розгортає на весь екран;
    - нові фото стають на початок черги.
  - `scripts/album-qr.mjs`: `node scripts/album-qr.mjs <код>` створює `album-qr.svg` для адреси `https://dmytro-landiak.github.io/wedding-invite/album/?a=<код>`. Потрібна devDependency `qrcode`. Сам файл до git не потрапляє.

- [ ] **Step 1: Написати тести, що падають:**
  - `pickPhotos` з 30 фото й фіксованим `rnd` дає 16 унікальних;
  - з 5 фото дає всі 5;
  - `collageBoxes` для 16 фото різних пропорцій дає 16 рамок, кожна в межах x 48–2000 і `y + height ≤ 1888`.
  
  `drawCollage` у jsdom не перевірити, бо там немає canvas. Його перевіряє Step 4.
- [ ] **Step 2: Запустити** `npx vitest run tests/collage.test.ts`. Очікувано FAIL. Реалізувати й перезапустити: PASS.
- [ ] **Step 3: Закомітити й розгорнути.** Коміт `feat: add album collage, slideshow and table qr`, потім `git push`.
- [ ] **Step 4: Перевірити колаж на справжньому сайті з фото з Task 12.**
  - Якщо `toBlob` кидає `SecurityError` (полотно «забруднене» через CORS), треба додати запасний шлях:
    - в Apps Script `GET ?album=…&img=<id>` (і `?g=…&album=1&img=<id>`) повертає `{data: base64}` файлу з папки;
    - на клієнті `loadViaApi` збирає `blob:`-URL;
    - тест у `photos.test.ts` перевіряє, що з чужим id повертається `not_found`;
    - коміт: `fix: load collage photos through apps script`.
  - Інакше нічого не міняти.

---

### Task 14: Наповнення перед розсилкою (чекає даних від пари)

**Files:**
- Modify: `src/content.ts`, `public/img/*`

- [ ] **Step 1: Підставити дані пари.** Дата, `start`, час програми, ціна будиночка й телефон бази, трансфер, текст про дітей, дедлайн відповіді. Запустити `npm run check:content`. Очікувано: заглушок немає, код виходу 0.
- [ ] **Step 2: Справжнє фото пари.** Запустити `node scripts/photos.mjs photos-src/<фото>.jpg` і `ls -l public/img`. Очікувано: обидва WebP до 300 КБ.
- [ ] **Step 3: Дані для таблиці.** Підготувати для пари значення «Налаштувань» (контакт, email, банка, дата відкриття альбому) і список гостей. Список подається як TSV з колонками «Гостей» без токена, щоб вставити одним Ctrl+V. Після вставки пара запускає «Створити посилання» й видаляє рядок «Тестовий гість» та його відповідь.
- [ ] **Step 4: Закомітити й розгорнути.** `npm test && npm run build`, коміт `feat: fill invitation content`, потім `git push`.
- [ ] **Step 5: Перевірити на телефоні.** Дмитро відкриває два справжні посилання (гість з житлом і гість без нього) й підтверджує, що кожен бачить лише свої блоки.
