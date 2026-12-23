# Urban Manhunt
1. `node server.js` (Node 18+, rien à installer), puis http://localhost:3000.
2. Sur téléphone, le GPS et le micro exigent du https : héberge le dossier (Render, Railway…, commande `npm start`)
   ou ouvre un tunnel : `npx cloudflared tunnel --url http://localhost:3000`.
Les parties sont gardées en mémoire : un redémarrage du serveur les efface. Garde l'écran allumé pendant la partie.
