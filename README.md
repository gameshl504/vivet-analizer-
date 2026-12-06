# vivet-analizer-
## Analizador de replays .hbr2 de VIVET

Servicio propio que lee los replays `.hbr2` de HaxBall y devuelve los goles, los goleadores, las asistencias y los jugadores detectados.

- `POST /api/parse` con el archivo como cuerpo binario (`application/octet-stream`, máximo 2 MB). Responde `{ goals, players }`.
- Solo acepta peticiones desde `https://vivet-eosin.vercel.app` o desde su propio dominio.
- La página principal (`/`) permite probarlo subiendo un archivo.

Lo usa el panel admin del sitio principal (`vivet-web`) en la pestaña "Resultados".
