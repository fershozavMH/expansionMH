-- Esquema de la base. Se puede ejecutar varias veces sin perder datos.
create table if not exists usuarios (
  id uuid primary key default gen_random_uuid(),
  correo text not null unique check (correo = lower(correo)),
  nombre text not null,
  clave_hash text,
  activo boolean not null default true,
  creado timestamptz not null default now()
);
create table if not exists sesiones (
  token_hash text primary key,
  usuario_id uuid not null references usuarios(id) on delete cascade,
  expira timestamptz not null,
  creado timestamptz not null default now()
);
create index if not exists sesiones_usuario on sesiones(usuario_id);
-- ligas de un solo uso para que cada persona elija su contraseña
create table if not exists invitaciones (
  token_hash text primary key,
  usuario_id uuid not null references usuarios(id) on delete cascade,
  expira timestamptz not null,
  usada timestamptz
);
create table if not exists intentos (
  clave text not null,
  momento timestamptz not null default now()
);
create index if not exists intentos_clave on intentos(clave, momento);

-- cada registro se guarda completo en "datos": ningún campo se pierde aunque la app no lo muestre
create table if not exists oportunidades (
  id text primary key,
  orden bigint generated always as identity,
  datos jsonb not null
);
create table if not exists viajes (
  id text primary key,
  orden bigint generated always as identity,
  datos jsonb not null
);
create table if not exists estado (
  id int primary key check (id = 1),
  rev int not null default 0
);
insert into estado(id) values (1) on conflict do nothing;

create table if not exists respaldos (
  id bigint generated always as identity primary key,
  fecha date not null,
  motivo text not null,
  rev int not null,
  datos jsonb not null,
  creado timestamptz not null default now()
);
create unique index if not exists respaldo_diario on respaldos(fecha) where motivo = 'diario';

-- quién cambió qué y cuándo
create table if not exists bitacora (
  id bigint generated always as identity primary key,
  usuario_id uuid references usuarios(id) on delete set null,
  accion text not null,
  coleccion text,
  registro_id text,
  momento timestamptz not null default now()
);

-- vínculo de cada registro del pipeline con su contacto del CRM (HighLevel, solo lectura) y los datos ligeros de la última sincronización
create table if not exists crm (
  registro_id text primary key,
  contacto_id text,
  origen text not null check (origen in ('telefono', 'manual', 'sin empate')),
  resumen jsonb,
  sincronizado timestamptz not null default now()
);
