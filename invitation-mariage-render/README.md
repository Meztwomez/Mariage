# Site d'invitation mariage

## Lancer le site

```bash
npm start
```

Invitation: http://localhost:3000  
Tableau de bord mariés: http://localhost:3000/admin.html

## Accès admin

Mot de passe par défaut: `mariage2026`

Pour le changer au lancement:

```bash
ADMIN_PASSWORD="un-mot-de-passe-solide" npm start
```

## Personnaliser les informations

Modifiez `public/config.json` pour changer le titre, la date, le lieu, l'heure et le dress code.

La vidéo utilisée par le site est `public/assets/recommence.mp4`.

## Réponses RSVP

Les réponses sont enregistrées dans `data/rsvps.json`. Le tableau de bord permet aussi d'exporter un fichier CSV.

## Hébergement Render

Le projet contient `render.yaml` pour créer un service Node avec un disque persistant.

1. Publier ce dossier dans un dépôt GitHub.
2. Dans Render, choisir New > Blueprint et connecter le dépôt.
3. Renseigner `ADMIN_PASSWORD` quand Render le demande.
4. Vérifier que le disque est monté sur `/var/data`.
5. Une fois le déploiement terminé, partager l'URL `onrender.com`.

En production, les RSVP seront stockés dans `/var/data/rsvps.json`.
