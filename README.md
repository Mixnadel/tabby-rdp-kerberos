# tabby-rdp-kerberos

**RDP для Tabby с аутентификацией Kerberos вместо NTLM.**

Плагин добавляет в Tabby профили «RDP (Kerberos)»: при подключении он получает Kerberos-тикет
(`kinit`, если тикета нет), а затем запускает FreeRDP 3 с Kerberos-NLA и флагом
`/auth-pkg-list:kerberos`, так что **NTLM вообще не предлагается** — ни клиентом, ни на
согласовании с сервером. Пароль хранить не нужно: все режимы аутентификации спрашивают его в
терминале (или не спрашивают вовсе).

```
Settings › Profiles & connections › + › RDP (Kerberos)
```

## Как это работает

Открытие профиля создаёт терминальную вкладку Tabby, в которой:

1. находится FreeRDP 3 (`xfreerdp3`/`xfreerdp` — автоматически, путь можно задать в профиле);
2. проверяется Kerberos-тикет (`klist -s`); если тикета нет — запускается `kinit ivanov@CORP.LOCAL`
   (принципал задаётся в профиле), вы вводите доменный пароль один раз;
3. запускается `xfreerdp` с аргументами профиля: `/v:host:3389 /u:ivanov /d:CORP /sec:nla
   /auth-pkg-list:kerberos …`. Пароль спросит сам FreeRDP в этой же вкладке.

Сессия RDP открывается в собственном окне FreeRDP, а вкладка Tabby показывает диагностику
(версию FreeRDP, состояние тикета, коды ошибок) и закрывается по завершении. Ctrl+C во вкладке
прерывает и FreeRDP тоже.

**Встроенный режим.** Галка «Open the RDP window inside Tabby» открывает окно FreeRDP прямо
внутри окна Tabby: окно делается дочерним к окну Tabby (`/parent-window`, а на сборках FreeRDP
без него — плагин сам встраивает окно через xdotool), и плагин держит его точно над областью
вкладки — при переключении вкладок окно скрывается и возвращается вместе с ней. Подробнее и
ограничения — в разделе «Окно внутри Tabby» ниже.

## Требования и доустановка пакетов

Плагину нужен набор системных пакетов — установите их **до** первого подключения:

| Пакет | Зачем |
|---|---|
| **FreeRDP 3.x** c Kerberos NLA | сам RDP-клиент (`xfreerdp3`/`xfreerdp`). FreeRDP 2 Kerberos-NLA не умеет — плагин обнаружит и предупредит |
| **MIT Kerberos** (`kinit`/`klist`) | получение тикета и проверка его срока |
| **xdotool** | только для режима «окно внутри Tabby»: позиционирование RDP-окна |
| `node`/`npm` | чтобы установить плагин через `npm install` (или просто используйте установку из файла в Tabby) |

Команды установки по дистрибутивам:

```sh
# Debian 12 / Ubuntu 24.04+ (freerdp3-x11 есть начиная с Ubuntu 24.04; в Debian 12 freerdp3 — из backports)
sudo apt install freerdp3-x11 krb5-user xdotool

# Ubuntu 22.04 (FreeRDP 3 нет в репозитории — поставьте из PPA freerdp/freerdp-nightly,
# либо соберите; freerdp 2.x не подойдёт)
sudo apt install krb5-user xdotool
sudo add-apt-repository ppa:freerdp/freerdp-nightly && sudo apt update && sudo apt install freerdp3-x11

# Fedora / RHEL / CentOS Stream
sudo dnf install freerdp krb5-workstation xdotool

# Arch Linux / Manjaro
sudo pacman -S freerdp krb5 xdotool

# openSUSE
sudo zypper install freerdp krb5-client xdotool

# macOS (Homebrew; xdotool не нужен — встроенный режим только для Linux/X11)
brew install freerdp
```

Проверьте, что всё на месте:

```sh
xfreerdp3 --version        # или: xfreerdp --version — должно быть 3.x
klist -s && echo "ticket OK"   # тикет уже есть (или получите: kinit user@CORP.LOCAL)
which xdotool               # нужен только для встроенного режима
```

Кроме пакетов нужен настроенный Kerberos — файл `/etc/krb5.conf` с realm вашего домена:

```ini
[libdefaults]
    default_realm = CORP.LOCAL
    rdns = false

[domain_realm]
    .corp.local = CORP.LOCAL
    corp.local = CORP.LOCAL
```

На стороне Windows-сервера: включённый RDP с NLA (обычно так и есть). Для режима «только тикет»
нужны допущения на сервере (Remote Credential Guard / Restricted Admin, см. ниже).

## Запуск Tabby в режиме X11 (изменение ярлыка) — обязательно для Wayland

Встроенный режим («окно RDP внутри Tabby») работает через X11. На Wayland-сессиях
(KDE/GNOME с Wayland, `echo $XDG_SESSION_TYPE` покажет `wayland`) Electron-приложения
по умолчанию идут нативным Wayland-путём, и плагин не сможет встроить окно — Tabby нужно
запускать под **XWayland**, с параметром `--ozone-platform=x11`.

Быстрая проверка, что всё получится:

```sh
tabby --ozone-platform=x11 &      # единственный экземпляр Tabby должен быть закрыт заранее!
```

Чтобы Tabby **всегда** запускался с этим параметром, измените ярлык запуска — скопируйте
системный `.desktop`-файл в пользовательский каталог и добавьте параметр в строку `Exec`
(пользовательская копия перекрывает системную и переживает обновления Tabby):

```sh
cp /usr/share/applications/tabby.desktop ~/.local/share/applications/tabby.desktop
sed -i 's|^Exec=.*|Exec=/opt/Tabby/tabby --ozone-platform=x11 --no-sandbox %U|' \
    ~/.local/share/applications/tabby.desktop
update-desktop-database ~/.local/share/applications 2>/dev/null
```

Или отредактируйте `~/.local/share/applications/tabby.desktop` руками — целиком файл выглядит так:

```ini
[Desktop Entry]
Version=1.0
Name=Tabby
GenericName=Terminal Emulator
Comment=Tabby is a highly configurable terminal emulator
Exec=/opt/Tabby/tabby --ozone-platform=x11 --no-sandbox %U
Terminal=false
Type=Application
Icon=tabby
StartupWMClass=Tabby
Categories=System;TerminalEmulator;
```

Нюансы:

- Tabby — **одиночное приложение**: если уже запущен экземпляр, аргументы нового запуска не
  применятся. Перед проверкой закройте Tabby полностью (в трее тоже), затем запустите с ярлыка.
- Если Tabby установлен иначе (AppImage / snap / локальная сборка), путь в `Exec=` будет
  другим — найдите свой файл: `find / -name 'tabby.desktop' 2>/dev/null`, а для AppImage
  просто допишите `--ozone-platform=x11` к его команде запуска.
- Без Wayland (сессия X11) ничего менять не нужно — плагин работает сразу.

## Установка

**Вариант 1 — из релиза** (сборку делает GitHub Actions; раздел [Releases](../../releases)):
скачайте `tabby-rdp-kerberos-<version>.tgz` и установите его (см. вариант 3), либо через
интерфейс Tabby: **Settings → Plugins → шестерёнка → Install from file** → выберите файл →
перезапуск Tabby.

**Вариант 2 — прямо из репозитория** (в репозиторий коммитится собранный `dist/`):

```sh
mkdir -p ~/.config/tabby/plugins
npm install --prefix ~/.config/tabby/plugins --legacy-peer-deps git+https://github.com/Mixnadel/tabby-rdp-kerberos.git
```

затем перезапустите Tabby.

**Вариант 3 — собрать из исходников** (получившийся `.tgz` можно установить и через
`npm install`, и через Install from file):

```sh
git clone https://github.com/Mixnadel/tabby-rdp-kerberos.git
cd tabby-rdp-kerberos
npm install --legacy-peer-deps && npm run build && npm pack
npm install --prefix ~/.config/tabby/plugins --legacy-peer-deps ./tabby-rdp-kerberos-<version>.tgz
```

Папка плагинов Tabby: `~/.config/tabby/plugins` (Linux), `~/Library/Application Support/tabby/plugins`
(macOS), `%APPDATA%\tabby\plugins` (Windows).

## Режимы аутентификации

| Режим | Что происходит | Когда использовать |
|---|---|---|
| **Kerberos + пароль** (по умолчанию) | SPNEGO = только Kerberos; пароль вводится один раз в терминале для входа на сервер | работает почти всегда |
| **Только тикет — Remote Credential Guard** | `/remoteGuard`: пароль не вводится и не отправляется; вход по тикету | сервер разрешает RCG (Win10/11 Enterprise/Server с соответствующей GPO) |
| **Только тикет — Restricted Admin** | `/restricted-admin`: вход под машинной учётной записью | у вашей учётки есть права администратора на целевой машине |

Во всех режимах передаётся `/auth-pkg-list:kerberos` — NTLM исключён. Если нужно разрешить
согласование (не рекомендуется), снимите галку «Kerberos only — block NTLM» в профиле.

## Профиль: основные поля

- **Address** — `host` или `host:port`;
- **User name / Domain** — `ivanov` + `CORP` (или одно поле `ivanov@corp.local`);
- **Kerberos principal** — принципал для `kinit`, по умолчанию `user@DOMAIN` в верхнем регистре;
- **Screen** — динамическое разрешение (по умолчанию), масштабирование, полный экран, свой размер;
- **Open the RDP window inside Tabby** — встроенный режим (экспериментально, см. ниже);
- **Server certificate** — trust-on-first-use (по умолчанию) или принимать любой;
- **FreeRDP binary** — путь, если автоопределение не нашло;
- **Kerberos credential cache / KDC url** — при нестандартной инфраструктуре (`/kerberos:kdc-url:` — FreeRDP ≥ 3.9);
- **Extra FreeRDP arguments** — что угодно ещё (например `/network:auto /sound:sys:alsa`).

Поля профиля также работают как «defaults» на уровне типа/группы профилей (стандартная
механика Tabby).

## Окно внутри Tabby (экспериментально)

Галка «Open the RDP window inside Tabby» запускает FreeRDP с `/parent-window` — его окно
создаётся дочерним к окну Tabby и ровно накрывает область вкладки. При переключении на другую
вкладку окно скрывается, при возврате — показывается снова; окно Tabby можно двигать и менять
размер — окно RDP следует за вкладкой (обновление до ~4 раз в секунду).

Требования и границы режима:

- Linux с X11 или XWayland **и** `xdotool` (Tabby под Wayland-нативным Electron не подходит —
  плагин это обнаружит и откроет окно отдельно, сообщив во вкладке);
- окно RDP всегда поверх содержимого окна Tabby: пока вкладка активна, открытые поверх модалки
  Tabby (Settings и т.п.) окажутся под окном RDP — переключитесь на другую вкладку;
- клавиатура и мышь уходят окну RDP после клика по нему, как в обычном FreeRDP;
- проверялся один встроенный сеанс за раз (несколько вкладок-сплитов с RDP не тестировались).

Диагностика режима — в консоли DevTools Tabby (Help → Toggle DevTools): строки
`[rdp-kb-embed] …` показывают каждое действие (prepare/tab found/window found/place/hidden).

## Ограничения

- Без встроенного режима (или на macOS/Windows/Wayland) RDP-сессия открывается в отдельном окне
  FreeRDP, а не внутри вкладки Tabby (в отличие от плагина tabby-rdp на IronRDP, который Kerberos
  не поддерживает). Вкладка — диагностика и управление.
- Kerberos NLA в FreeRDP — это, по опыту апстрима, «часть NLA по SPNEGO из ccache»: в режиме
  «Kerberos + пароль» пароль всё равно передаётся в туннеле CredSSP для входа на сервер
  (NTLM при этом не используется). Полное SSO без пароля — режимы Remote Credential Guard /
  Restricted Admin.
- Windows-клиент: экспериментально (`wfreerdp3.exe`/`wfreerdp.exe`; на доменной машине SSPI
  сам возьмёт Kerberos; шага kinit нет — тикет берётся из LSA). Основная поддержка — Linux и macOS.

## Сборка из исходников

```sh
npm install --legacy-peer-deps
npm run build            # dist/ через tsc
node test/run-tests.mjs  # тесты лаунчера и раннер-скрипта (без сервера)
npm pack                 # tabby-rdp-kerberos-<version>.tgz
```

## Лицензия

MIT.
