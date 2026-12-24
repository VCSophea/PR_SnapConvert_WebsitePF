#!/usr/bin/env bash
# Prepares a fresh Ubuntu or Debian server. Run once, from the project folder: sudo ./scripts/server-setup.sh
# Safe to run again. Installs Docker, opens the firewall for SSH and web only, adds swap on small
# servers, turns on security updates, and schedules a weekly API update.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

[ "$(id -u)" = 0 ] || die "Run it with sudo."
command -v apt-get >/dev/null || die "This script supports Ubuntu and Debian only."
export DEBIAN_FRONTEND=noninteractive

say "1/5 System packages and security updates"
apt-get update -q
apt-get install -yq ca-certificates curl ufw unattended-upgrades
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'CONF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
CONF

say "2/5 Docker"
if ! docker compose version >/dev/null 2>&1; then
  installer=$(mktemp)
  curl -fsSL https://get.docker.com -o "$installer"
  sh "$installer"
  rm -f "$installer"
fi
systemctl enable --now docker

say "3/5 Swap"
mem_mb=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
if [ "$mem_mb" -lt 3500 ] && [ -z "$(swapon --show --noheadings)" ]; then
  # Building the site needs more memory than running it.
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo "Added 2 GB of swap."
else
  echo "Not needed."
fi

say "4/5 Firewall"
# Allow the port SSH really uses before switching the firewall on, or we would lock ourselves out.
ssh_ports=$( (sshd -T 2>/dev/null || /usr/sbin/sshd -T 2>/dev/null || true) | awk '$1 == "port" {print $2}' | sort -u)
for port in ${ssh_ports:-22}; do ufw allow "$port/tcp"; done
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

say "5/5 Weekly API update (Monday, about 04:00 server time)"
cat > /etc/systemd/system/snapconvert-update.service <<UNIT
[Unit]
Description=Rebuild the SnapConvert API with the newest LibreOffice and security fixes
After=docker.service network-online.target
Wants=network-online.target

[Service]
Type=oneshot
WorkingDirectory=$PWD
ExecStart=$PWD/scripts/update.sh
UNIT
cat > /etc/systemd/system/snapconvert-update.timer <<'UNIT'
[Unit]
Description=Weekly SnapConvert update

[Timer]
OnCalendar=Mon 04:00
RandomizedDelaySec=30m
Persistent=true

[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now snapconvert-update.timer

say "Server is ready. Next: fill in .env, then run  ./scripts/deploy.sh"
