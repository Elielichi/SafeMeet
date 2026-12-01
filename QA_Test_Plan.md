# Plan de Pruebas QA — SafeMeet (Release 1 & Release 2)

Matriz de casos de prueba funcionales y de rendimiento alineados al Definition of Done (DoD).

## Release 1 — MVP

### Sprint 1 (Auth, Mapa Vectorial y GPS)
| ID | Historia | Caso de prueba | Resultado esperado |
|---|---|---|---|
| R1-S1-01 | HU-4.1 | Registro con correo válido y contraseña segura | Envía código OTP de 6 dígitos (`201`) |
| R1-S1-02 | HU-4.1 | Registro con formato inválido o contraseña débil | Muestra `"El formato del correo/teléfono es inválido o la contraseña no es segura"` |
| R1-S1-03 | HU-4.1 | Verificación OTP incorrecta (`000000`) o expirada | Bloquea acceso y muestra error |
| R1-S1-04 | HU-4.2 | Login con credenciales válidas | Genera JWT y redirige al mapa |
| R1-S1-05 | HU-4.2 | Login con contraseña incorrecta | Muestra `"Correo/teléfono o contraseña incorrectos"` |
| R1-S1-06 | HU-1.5 | Carga inicial del mapa vectorial OpenFreeMap | Renderiza en `< 2 s` |
| R1-S1-07 | HU-1.5 | Permiso GPS otorgado | Centra en ubicación real del usuario con puck |
| R1-S1-08 | HU-1.5 | Permiso GPS denegado | Centra en Parque Kennedy y muestra alerta con Reintentar/Ajustes |
| R1-S1-09 | HU-1.6 | Gestos pan, pinch-to-zoom y rotación | Mapa responde fluido sin congelarse |
| R1-S1-10 | HU-1.6 | Tocar marcador de incidente | Abre hoja con tipo, calle y confirmaciones |

### Sprint 2 (Enrutamiento Peatonal Seguro)
| ID | Historia | Caso de prueba | Resultado esperado |
|---|---|---|---|
| R1-S2-01 | HU-1.1 | Escribir `< 3` caracteres en buscador | Muestra destinos frecuentes sin error |
| R1-S2-02 | HU-1.1 | Escribir `>= 3` caracteres válidos | Lista sugerencias de Lima / Nominatim |
| R1-S2-03 | HU-1.1 | Búsqueda sin coincidencias | Muestra `"No se encontraron resultados"` |
| R1-S2-04 | HU-1.2 | Calcular ruta peatonal entre 2 puntos | Traza ruta peatonal en `< 3 s` |
| R1-S2-05 | HU-1.2 | Falla de backend / sin red | Usa respaldo o muestra mensaje claro sin borrar puntos |
| R1-S2-06 | HU-1.3 | Navegación activa detecta peligro cercano | Despliega modal de desvío con distancia y CTA |
| R1-S2-07 | HU-1.3 | Aceptar desvío | Recalcula y renderiza polilínea alternativa |
| R1-S2-08 | HU-1.3 | Ignorar alerta por `10 s` | Minimiza a insignia de advertencia y mantiene ruta |
| R1-S2-09 | HU-1.4 | Ruta con tramos peligrosos evitados | Pinta ruta segura (Celadon) y tramos evitados (Rojo) |
| R1-S2-10 | HU-1.5 | Desplazamiento `>= 20 m` durante navegación | Recalcula polilínea y ETA dinámicamente |

### Sprint 3 & 4 (Crowdsourcing, Contactos y Carga DoD)
| ID | Historia | Caso de prueba | Resultado esperado |
|---|---|---|---|
| R1-S3-01 | HU-2.1 | Pulsar FAB en mapa | Abre menú con "Reporte rápido" y "Nota de voz" |
| R1-S3-02 | HU-2.2 | Enviar sin seleccionar etiqueta | Muestra `"Selecciona al menos una etiqueta"` |
| R1-S3-03 | HU-2.2 | Enviar reporte con `>= 1` etiqueta | Sincroniza en mapa en `< 1.5 s` (`<= 3` toques) |
| R1-S3-04 | HU-2.4 | Validar `"Sigue ocurriendo"` | Sube confirmaciones/peso y extiende alerta |
| R1-S3-05 | HU-2.4 | Validar `"Ya no está"` hasta llegar a 0 | Marca `resolved` y retira marcador del mapa |
| R1-S4-01 | HU-4.3 | Guardar contacto de emergencia válido | Valida formato `+51` y guarda en perfil |
| R1-S4-02 | HU-4.3 | Tocar `"Enviar ruta"` en contacto | Abre Share Sheet nativo con coordenadas |
| R1-S4-03 | DoD | `node scripts/verify-dod.mjs` | 20 rutas concurrentes responden en `< 5 s` |
| R1-S4-04 | DoD | `GET /docs` Swagger UI | Documentación OpenAPI accesible |
| R1-S4-05 | DoD | `npm run test:coverage` en `backend/` | Suite unitaria + integración HTTP pasando |

---

## Release 2 — Navegación Avanzada y Encuentro Grupal

| ID | Historia | Caso de prueba | Resultado esperado |
|---|---|---|---|
| R2-S1-01 | HU-2.3 | Iniciar grabación de nota de voz | Solicita micrófono, muestra ondas animadas y `MM:SS` |
| R2-S1-02 | HU-2.3 | Detener y reproducir nota de voz | Habilita Play/Pause, transcripción y envío |
| R2-S2-01 | HU-3.1 | Crear sala grupal desde píldora inferior | Genera código `SAFE-XXXX` y enlace único |
| R2-S2-02 | HU-3.2 | Unirse con código válido y consentimiento | Muestra lista y marcadores en mapa en vivo |
| R2-S2-03 | HU-3.2 | Unirse con código inválido | Muestra `"Sala no encontrada o expirada"` |
| R2-S2-04 | HU-3.1 | Salir (integrante) / Disolver (organizador) | Elimina participante o cierra la sala |
| R2-S3-01 | HU-3.3 | Hallar punto medio con `>= 2` ubicaciones | Calcula baricentro, radio `150 m` y ETAs |
| R2-S3-02 | HU-3.3 | Punto medio coincide con alerta roja | Reubica automáticamente a zona segura y notifica |
| R2-S4-01 | HU-3.4 | Filtrar locales (`500 m`) sin resultados | Sugiere `"Ampliar radio a 1 km"` o cambiar categoría |
| R2-S4-02 | HU-3.5 | Organizador confirma local de encuentro | Fija destino y traza ruta peatonal segura |
