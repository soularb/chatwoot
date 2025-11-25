# Chatwoot SaaS Multitenant Platform

Plataforma SaaS que integra con Chatwoot para proporcionar una solución multitenant de atención al cliente con panel de administración y aplicaciones personalizadas por cliente.

## 🏗️ Arquitectura

```
┌─────────────────────────────────────────────────────────────┐
│                    NGINX / Proxy Reverso                     │
│                  (Enrutamiento por subdominios)              │
└────────────┬─────────────────────────────────┬──────────────┘
             │                                 │
    ┌────────▼─────────┐              ┌───────▼────────┐
    │  admin.tuapp.com │              │ *.tuapp.com    │
    │  Panel Maestro   │              │ Clientes       │
    └────────┬─────────┘              └───────┬────────┘
             │                                │
             └────────────┬───────────────────┘
                          │
                  ┌───────▼────────┐
                  │  Backend API   │
                  │  (Express)     │
                  └───────┬────────┘
                          │
        ┌─────────────────┼─────────────────┐
        │                 │                 │
   ┌────▼────┐      ┌────▼─────┐    ┌─────▼──────┐
   │   DB    │      │ Chatwoot │    │   Redis    │
   │ Maestro │      │   API    │    │  (Cache)   │
   └─────────┘      └──────────┘    └────────────┘
```

## 📁 Estructura del Proyecto

```
chatwoot-saas-platform/
├── backend/                    # API del panel maestro
│   ├── src/
│   │   ├── config/            # Configuraciones (DB, Chatwoot, JWT)
│   │   ├── models/            # Modelos Prisma
│   │   ├── controllers/       # Controladores de rutas
│   │   ├── services/          # Lógica de negocio
│   │   │   ├── chatwoot/     # Integración con Chatwoot API
│   │   │   ├── tenant/       # Gestión de tenants
│   │   │   ├── subscription/ # Gestión de suscripciones
│   │   │   └── billing/      # Facturación
│   │   ├── middlewares/       # Auth, subdomain, rate-limit
│   │   ├── routes/            # Definición de rutas
│   │   └── utils/             # Helpers y utilidades
│   ├── prisma/
│   │   └── schema.prisma      # Esquema de base de datos
│   ├── package.json
│   ├── .env.example
│   └── server.js
├── admin-panel/               # Frontend para administrador
│   ├── src/
│   │   ├── components/       # Componentes reutilizables
│   │   ├── pages/            # Páginas principales
│   │   │   ├── Dashboard/   # Vista general
│   │   │   ├── Tenants/     # Gestión de clientes
│   │   │   ├── Users/       # Gestión de usuarios
│   │   │   ├── Plans/       # Gestión de planes
│   │   │   └── Settings/    # Configuraciones
│   │   ├── services/         # Llamadas a API
│   │   ├── hooks/            # Custom hooks
│   │   └── App.jsx
│   ├── package.json
│   └── vite.config.js
├── client-app/                # Frontend para clientes
│   ├── src/
│   │   ├── components/
│   │   │   ├── Chat/        # Componentes de chat
│   │   │   ├── Dashboard/   # Dashboard del cliente
│   │   │   └── Settings/    # Configuraciones del tenant
│   │   ├── pages/
│   │   │   ├── Conversations/ # Vista de conversaciones
│   │   │   ├── Contacts/      # Gestión de contactos
│   │   │   ├── Reports/       # Reportes y métricas
│   │   │   └── Team/          # Gestión de equipo
│   │   ├── services/
│   │   └── App.jsx
│   ├── package.json
│   └── vite.config.js
├── docker-compose.yml         # Para desarrollo local
├── .gitignore
└── README.md
```

## 🔄 Flujo de Onboarding

### 1. Registro de nuevo cliente
```javascript
// Desde el panel maestro, el admin crea un tenant
POST /api/admin/tenants
{
  "companyName": "Acme Corp",
  "subdomain": "acme",
  "plan": "professional",
  "adminEmail": "admin@acme.com",
  "adminName": "John Doe"
}
```

### 2. Backend automáticamente:
```javascript
// a) Crea Account en Chatwoot
const chatwootAccount = await chatwootAPI.createAccount({
  name: "Acme Corp"
});

// b) Crea User admin en Chatwoot
const chatwootUser = await chatwootAPI.createUser({
  account_id: chatwootAccount.id,
  email: "admin@acme.com",
  name: "John Doe",
  role: "administrator"
});

// c) Crea Inbox inicial
const inbox = await chatwootAPI.createInbox({
  account_id: chatwootAccount.id,
  name: "Soporte Web",
  channel: "web_widget"
});

// d) Guarda en DB maestro
await prisma.tenant.create({
  data: {
    companyName: "Acme Corp",
    subdomain: "acme",
    chatwootAccountId: chatwootAccount.id,
    status: "active",
    users: {
      create: {
        email: "admin@acme.com",
        name: "John Doe",
        role: "admin",
        chatwootUserId: chatwootUser.id
      }
    }
  }
});
```

### 3. Cliente accede
```
acme.tuapp.com → Middleware identifica subdomain → Carga datos del tenant → Muestra UI personalizada
```

## 🗃️ Esquema de Base de Datos (Panel Maestro)

```prisma
model Tenant {
  id                  String   @id @default(uuid())
  companyName         String
  subdomain           String   @unique
  chatwootAccountId   Int      @unique
  status              Status   @default(ACTIVE)
  planId              String
  customDomain        String?
  settings            Json?
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt

  plan                Plan     @relation(fields: [planId], references: [id])
  users               User[]
  subscriptions       Subscription[]
  invoices            Invoice[]
}

model User {
  id                String   @id @default(uuid())
  email             String   @unique
  name              String
  password          String
  role              Role     @default(USER)
  chatwootUserId    Int?
  tenantId          String
  status            Status   @default(ACTIVE)
  createdAt         DateTime @default(now())

  tenant            Tenant   @relation(fields: [tenantId], references: [id])
}

model Plan {
  id                String   @id @default(uuid())
  name              String
  price             Decimal
  features          Json
  maxAgents         Int
  maxInboxes        Int
  conversationsLimit Int
  createdAt         DateTime @default(now())

  tenants           Tenant[]
  subscriptions     Subscription[]
}

model Subscription {
  id                String   @id @default(uuid())
  tenantId          String
  planId            String
  status            SubscriptionStatus
  startDate         DateTime
  endDate           DateTime?
  autoRenew         Boolean  @default(true)

  tenant            Tenant   @relation(fields: [tenantId], references: [id])
  plan              Plan     @relation(fields: [planId], references: [id])
}

model Invoice {
  id                String   @id @default(uuid())
  tenantId          String
  amount            Decimal
  status            InvoiceStatus
  dueDate           DateTime
  paidAt            DateTime?
  items             Json

  tenant            Tenant   @relation(fields: [tenantId], references: [id])
}

enum Status {
  ACTIVE
  INACTIVE
  SUSPENDED
}

enum Role {
  SUPER_ADMIN
  ADMIN
  USER
}

enum SubscriptionStatus {
  ACTIVE
  CANCELLED
  EXPIRED
  TRIAL
}

enum InvoiceStatus {
  PENDING
  PAID
  OVERDUE
  CANCELLED
}
```

## 🔌 Integración con API de Chatwoot

### Endpoints principales utilizados:

```javascript
// Accounts
POST   /api/v1/accounts
GET    /api/v1/accounts/:id
PATCH  /api/v1/accounts/:id

// Users
POST   /platform/api/v1/accounts/:account_id/users
GET    /platform/api/v1/accounts/:account_id/users
PATCH  /platform/api/v1/accounts/:account_id/users/:id

// Inboxes
POST   /api/v1/accounts/:account_id/inboxes
GET    /api/v1/accounts/:account_id/inboxes
PATCH  /api/v1/accounts/:account_id/inboxes/:id

// Conversations
GET    /api/v1/accounts/:account_id/conversations
GET    /api/v1/accounts/:account_id/conversations/:id
POST   /api/v1/accounts/:account_id/conversations/:id/messages

// Contacts
GET    /api/v1/accounts/:account_id/contacts
POST   /api/v1/accounts/:account_id/contacts
PATCH  /api/v1/accounts/:account_id/contacts/:id

// Reports
GET    /api/v1/accounts/:account_id/reports
GET    /api/v1/accounts/:account_id/reports/summary
```

## 🚀 Instalación y Configuración

### Requisitos previos
- Node.js 18+
- PostgreSQL 14+
- Redis (opcional, para cache)
- Instancia de Chatwoot corriendo

### 1. Clonar repositorio
```bash
git clone <repo-url>
cd chatwoot-saas-platform
```

### 2. Configurar Backend
```bash
cd backend
npm install
cp .env.example .env
# Editar .env con tus credenciales
npx prisma migrate dev
npm run dev
```

### 3. Configurar Admin Panel
```bash
cd admin-panel
npm install
cp .env.example .env
npm run dev
```

### 4. Configurar Client App
```bash
cd client-app
npm install
cp .env.example .env
npm run dev
```

## 📝 Variables de Entorno

### Backend (.env)
```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/chatwoot_saas"

# JWT
JWT_SECRET="your-secret-key-here"
JWT_EXPIRES_IN="7d"

# Chatwoot API
CHATWOOT_API_URL="https://your-chatwoot-instance.com"
CHATWOOT_API_ACCESS_TOKEN="your-platform-api-token"

# Server
PORT=3000
NODE_ENV="development"

# Redis (opcional)
REDIS_URL="redis://localhost:6379"

# Email (para notificaciones)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="your-email@gmail.com"
SMTP_PASSWORD="your-password"
```

### Admin Panel (.env)
```env
VITE_API_URL=http://localhost:3000/api
VITE_APP_NAME="Chatwoot SaaS Admin"
```

### Client App (.env)
```env
VITE_API_URL=http://localhost:3000/api
VITE_APP_NAME="Chatwoot Client"
```

## 🔐 Autenticación

### Flujo de autenticación:
1. Usuario hace login → Backend valida credenciales
2. Backend genera JWT con: `{ userId, tenantId, role, chatwootAccountId }`
3. Frontend almacena token en localStorage
4. Todas las requests incluyen: `Authorization: Bearer <token>`
5. Middleware extrae tenantId del token para filtrar datos

## 🌐 Manejo de Subdominios

### Desarrollo local:
Editar `/etc/hosts`:
```
127.0.0.1 admin.localhost
127.0.0.1 tenant1.localhost
127.0.0.1 tenant2.localhost
```

### Producción:
Configurar DNS wildcard:
```
*.tuapp.com → IP del servidor
admin.tuapp.com → IP del servidor
```

### Middleware de subdomain:
```javascript
app.use(async (req, res, next) => {
  const subdomain = req.hostname.split('.')[0];

  if (subdomain === 'admin') {
    req.isAdmin = true;
  } else {
    const tenant = await prisma.tenant.findUnique({
      where: { subdomain }
    });
    req.tenant = tenant;
  }
  next();
});
```

## 📊 Características del Panel Maestro

- ✅ Dashboard con métricas globales
- ✅ Gestión de tenants (crear, editar, suspender)
- ✅ Gestión de planes y pricing
- ✅ Facturación y pagos
- ✅ Logs de actividad
- ✅ Configuración de subdominios
- ✅ Sincronización con Chatwoot
- ✅ Reportes de uso por tenant

## 🎨 Características de la App Cliente

- ✅ Dashboard personalizado con métricas
- ✅ Vista de conversaciones en tiempo real
- ✅ Gestión de contactos
- ✅ Bandeja de entrada unificada
- ✅ Reportes y analytics
- ✅ Gestión de equipo y agentes
- ✅ Configuración de canales
- ✅ Widget personalizable
- ✅ Automatizaciones y bots
- ✅ Integración con CAPTAIN (IA de Chatwoot)

## 🔄 Webhooks de Chatwoot

Para recibir eventos en tiempo real:

```javascript
// Backend recibe webhooks de Chatwoot
POST /webhooks/chatwoot
{
  "event": "conversation.created",
  "account_id": 8,
  "conversation": { ... }
}

// Backend procesa y notifica al tenant correspondiente
const tenant = await prisma.tenant.findUnique({
  where: { chatwootAccountId: account_id }
});

// Emitir evento via WebSocket al cliente
io.to(`tenant-${tenant.id}`).emit('conversation.created', data);
```

## 🛠️ Tecnologías Utilizadas

### Backend
- **Express**: Framework web
- **Prisma**: ORM para PostgreSQL
- **JWT**: Autenticación
- **Axios**: Cliente HTTP para Chatwoot API
- **Socket.io**: WebSockets para tiempo real
- **Joi**: Validación de datos
- **Winston**: Logging

### Frontend
- **React 18**: Library UI
- **Vite**: Build tool
- **TailwindCSS**: Estilos
- **Shadcn/ui**: Componentes UI
- **React Query**: Gestión de estado y cache
- **React Router**: Routing
- **Axios**: Cliente HTTP
- **Socket.io-client**: WebSockets
- **Recharts**: Gráficos y métricas

## 📈 Roadmap

- [ ] **Fase 1**: Estructura base y autenticación
- [ ] **Fase 2**: Integración con Chatwoot API
- [ ] **Fase 3**: Panel de administración
- [ ] **Fase 4**: Aplicación cliente básica
- [ ] **Fase 5**: Sistema de facturación
- [ ] **Fase 6**: Webhooks y tiempo real
- [ ] **Fase 7**: Analytics avanzado
- [ ] **Fase 8**: Personalización por tenant
- [ ] **Fase 9**: SSO y seguridad avanzada
- [ ] **Fase 10**: Deploy y CI/CD

## 📄 Licencia

MIT

## 🤝 Contribución

Este es un proyecto privado. Para colaborar, contactar al administrador.

## 📧 Soporte

Para dudas o soporte, contactar a: [tu-email@example.com]
