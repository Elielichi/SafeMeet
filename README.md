# SafeMeet: ejecutar la app y el backend

Esta guía explica cómo iniciar la API y abrir la app móvil con Expo Go en un teléfono Android o iPhone.

## Requisitos

- Node.js y npm instalados.
- Docker Desktop instalado y en ejecución.
- Expo Go instalado en el teléfono.
- El teléfono y la computadora conectados a la misma red Wi-Fi.

## 1. Iniciar el backend

Abre PowerShell en la carpeta `backend` y ejecuta:

```powershell
cd "C:\Users\ElinaS\OneDrive\Desktop\Creaciones web\SafeMeet\backend"
docker compose up --build -d
docker compose ps
```

Debes ver los servicios `api` y `db` en ejecución. La API queda disponible en el puerto `3001`.

Comprueba desde la computadora que responde:

```text
http://localhost:3001/health
```

Para probar la conexión desde el teléfono, abre en su navegador:

```text
http://10.143.98.10:3001/health
```

La respuesta esperada es `{"status":"ok"}`. Si la dirección IP de la computadora cambia, consulta la IPv4 de Wi-Fi con `ipconfig` y reemplaza `10.143.98.10` en los pasos siguientes.

## 2. Configurar la URL de la API para Expo Go

En `safemeet-mobile/.env` configura la IP local de la computadora:

```env
EXPO_PUBLIC_API_URL=http://10.143.98.10:3001
```

No uses `localhost` ni `10.0.2.2` para Expo Go en un teléfono físico: esas direcciones no apuntan a la computadora desde el teléfono.

## 3. Abrir la app con Expo Go

Abre una **nueva** ventana de PowerShell en la carpeta `safemeet-mobile` y ejecuta:

```powershell
cd "C:\Users\ElinaS\OneDrive\Desktop\Creaciones web\SafeMeet\safemeet-mobile"
npm install
npx expo start -c
```

Ejecuta `npm install` solo la primera vez o cuando cambien las dependencias. Cuando aparezca el código QR, escanéalo desde Expo Go. Mantén la terminal de Expo y los contenedores del backend en ejecución mientras pruebas la app. Si cambias `.env`, detén Expo y vuelve a iniciar `npx expo start -c`.

## Solución de problemas

- **El teléfono no abre `/health`:** confirma que ambos dispositivos estén en la misma Wi-Fi y que la red no tenga aislamiento entre dispositivos. Permite conexiones entrantes al puerto `3001` en el firewall de Windows.
- **Expo Go abre la app, pero no conecta con la API:** revisa que `EXPO_PUBLIC_API_URL` tenga la IPv4 actual de la computadora y reinicia Expo.
- **La API responde, pero no encuentra una ruta:** `/health` solo comprueba que la API y la base de datos respondan. El cálculo requiere que se haya importado la red peatonal en `ways`; consulta [backend/README.md](./backend/README.md#importación-de-osm).

Para más información sobre los endpoints y la carga de la red vial, consulta [backend/README.md](./backend/README.md).
