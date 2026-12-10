# Custom Profile Colors — нативный экран для Telegram iOS

Готовый к наложению патч на исходники [Telegram-iOS, ревизия `4334a025cfdfcbf10ed5d98d5f07914797e7c19f`](https://github.com/TelegramMessenger/Telegram-iOS/tree/4334a025cfdfcbf10ed5d98d5f07914797e7c19f). Это Swift/UIKit, а не HTML внутри приложения. В патче нет токенов, переупаковки приложения из App Store, запросов на изменение профиля или зависимости от подарков.

## Установка в свой форк

Скопируйте `telegram-ios-custom-colors.patch` из этой папки в удобное место. В чистом клоне Telegram-iOS на Mac:

```bash
git clone --recursive https://github.com/TelegramMessenger/Telegram-iOS.git
cd Telegram-iOS
git checkout 4334a025cfdfcbf10ed5d98d5f07914797e7c19f
git submodule update --init --recursive
git apply --check /путь/к/telegram-ios-custom-colors.patch
git apply /путь/к/telegram-ios-custom-colors.patch
```

Соберите проект по [руководству Telegram iOS](https://github.com/TelegramMessenger/Telegram-iOS/blob/4334a025cfdfcbf10ed5d98d5f07914797e7c19f/README.md) с собственным `api_id` и настройками подписи; версии инструментов берет [versions.json](https://github.com/TelegramMessenger/Telegram-iOS/blob/4334a025cfdfcbf10ed5d98d5f07914797e7c19f/versions.json) этой ревизии. На других ревизиях сначала проверьте `git apply --check`. Два Swift-файла в `Sources/` продублированы для чтения; копировать их дополнительно не нужно.

## Где искать и что происходит

- **Settings → Edit → Your Color → Profile → Custom Profile Colors • Local**. Оригинальный редактор и официальный выбор палитры Telegram остаются на месте.
- Новый экран берет имя и аватар текущего аккаунта. John Ternus — только демонстрационный профиль в веб-версии по присланному скриншоту.
- **Backgrounds** — готовые однотонные и двухцветные пресеты. **Custom** — спектр, HEX и яркость; проверяется `AccountContext.isPremium`. **Profile Emoji** — белая закруглённая кнопка с логотипом Apple по умолчанию. Нажатие открывает меню: 10 эмодзи, логотип Apple или **None**. Выбор меняет узор в превью; это локальное оформление, не NFT и не покупка.
- **Apply Color** сохраняет цвет для текущего аккаунта в `UserDefaults`; открытый экран своего профиля перечитывает стиль по уведомлению. **Back** не сохраняет черновик. **Remove Local Color** восстанавливает штатную серверную шапку. Настройка действует только в этой сборке на этом устройстве. После потери Premium собственный цвет не используется.

## Точки подключения

- `UserApperanceScreen.swift` добавляет строку и передает данные аккаунта в `CustomProfileColorEditorController`.
- `PeerInfoHeaderNode.swift` подставляет локальную тему только для своих Settings/My Profile. `PeerInfoCoverComponent` отрисовывает фон и узор; `PeerInfoScreen` обновляет шапку после сохранения.
- `CustomProfileColorStyle.swift` хранит данные по ID аккаунта, валидирует HEX и определяет цвет шапки. Для читаемости нативной шапки яркость фона ограничивается при отрисовке; точный HEX хранится без изменений.

**Ограничение платформы:** публичный [`account.updateColor`](https://core.telegram.org/method/account.updateColor) использует ID палитры, а не RGB24. Чтобы произвольный HEX увидели другие аккаунты в официальных клиентах, нужна поддержка Telegram на сервере и в этих клиентах. Патч не заявляет такой возможности и ничего туда не записывает.

## Проверки

Патч проверен командами `git apply --check --whitespace=error` и `git apply` на чистых исходных файлах указанной ревизии; после наложения проверен синтаксис шести Swift-файлов. Это **не** проверка компиляции против UIKit и не прогон на iPhone. Перед распространением соберите в Xcode и проверьте на устройстве:

1. Открытие из Your Color, отображение имени и аватара.
2. Ввод `#B984FE`, невалидный HEX, перетаскивание и яркость; применение и перезапуск.
3. Нажатие на любой край кнопки Profile Emoji, выбор эмодзи или None, применение и повторное открытие; отказ от изменений кнопкой Back, Remove Local Color и смена аккаунта.
4. Аккаунты с Premium и без, светлая и тёмная темы, маленький экран и клавиатура.

Веб-демо иллюстрирует оформление; на iOS выбор открывается в системном меню.
