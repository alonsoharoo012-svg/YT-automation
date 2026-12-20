# Lumen

Prototipo de estudio para planificar un canal: modo libre, umbrales de monetización y objetivo diario de ingresos.

Es una **simulación local**. No se conecta a YouTube, no genera visitas reales y no mueve dinero.

## Abrir en local

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Luego abre `http://127.0.0.1:4173` en el navegador o en el móvil de la misma red.

## Modos

- **Libre**: ajusta visitas, likes y suscriptores con presets y sliders.
- **Monetización**: sigue los umbrales del Programa de Socios de YouTube (1.000 suscriptores y 4.000 horas o 10M de vistas de Shorts).
- **Money print**: calcula las visitas diarias necesarias para un objetivo ($2k, $4k, $6k, $10k) según el RPM y ejecuta una simulación del día.
