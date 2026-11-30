# Curro

App personal (Expo + TypeScript) para ver ofertas de empleo combinando APIs públicas.

## Probar en el móvil

```bash
npm install
npx expo start
```

Escanea el QR con **Expo Go** (Android) o con la cámara (iOS). Móvil y ordenador en la misma red;
si no, `npx expo start --tunnel`.

## APK para Android (GitHub Actions)

El workflow [`.github/workflows/android-apk.yml`](.github/workflows/android-apk.yml) compila y firma el APK
y lo publica como Release. No hace falta cuenta de Expo.

**Configuración (una vez):** en GitHub → *Settings → Secrets and variables → Actions*, crear:

| Secret | Valor |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | keystore PKCS12 en base64, una sola línea |
| `ANDROID_KEYSTORE_PASSWORD` | contraseña del keystore (también la de la clave) |
| `ANDROID_KEY_ALIAS` | alias de la clave (`curro`) |

**Compilar:** pestaña *Actions → APK Android → Run workflow*. En ~15 min aparece un Release
`build-N` con `curro-N.apk`. Abrirlo desde el móvil para instalar o actualizar.

Todas las versiones deben firmarse con el mismo keystore: si cambia, Android obliga a desinstalar
(y se pierden favoritos, descartadas y presets).

## Fuentes

Todas públicas y sin API key (verificadas el 2026-11-30).

| Fuente | Notas |
| --- | --- |
| Bundesagentur für Arbeit | Búsqueda en `/pc/v6/jobs` (v4 devuelve 403). Detalle en `/pc/v4/jobdetails/{base64}`. Remoto = búsqueda nacional + `homeofficemoeglich`. |
| Arbeitnow | Ignora `search`/`remote`: filtrado en cliente. 3 páginas de API por página de la app. Límite 50 req/min. |
| Himalayas | Solo remoto. `q` + `country=Germany`, 20 por página. Trae el nivel clasificado. |
| Jobicy | Solo remoto. `geo=germany` + `tag`, paginación por cursor. Piden citar la fuente (la app enlaza a la oferta original). |
| Greenhouse / Lever / Ashby | Por empresa, desde Ajustes → "Empresas que sigo" (se puede pegar la URL del tablón). |

Descartadas: Adzuna (pide datos bancarios para las keys) y Remotive (búsqueda poco fiable, máx. 4 peticiones/día).

## Estructura

```
src/
  app/                 rutas (Expo Router)
  sources/             un adaptador por fuente → modelo común Job
  search/              agregación (paralelo, dedupe, orden) y hooks de TanStack Query
  lib/                 texto/HTML, seniority, relevancia, fechas, http, store persistente
  state/               favoritos, descartadas, vistas, presets (AsyncStorage)
  components/
```
