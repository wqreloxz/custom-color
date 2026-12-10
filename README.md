# Custom Profile Colors

Редактор цвета и узора профиля для собственного форка Telegram iOS. На белой кнопке **Profile Emoji** по умолчанию показан логотип Apple. Нажмите на любую часть кнопки, чтобы выбрать эмодзи или **None**. Выбор сразу виден на превью и сохраняется после **Apply Color**.

## Веб-демо

Скачайте [`custom-premium-colors.html`](custom-premium-colors.html) и откройте файл в браузере. Сервер не нужен. Имя и аватар в демо — только для превью.

Сборка демо из исходников (Node.js 22 или новее):

```sh
cd prototypes/telegram-ios
npm ci
npm run typecheck
npm run build
npx playwright install chromium
node --test tests/premium-colors.test.mjs
```

Сборка создаёт `dist/custom-premium-colors.html`. В `releases/` лежат только зависимости веб-демо для существующих анимаций превью.

## Telegram iOS

[`native-ios/README.md`](native-ios/README.md) — установка патча в свой форк, указанная ревизия Telegram iOS и требования к сборке. Изменения цвета и эмодзи остаются локальными: в официальных клиентах Telegram и у других пользователей они не появятся.
