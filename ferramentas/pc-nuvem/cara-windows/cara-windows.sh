#!/bin/bash
# Deixa o PC na nuvem (builds-runner, usuário pc) com cara de Windows.
# Sem root e sem apt install: baixa os pacotes com apt-get download e abre em ~/w.
# Não mexe no Xvnc, noVNC, RDP, Chrome nem no runner. Desfazer: ~/w/desfazer.sh
#
# Rodar no terminal do PC na nuvem (usuário pc):
#   curl -fsSL https://raw.githubusercontent.com/rcandrerc/rpg-realista/<commit>/ferramentas/pc-nuvem/cara-windows/cara-windows.sh | REF=<commit> bash
set -e
REF=${REF:-main}
URL=https://raw.githubusercontent.com/rcandrerc/rpg-realista/$REF/ferramentas/pc-nuvem/cara-windows
W=/home/pc/w            # caminho curto de propósito: tem o mesmo tamanho de /usr/share/ (ver remendo)
R=$W/raiz
ARQ=aarch64-linux-gnu
[ "$HOME" = /home/pc ] || { echo "ERRO: rode como usuário pc" >&2; exit 1; }
export DISPLAY=${DISPLAY:-:1}
mkdir -p $W/deb $W/bin $W/src $R

echo "== 1/8 Pacotes (só download, sem instalar no sistema) =="
cd $W/deb
for p in pcmanfm libfm-gtk3-4t64 libfm4t64 libfm-extra4t64 libfm-data libfm-modules \
         libmenu-cache3 libmenu-cache-bin lxmenu-data jgmenu libdbus-glib-1-2 libexif12 librsvg2-common \
         language-pack-gnome-pt-base; do
  ls ${p}_*.deb >/dev/null 2>&1 || apt-get download -q $p 2>/dev/null || echo "  (sem $p)"
done
for d in *.deb; do
  case $d in
    language-pack-*) dpkg-deb --fsys-tarfile $d | tar -x -C $R --wildcards \
        '*/pt_BR/LC_MESSAGES/pcmanfm.mo' '*/pt_BR/LC_MESSAGES/libfm.mo' 2>/dev/null || true ;;
    *) dpkg -x $d $R ;;
  esac
done

echo "== 2/8 Remendo de caminhos (mesmo tamanho, aponta para ~/w) =="
python3 - "$R" "$ARQ" <<'PY'
import sys, glob, os
R, A = sys.argv[1], sys.argv[2]
iguais = [(b'/usr/share/pcmanfm', b'/home/pc/w/pcmanfm'),
          (b'/usr/share/libfm',   b'/home/pc/w/libfm'),
          (b'/usr/share/locale',  b'/home/pc/w/locale')]
curtos = [(('/usr/lib/%s/libfm/modules' % A).encode(), b'/home/pc/w/fm-mod'),
          (('/usr/lib/%s/menu-cache/menu-cached' % A).encode(), b'/home/pc/w/bin/menu-cached'),
          (('/usr/lib/%s/menu-cache/menu-cache-gen' % A).encode(), b'/home/pc/w/bin/menu-cache-gen')]
for a, b in iguais: assert len(a) == len(b), (a, b)
arqs = [R + '/usr/bin/pcmanfm'] + glob.glob(R + '/usr/lib/%s/lib*.so*' % A) \
       + glob.glob(R + '/usr/lib/%s/libfm/modules/*.so' % A)
for f in arqs:
    if os.path.islink(f) or not os.path.isfile(f): continue
    d = open(f, 'rb').read(); o = d
    for a, b in iguais: d = d.replace(a, b)
    for a, b in curtos: d = d.replace(a + b'\0', b.ljust(len(a), b'\0') + b'\0')
    if d != o: open(f, 'wb').write(d); print('  remendado', os.path.basename(f))
PY
ln -sfn $R/usr/share/pcmanfm $W/pcmanfm
ln -sfn $R/usr/share/libfm $W/libfm
ln -sfn $R/usr/lib/$ARQ/libfm/modules $W/fm-mod
mkdir -p $W/locale/pt_BR/LC_MESSAGES
for mo in $(find $R/usr/share -path '*pt_BR/LC_MESSAGES/*.mo' 2>/dev/null); do cp -f $mo $W/locale/pt_BR/LC_MESSAGES/; done
for b in menu-cached menu-cache-gen; do
  [ -e $R/usr/lib/$ARQ/menu-cache/$b ] && ln -sfn $R/usr/lib/$ARQ/menu-cache/$b $W/bin/$b
done

# ícones SVG (Fluent) nos programas GTK: lista de carregadores própria com o de SVG
Q=$(ls /usr/lib/$ARQ/gdk-pixbuf-2.0/gdk-pixbuf-query-loaders 2>/dev/null || command -v gdk-pixbuf-query-loaders || true)
if [ -n "$Q" ]; then
  LD_LIBRARY_PATH=$R/usr/lib/$ARQ $Q /usr/lib/$ARQ/gdk-pixbuf-2.0/2.10.0/loaders/*.so \
    $R/usr/lib/$ARQ/gdk-pixbuf-2.0/2.10.0/loaders/*svg*.so > $W/loaders.cache 2>/dev/null || true
fi

echo "== 3/8 Português (pt_BR) só para os programas novos =="
mkdir -p $W/loc
[ -d $W/loc/pt_BR.UTF-8 ] || localedef -i pt_BR -f UTF-8 $W/loc/pt_BR.UTF-8 2>/dev/null || mkdir -p $W/loc

cat > $W/bin/ambiente <<SH
export LD_LIBRARY_PATH=$R/usr/lib/$ARQ
export LOCPATH=$W/loc LANG=pt_BR.UTF-8 LANGUAGE=pt_BR:pt
export XDG_DATA_DIRS=\$HOME/.local/share:$R/usr/share:/usr/local/share:/usr/share
export XDG_CONFIG_DIRS=$R/etc/xdg:/etc/xdg
export XDG_MENU_PREFIX=lxde-
[ -s $W/loaders.cache ] && export GDK_PIXBUF_MODULE_FILE=$W/loaders.cache
export DISPLAY=\${DISPLAY:-:1}
SH
cat > $W/bin/arquivos <<SH
#!/bin/bash
. $W/bin/ambiente
exec $R/usr/bin/pcmanfm --profile win "\$@"
SH
cat > $W/bin/terminal <<'SH'
#!/bin/bash
cd "$HOME"
exec xterm -fa 'DejaVu Sans Mono' -fs 11 -bg '#0c0c0c' -fg '#e0e0e0' -cr '#4cc2ff' \
  -title 'Terminal' -geometry 110x30 -sl 5000 "$@"
SH
cat > $W/bin/menu-iniciar <<SH
#!/bin/bash
# abre/fecha o menu Iniciar
if pkill -x jgmenu; then exit 0; fi
. $W/bin/ambiente
exec $R/usr/bin/jgmenu --simple --config-file=\$HOME/.config/jgmenu/iniciar.rc --csv-file=\$HOME/.config/jgmenu/iniciar.csv
SH
cat > $W/bin/ao-iniciar <<SH
#!/bin/bash
# a barra (tint2) roda isto uma vez ao ligar: põe a área de trabalho com ícones
pgrep -u pc -f 'pcmanfm --profile win --desktop' >/dev/null || \
  (setsid nice -n 10 $W/bin/arquivos --desktop >/dev/null 2>&1 &)
exit 0
SH
cat > $W/bin/claude-code <<'SH'
#!/bin/bash
exec /home/pc/w/bin/terminal -title 'Claude Code' -e bash -lc 'claude; exec bash'
SH
chmod +x $W/bin/*

echo "== 4/8 Tema Windows 10 (janelas) e ícones Fluent (GPL-3) =="
cd $W/src
[ -d Windows-10 ] || git clone -q --depth 1 https://github.com/B00merang-Project/Windows-10
[ -d ~/.local/share/icons/Fluent ] || [ -d Fluent-icon-theme ] || git clone -q --depth 1 https://github.com/vinceliuice/Fluent-icon-theme
mkdir -p ~/.themes ~/.local/share/icons
rm -rf ~/.themes/Windows-10 && cp -r Windows-10 ~/.themes/Windows-10
[ -d ~/.local/share/icons/Fluent ] || (cd Fluent-icon-theme && ./install.sh -d ~/.local/share/icons >/dev/null 2>&1 || true)
rm -rf $W/src/Fluent-icon-theme   # já instalado; libera ~70 MB
curl -fsSL $URL/papel-de-parede.jpg -o $W/papel-de-parede.jpg
cat > $W/iniciar.svg <<'SVG'
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
 <g fill="#4cc2ff"><rect x="4" y="4" width="19" height="19" rx="2"/><rect x="25" y="4" width="19" height="19" rx="2"/>
 <rect x="4" y="25" width="19" height="19" rx="2"/><rect x="25" y="25" width="19" height="19" rx="2"/></g></svg>
SVG

mkdir -p ~/.config/gtk-3.0
cat > ~/.config/gtk-3.0/settings.ini <<'INI'
[Settings]
gtk-theme-name=Windows-10
gtk-icon-theme-name=Fluent
gtk-font-name=Noto Sans 10
gtk-cursor-theme-name=Adwaita
INI
cat > ~/.gtkrc-2.0 <<'INI'
gtk-theme-name="Windows-10"
gtk-icon-theme-name="Fluent"
gtk-font-name="Noto Sans 10"
INI

echo "== 5/8 Janelas (openbox): tema, teclas Windows, menu em português =="
mkdir -p ~/.config/openbox
if [ ! -f ~/.config/openbox/rc.xml ]; then
  cp /etc/xdg/openbox/rc.xml ~/.config/openbox/rc.xml
  python3 - <<'PY'
import re, os
p = os.path.expanduser('~/.config/openbox/rc.xml'); s = open(p).read()
s = re.sub(r'(<theme>\s*<name>)[^<]*(</name>)', r'\1Windows-10\2', s, count=1)
s = re.sub(r'<name>(DejaVu Sans|sans)</name>', '<name>Noto Sans</name>', s)
teclas = '''
    <keybind key="Super_L"><action name="Execute"><command>/home/pc/w/bin/menu-iniciar</command></action></keybind>
    <keybind key="W-e"><action name="Execute"><command>/home/pc/w/bin/arquivos /home/pc</command></action></keybind>
    <keybind key="W-r"><action name="Execute"><command>/home/pc/w/bin/terminal</command></action></keybind>
    <keybind key="W-d"><action name="ToggleShowDesktop"/></keybind>
    <keybind key="W-Up"><action name="Maximize"/></keybind>
    <keybind key="W-Down"><action name="Unmaximize"/></keybind>
  </keyboard>'''
s = s.replace('</keyboard>', teclas, 1)
open(p, 'w').write(s)
PY
fi
cat > ~/.config/openbox/menu.xml <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<openbox_menu xmlns="http://openbox.org/3.4/menu">
<menu id="root-menu" label="Menu">
  <item label="Google Chrome"><action name="Execute"><command>google-chrome --lang=pt-BR</command></action></item>
  <item label="Explorador de Arquivos"><action name="Execute"><command>/home/pc/w/bin/arquivos /home/pc</command></action></item>
  <item label="Terminal"><action name="Execute"><command>/home/pc/w/bin/terminal</command></action></item>
  <separator/>
  <item label="Recarregar a aparência"><action name="Reconfigure"/></item>
</menu>
</openbox_menu>
XML

echo "== 6/8 Menu Iniciar (jgmenu) =="
mkdir -p ~/.config/jgmenu
cat > ~/.config/jgmenu/iniciar.rc <<'RC'
position_mode = fixed
menu_halign = left
menu_valign = bottom
menu_margin_x = 0
menu_margin_y = 44
menu_width = 330
menu_padding_top = 10
menu_padding_bottom = 10
menu_padding_left = 8
menu_padding_right = 8
menu_radius = 6
menu_border = 1
item_height = 38
item_padding_x = 12
item_radius = 4
item_margin_x = 2
item_margin_y = 1
font = Noto Sans 11
icon_size = 24
icon_theme = Fluent-dark
color_menu_bg = #202020 100
color_menu_border = #3a3a3a 100
color_norm_bg = #000000 0
color_norm_fg = #ffffff 100
color_sel_bg = #3a3a3a 100
color_sel_fg = #ffffff 100
color_sel_border = #3a3a3a 100
color_sep_fg = #9a9a9a 100
sep_height = 10
sep_markup = size="small" foreground="#9a9a9a"
RC
cat > ~/.config/jgmenu/iniciar.csv <<'CSV'
^sep(Iniciar)
Google Chrome,google-chrome --lang=pt-BR,google-chrome
Explorador de Arquivos,/home/pc/w/bin/arquivos /home/pc,system-file-manager
Terminal,/home/pc/w/bin/terminal,utilities-terminal
Claude Code,/home/pc/w/bin/claude-code,applications-development
^sep(Pastas)
Pasta pessoal,/home/pc/w/bin/arquivos /home/pc,user-home
Downloads,/home/pc/w/bin/arquivos /home/pc/Downloads,folder-download
Área de Trabalho,/home/pc/w/bin/arquivos /home/pc/Desktop,user-desktop
^sep()
Personalizar a área de trabalho,/home/pc/w/bin/arquivos --desktop-pref,preferences-desktop-wallpaper
CSV

echo "== 7/8 Área de trabalho com ícones (pcmanfm) =="
mkdir -p ~/Desktop ~/Downloads ~/.local/share/applications ~/.config/pcmanfm/win ~/.config/libfm
ap() { # nome arquivo comando ícone
  printf '[Desktop Entry]\nType=Application\nName=%s\nExec=%s\nIcon=%s\nTerminal=false\n' "$1" "$3" "$4" > "$2"
  chmod +x "$2"
}
ap "Google Chrome"          ~/Desktop/chrome.desktop    "google-chrome --lang=pt-BR"     google-chrome
ap "Explorador de Arquivos" ~/Desktop/arquivos.desktop  "/home/pc/w/bin/arquivos /home/pc" system-file-manager
ap "Terminal"               ~/Desktop/terminal.desktop  "/home/pc/w/bin/terminal"        utilities-terminal
ap "Claude Code"            ~/Desktop/claude.desktop    "/home/pc/w/bin/claude-code"     applications-development
ap "Downloads"              ~/Desktop/downloads.desktop "/home/pc/w/bin/arquivos /home/pc/Downloads" folder-download
ap "Explorador de Arquivos" ~/.local/share/applications/win-arquivos.desktop "/home/pc/w/bin/arquivos /home/pc" system-file-manager
ap "Terminal"               ~/.local/share/applications/win-terminal.desktop "/home/pc/w/bin/terminal" utilities-terminal
cat > ~/.config/libfm/libfm.conf <<'INI'
[config]
single_click=0
quick_exec=1
confirm_del=1
terminal=xterm -e %s
thumbnail_local=0
[ui]
big_icon_size=48
small_icon_size=20
pane_icon_size=20
thumbnail_size=96
show_hidden=0
INI
cat > ~/.config/pcmanfm/win/pcmanfm.conf <<'INI'
[config]
bm_open_method=0
[volume]
mount_on_startup=0
mount_removable=0
autorun=0
[ui]
always_show_tabs=0
max_tab_chars=32
win_width=1000
win_height=600
side_pane_mode=places
view_mode=icon
show_hidden=0
sort=name;ascending;
toolbar=newtab;navigation;home;
show_statusbar=1
pathbar_mode_buttons=0
INI
cat > ~/.config/pcmanfm/win/desktop-items-0.conf <<INI
[*]
wallpaper_mode=crop
wallpaper_common=1
wallpaper=$W/papel-de-parede.jpg
desktop_bg=#0a3d7a
desktop_fg=#ffffff
desktop_shadow=#000000
desktop_font=Noto Sans 10
show_wm_menu=0
sort=name;ascending;
show_documents=0
show_trash=0
show_mounts=0
INI

echo "== 8/8 Barra de tarefas estilo Windows (tint2) =="
[ -f ~/.config/tint2/tint2rc.antes-windows ] || cp ~/.config/tint2/tint2rc ~/.config/tint2/tint2rc.antes-windows
cat > ~/.config/tint2/tint2rc <<RC
# Barra estilo Windows (ferramentas/pc-nuvem/cara-windows). Antiga: tint2rc.antes-windows
# 1 barra
rounded = 0
border_width = 0
background_color = #1c1c1c 96
border_color = #000000 0
# 2 tarefa normal
rounded = 4
border_width = 0
background_color = #000000 0
background_color_hover = #ffffff 10
border_color = #000000 0
# 3 botão Iniciar
rounded = 4
border_width = 0
background_color = #000000 0
background_color_hover = #ffffff 14
background_color_pressed = #ffffff 8
border_color = #000000 0
# 4 tarefa ativa (linha azul embaixo)
rounded = 0
border_width = 3
border_sides = B
background_color = #ffffff 12
background_color_hover = #ffffff 18
border_color = #4cc2ff 100

panel_items = PLTSCE
panel_size = 100% 44
panel_margin = 0 0
panel_padding = 4 0 8
panel_background_id = 1
panel_position = bottom center horizontal
panel_layer = top
panel_monitor = all
wm_menu = 1
panel_dock = 0
strut_policy = follow_size
autohide = 0
font_shadow = 0

button = new
button_icon = $W/iniciar.svg
button_text =
button_tooltip = Iniciar
button_lclick_command = $W/bin/menu-iniciar
button_background_id = 3
button_padding = 12 6
button_max_icon_size = 26
button_centered = 1

launcher_padding = 6 4 4
launcher_background_id = 0
launcher_icon_background_id = 2
launcher_icon_size = 28
launcher_icon_theme = Fluent-dark
launcher_tooltip = 1
launcher_item_app = /usr/share/applications/google-chrome.desktop
launcher_item_app = /home/pc/.local/share/applications/win-arquivos.desktop
launcher_item_app = /home/pc/.local/share/applications/win-terminal.desktop

taskbar_mode = single_desktop
taskbar_padding = 6 0 4
taskbar_background_id = 0
taskbar_name = 0
taskbar_hide_inactive_tasks = 0
taskbar_distribute_size = 0
task_icon = 1
task_text = 1
task_centered = 0
task_maximum_size = 200 40
task_padding = 8 7 8
task_font = Noto Sans 9
task_font_color = #ffffff 100
task_background_id = 2
task_active_background_id = 4
task_urgent_background_id = 4
task_iconified_background_id = 2
task_iconified_font_color = #cccccc 100
task_tooltip = 1
mouse_left = toggle_iconify
mouse_middle = close
mouse_right = close

systray_padding = 6 0 4
systray_background_id = 0
systray_icon_size = 20

time1_format = %H:%M
time2_format = %d/%m/%Y
time1_font = Noto Sans 9
time2_font = Noto Sans 9
clock_font_color = #ffffff 100
clock_padding = 10 0
clock_background_id = 0
clock_tooltip = %A, %d/%m/%Y

execp = new
execp_command = $W/bin/ao-iniciar
execp_interval = 0
execp_continuous = 0
execp_has_icon = 0
execp_padding = 0 0
execp_background_id = 0

tooltip_show_timeout = 0.4
tooltip_hide_timeout = 0.1
tooltip_padding = 8 6
tooltip_background_id = 1
tooltip_font_color = #ffffff 100
tooltip_font = Noto Sans 9
RC

cat > $W/desfazer.sh <<SH
#!/bin/bash
# volta o PC na nuvem ao visual antigo (openbox + barra simples)
pkill -f 'pcmanfm --profile win' ; pkill -x jgmenu
cp ~/.config/tint2/tint2rc.antes-windows ~/.config/tint2/tint2rc && pkill -SIGUSR1 -x tint2
mv ~/.config/openbox/rc.xml ~/.config/openbox/rc.xml.windows 2>/dev/null; openbox --reconfigure
echo "Visual antigo de volta. Para refazer: rode cara-windows.sh de novo."
SH
chmod +x $W/desfazer.sh

# aplica agora
openbox --reconfigure || true
pkill -SIGUSR1 -x tint2 || true
sleep 1
$W/bin/ao-iniciar
echo "PRONTO. Desfazer: ~/w/desfazer.sh"
