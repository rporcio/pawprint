# Putting Pawprint online

Pawprint runs on one small Amazon Lightsail server:

```
visitor --https--> Amazon distribution --http--> Caddy --> Pawprint --> SQLite file
```

- The **distribution** gives a free `https://<name>.amazonlightsail.com` address.
- **Caddy** is the web server on the machine. It answers only the distribution.
- **Pawprint** runs as its own user, which can write only in `/var/lib/pawprint`.

Between the distribution and the server the connection is not encrypted. That is
fine for trying Pawprint out with made-up data. Before inviting more people, use
an own domain, so that Caddy can do https itself.

Never put the server's settings, its key file or anyone's email in this
repository.

## Setting it up

1. **Server.** In Lightsail, create an instance with only an operating system:
   Ubuntu 24.04, 1 GB of memory, dual-stack. Attach a static IP. Under
   Networking, leave only ports 22 (SSH) and 80 (HTTP) open, for IPv6 too.
2. **Emails.** In Amazon SES, in the same region as the server, verify the address
   that sends the sign-in links. While SES is in its "sandbox", verify the address
   of every person who will sign in as well. Make an access key that may only
   send emails (`ses:SendEmail`).
3. **Pawprint's files and the software it needs.** On the server:

   ```bash
   sudo git clone https://github.com/rporcio/pawprint.git /opt/pawprint
   sudo /opt/pawprint/deploy/setup.sh
   ```

4. **Web address.** In Lightsail, create a distribution with the server as its
   origin, over HTTP. Cache nothing, allow all HTTP methods, and forward all
   cookies, the `Origin` header, and the query strings `token`, `callbackURL`,
   `errorCallbackURL` and `error`. Give it a web address.
5. **Settings.** Fill them in; [.env.example](../.env.example) explains each one.
   `APP_URL` is the web address from step 4.

   ```bash
   sudo nano /etc/pawprint.env
   ```

6. **Start Pawprint.**

   ```bash
   sudo /opt/pawprint/deploy/update.sh
   ```

7. **Backups outside the server.** In Lightsail, under Snapshots, turn on
   automatic snapshots at 03:00 UTC, an hour after the daily backup.

## Updating

This puts the newest version of `main` online. Pawprint is away for about a
minute. It first makes a backup, and if the new version doesn't start, it puts
back the previous version and its data.

```bash
sudo /opt/pawprint/deploy/update.sh
```

## Going back to an older version

Name the version (from `git log`) you want:

```bash
sudo /opt/pawprint/deploy/update.sh 32240a5
```

If the newer version had changed the database, also restore the backup from just
before that update. Everything saved since then is lost.

## Backups

Every day at 02:00 UTC, and before every update, Pawprint copies its database to
`/var/lib/pawprint/backups` and removes copies older than 14 days. The Lightsail
snapshots contain the whole server, so also these copies; Lightsail keeps the
last 7.

See the backups, and restore one:

```bash
sudo ls /var/lib/pawprint/backups
sudo /opt/pawprint/deploy/restore.sh /var/lib/pawprint/backups/<file>
```

If the server itself is lost, create a new instance from the newest snapshot and
move the static IP to it.

## Looking after it

| What                    | Command                                    |
| ----------------------- | ------------------------------------------ |
| Is it running?          | `systemctl status pawprint`                |
| What did it say lately? | `sudo journalctl -u pawprint -n 50`        |
| Did the backups work?   | `sudo journalctl -u pawprint-backup -n 20` |
| Use changed settings    | `sudo systemctl restart pawprint`          |

Updates for Ubuntu, Node.js and Caddy install themselves. When one needs a
restart, the server restarts at 03:30 UTC. If every visitor suddenly gets a "403"
error, Amazon's addresses have changed: run `update.sh`, which fetches the list
again.
