# Retour arrière

1. **Code** : renvoyer dans hPanel l'archive de la version précédente (`koeda-site-<date>.zip`, conservée à chaque déploiement) et redémarrer l'application. Durée : quelques minutes.
2. **Base** : les migrations du site ne font qu'ajouter des tables ou des colonnes ; l'ancienne version fonctionne avec la nouvelle base. Si une migration doit être annulée : Neon > Branches > `main` > *Restore* à l'horodatage d'avant la migration (historique de 6 heures sur l'offre actuelle ; créer une branche de sauvegarde avant toute migration risquée : Neon > Branches > *Create branch* depuis `main`).
3. **Contenu** : un article abîmé se restaure depuis l'éditeur (Historique des versions > Restaurer). Une suppression d'article est définitive : restaurer alors une branche Neon à un instant antérieur dans une nouvelle branche, et recopier l'article.
4. **Fichiers** (médias, APK) : nommés de façon unique, jamais écrasés ; une version d'APK se retire depuis l'admin (la précédente redevient la dernière publiée).
5. **Application (VPS)** : la confirmation des inscriptions se coupe en vidant `SITE_CONVERSION_URL` dans le `.env` de l'app.
6. Après un retour arrière : relancer la liste de contrôle de `DEPLOIEMENT_HOSTINGER.md` § 5.
