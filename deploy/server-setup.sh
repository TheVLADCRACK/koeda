#!/usr/bin/env bash
# Préparation d'un VPS vierge Ubuntu 24.04 pour Koeda, puis installation de Coolify (docs/DEPLOIEMENT.md).
# À lancer UNE fois, en root, sur le serveur :
#   curl -fsSLO <dépôt>/deploy/server-setup.sh   (ou scp)
#   ADMIN_USER=koeda SSH_PUBKEY="ssh-ed25519 AAAA… vous@poste" ADMIN_IP=203.0.113.10 bash server-setup.sh
#
# Ce que fait le script (et rien d'autre) :
#   1. mises à jour, fuseau UTC, fichier d'échange de 2 Go ;
#   2. utilisateur sudo avec votre clé SSH ; SSH par clé seulement (root : clé seulement, Coolify en a besoin en local) ;
#   3. pare-feu UFW (22, 80, 443) et, comme Docker contourne UFW, règles DOCKER-USER : web seulement depuis Cloudflare,
#      tableau de bord Coolify (8000, 6001, 6002) seulement depuis ADMIN_IP ;
#   4. fail2ban (SSH), mises à jour de sécurité automatiques, durcissement réseau (sysctl) ;
#   5. installation officielle de Coolify.
# Rejouable : chaque étape vérifie ce qui existe déjà.
set -euo pipefail

: "${ADMIN_USER:?ADMIN_USER manquant (ex. koeda)}"
: "${SSH_PUBKEY:?SSH_PUBKEY manquant (votre clé publique ssh-ed25519)}"
: "${ADMIN_IP:?ADMIN_IP manquant (votre adresse IP fixe, pour le tableau de bord Coolify)}"
[[ $EUID -eq 0 ]] || { echo "À lancer en root." >&2; exit 1; }
grep -q 'VERSION_ID="24.04"' /etc/os-release || { echo "Prévu pour Ubuntu 24.04." >&2; exit 1; }
[[ $SSH_PUBKEY =~ ^ssh-(ed25519|rsa)\  ]] || { echo "SSH_PUBKEY ne ressemble pas à une clé publique." >&2; exit 1; }
[[ $ADMIN_IP =~ ^[0-9.]+$|^[0-9a-fA-F:]+$ ]] || { echo "ADMIN_IP invalide." >&2; exit 1; }
log() { printf '\n== %s\n' "$*"; }

log "1. Système à jour"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get -y -q upgrade
apt-get -y -q install ufw fail2ban unattended-upgrades curl ca-certificates jq ipset
timedatectl set-timezone UTC
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
sysctl -w vm.swappiness=10 >/dev/null

log "2. Utilisateur ${ADMIN_USER} et SSH par clé"
id "$ADMIN_USER" >/dev/null 2>&1 || adduser --disabled-password --gecos '' "$ADMIN_USER"
usermod -aG sudo "$ADMIN_USER"
install -d -m 700 -o "$ADMIN_USER" -g "$ADMIN_USER" "/home/$ADMIN_USER/.ssh"
grep -qxF "$SSH_PUBKEY" "/home/$ADMIN_USER/.ssh/authorized_keys" 2>/dev/null || echo "$SSH_PUBKEY" >> "/home/$ADMIN_USER/.ssh/authorized_keys"
chown "$ADMIN_USER:$ADMIN_USER" "/home/$ADMIN_USER/.ssh/authorized_keys" && chmod 600 "/home/$ADMIN_USER/.ssh/authorized_keys"
# sudo sans mot de passe pour cet utilisateur seulement (il n'en a pas : connexion par clé uniquement).
echo "$ADMIN_USER ALL=(ALL) NOPASSWD:ALL" > "/etc/sudoers.d/90-$ADMIN_USER" && chmod 440 "/etc/sudoers.d/90-$ADMIN_USER"
cat > /etc/ssh/sshd_config.d/10-koeda.conf <<'SSH'
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
PermitRootLogin prohibit-password
MaxAuthTries 3
LoginGraceTime 30
X11Forwarding no
SSH
sshd -t && systemctl reload ssh

log "3. Pare-feu"
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# Docker publie ses ports en contournant UFW : filtrage dans la chaîne DOCKER-USER, rejoué à chaque démarrage.
cat > /usr/local/sbin/koeda-firewall.sh <<FW
#!/usr/bin/env bash
# Web (80, 443) : Cloudflare seulement. Tableau de bord Coolify (8000, 6001, 6002) : ${ADMIN_IP} seulement.
set -euo pipefail
ipset create -exist cf4 hash:net family inet
ipset create -exist cf6 hash:net family inet6
ipset flush cf4; ipset flush cf6
for n in \$(curl -fsS https://www.cloudflare.com/ips-v4); do ipset add -exist cf4 "\$n"; done
for n in \$(curl -fsS https://www.cloudflare.com/ips-v6); do ipset add -exist cf6 "\$n"; done
for t in iptables ip6tables; do
  set4=cf4; [[ \$t == ip6tables ]] && set4=cf6
  \$t -N DOCKER-USER 2>/dev/null || true
  \$t -F DOCKER-USER
  \$t -A DOCKER-USER -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
  \$t -A DOCKER-USER -i docker0 -j RETURN
  \$t -A DOCKER-USER -i br+ -j RETURN
  \$t -A DOCKER-USER -p tcp -m multiport --dports 80,443 -m set --match-set \$set4 src -j RETURN
  \$t -A DOCKER-USER -p tcp -m multiport --dports 80,443 -j DROP
  \$t -A DOCKER-USER -p tcp -m multiport --dports 8000,6001,6002 -s ${ADMIN_IP} -j RETURN 2>/dev/null || true
  \$t -A DOCKER-USER -p tcp -m multiport --dports 8000,6001,6002 -j DROP
  \$t -A DOCKER-USER -j RETURN
done
FW
chmod 750 /usr/local/sbin/koeda-firewall.sh
cat > /etc/systemd/system/koeda-firewall.service <<'UNIT'
[Unit]
Description=Koeda : filtrage DOCKER-USER (Cloudflare, tableau de bord Coolify)
After=docker.service network-online.target
Wants=network-online.target
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/koeda-firewall.sh
RemainAfterExit=yes
[Install]
WantedBy=multi-user.target
UNIT
# Liste Cloudflare rafraîchie chaque semaine.
cat > /etc/systemd/system/koeda-firewall.timer <<'UNIT'
[Unit]
Description=Rafraîchit les adresses Cloudflare
[Timer]
OnCalendar=weekly
Persistent=true
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload

log "4. fail2ban, mises à jour automatiques, réseau"
cat > /etc/fail2ban/jail.d/koeda.conf <<'F2B'
[sshd]
enabled = true
maxretry = 4
findtime = 10m
bantime = 1h
F2B
systemctl enable --now fail2ban
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'APT'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT
cat > /etc/sysctl.d/90-koeda.conf <<'SYS'
net.ipv4.conf.all.rp_filter = 1
net.ipv4.conf.all.accept_redirects = 0
net.ipv6.conf.all.accept_redirects = 0
net.ipv4.conf.all.send_redirects = 0
net.ipv4.tcp_syncookies = 1
kernel.kptr_restrict = 2
fs.protected_symlinks = 1
vm.swappiness = 10
SYS
sysctl --system >/dev/null

log "5. Coolify (script officiel)"
if [[ ! -d /data/coolify ]]; then
  curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
fi
systemctl enable --now koeda-firewall.service koeda-firewall.timer

cat <<END

Terminé.
- Connectez-vous désormais avec : ssh ${ADMIN_USER}@<ip-du-serveur>  (gardez la session actuelle ouverte pour vérifier).
- Ouvrez http://<ip-du-serveur>:8000 depuis ${ADMIN_IP} et créez le compte administrateur Coolify tout de suite.
- Sauvegardez /data/coolify/source/.env (contient APP_KEY) hors du serveur.
- Suite : docs/DEPLOIEMENT.md, étape 3.
END
