# GeoRuta — Aplicación Web con Google Maps Platform

Aplicación web moderna y responsiva (React + Vite) conectada directamente a **Google Maps Platform** para:

- **Explorar y buscar lugares** con autocompletado de Google Places y geocodificación inversa al hacer clic en cualquier punto del mapa.
- **Guardar marcadores personalizados** con categorías por color, notas, búsqueda/filtrado y respaldo en **JSON / CSV**.
- **Calcular rutas y distancias** con múltiples modos de transporte (auto, a pie, bicicleta, transporte público), paradas intermedias con optimización de orden, rutas alternativas, instrucciones paso a paso y enlace directo para abrir navegación en Google Maps.
- **Controles de mapa**: cambio de vista (Estándar, Satélite, Híbrido, Relieve), tráfico en vivo y geolocalización.

## Configuración de tu API Key

Tienes dos formas de conectar tu clave de Google Maps Platform:

1. **Directamente desde la aplicación (más rápido):** al abrir GeoRuta, pega tu API Key en la pantalla inicial. Se guarda localmente en tu navegador (`localStorage`).
2. **Mediante archivo `.env`:** copia `.env.example` a `.env` y define:
   ```env
   VITE_GOOGLE_MAPS_API_KEY=TU_API_KEY_AQUI
   ```

### APIs recomendadas en Google Cloud Console

- `Maps JavaScript API`
- `Places API` (compatible con Places API clásica y Places API New)
- `Directions API`
- `Geocoding API`

## Desarrollo local

```bash
npm install
npm run dev
```
